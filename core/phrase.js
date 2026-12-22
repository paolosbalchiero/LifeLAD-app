// Il + guidato (docs/design.md, grill-me del 21/12): una frase scritta o dettata, letta con regole sulle parole, senza AI.
// Ricava cosa vuoi fare (ho fatto X, tempo, timer, nuova missione), la missione collegata, quando, contatto, minuti,
// persone e link. L'anteprima mostra il risultato e ogni campo si corregge a mano.
import { calendarDay, minuteOfDay, addDays, parseDay } from './dates.js';
import { isDone } from './missions.js';
import { missionContact } from './rules.js';
import { linkName } from './text.js';

const MIN = 60000;
export const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, "'");

// Ora di Roma → millisecondi.
export const romeMs = (day, minute) => {
  const [y, m, d] = day.split('-').map(Number);
  const guess = Date.UTC(y, m - 1, d, Math.floor(minute / 60), minute % 60);
  const back = minuteOfDay(guess) + (calendarDay(guess) === day ? 0 : calendarDay(guess) < day ? -1440 : 1440);
  return guess - (back - minute) * MIN;
};

const STOP = new Set(('il lo la i gli le un uno una di a da in con su per tra fra e ed o che del dello della dei degli delle al allo alla ai agli alle dal dalla dai nel nella nei sul sulla ' +
  'mio mia miei mie tuo tua suo sua ho ha hai abbiamo sono stato stata andato andata fatto fatta finito finita poi anche gia ancora ok tipo ' +
  'oggi ieri domani adesso ora stamattina stasera pomeriggio mattina sera notte entro prima dopo alle verso min minuti ore mezz mezza quarto').split(' '));
const stem = w => w.length > 5 ? w.slice(0, 5) : w;
// Poche parole equivalenti, per trovare la missione anche con un'altra parola.
const SYN = { palestra: ['allenamento', 'mcfit'], corsa: ['allenamento'], correre: ['allenamento', 'corsa'], chitarra: ['suonare', 'musicale'], suonato: ['suonare'], canto: ['cantare', 'voce', 'canto'], cantato: ['canto'], bucato: ['lavatrice'], lavatrice: ['bucato'] };
const words = s => norm(s).replace(/https?:\/\/\S+/g, ' ').split(/[^a-z0-9]+/).filter(w => w.length >= 3 && !STOP.has(w) && !/^\d+$/.test(w));

// Contatti (id di dashbored, finché i dati restano lì) da parole tipiche. Prima la missione collegata, poi le persone.
const CONTACT_WORDS = {
  studio: 'canzone canzoni brano brani testo topline mix master provino produzione produrre ep beat registrare registrato take strofa ritornello demo stems artwork copertina',
  palco: 'chitarra suonare suonato canto cantare voce live locale locali busking repertorio prove serata palco concerto',
  agenzia: 'cliente clienti portfolio reel kubota preventivo progetto curriculum colloquio consulenza',
  palestra: 'palestra corsa correre corso allenamento camminata camminare dormire sonno medico dentista visita cucinare cucinato pranzo cena colazione mcfit',
  banca: 'banca bolletta bollette tasse fattura budget pagare pagato bonifico comune documento dichiarazione spid inps conto commercialista',
  officina: 'lifelad dashbored stampa stampare stampato app codice sito',
  crew: 'amici amico famiglia mamma regalo regali compleanno messaggio',
  safehouse: 'casa lavatrice bucato pulizia pulire spesa piatti spazzatura letto camera armadio stendere'
};
const WORD_CONTACT = Object.fromEntries(Object.entries(CONTACT_WORDS).flatMap(([c, ws]) => ws.split(' ').map(w => [w, c])));

const WEEKDAYS = ['domenica', 'lunedi', 'martedi', 'mercoledi', 'giovedi', 'venerdi', 'sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const NUM = { un: 1, uno: 1, una: 1, due: 2, tre: 3, quattro: 4, cinque: 5, dieci: 10, venti: 20, trenta: 30, quaranta: 40 };

// Durata: "40 min", "1h30", "un'ora", "mezz'ora", "un quarto d'ora", "2 ore e mezza". Restituisce minuti e il pezzo trovato.
export const parseMinutes = text => {
  const s = norm(text);
  const rx = [
    [/\b(\d+)\s*h\s*(\d{1,2})\b/, m => +m[1] * 60 + +m[2]],
    [/\b(\d+|un|una|due|tre)\s*(?:h|ore|ora)\b(?:\s*e\s*(mezza|mezzo|un quarto|\d+))?/, m => (NUM[m[1]] ?? +m[1]) * 60 + (m[2] === 'mezza' || m[2] === 'mezzo' ? 30 : m[2] === 'un quarto' ? 15 : +(m[2] || 0))],
    [/\bun'?\s*ora\b(?:\s*e\s*(mezza|mezzo))?/, m => 60 + (m[1] ? 30 : 0)],
    [/\bmezz'?\s*ora\b/, () => 30],
    [/\bun quarto d'?\s*ora\b/, () => 15],
    [/\b(\d+|dieci|venti|trenta|quaranta|cinque)\s*(?:min|minuti|m)\b/, m => NUM[m[1]] ?? +m[1]]
  ];
  for (const [r, f] of rx) {
    const m = s.match(r);
    if (m && !s.slice(m.index + m[0].length).trimStart().startsWith('fa')) return { mins: f(m), piece: m[0] };
  }
  return null;
};

// Quando, nel passato (per "ho fatto"): ieri, stamattina, alle 18, un'ora fa… Restituisce ms o null.
export const parsePast = (text, nowMs) => {
  const s = norm(text);
  const today = calendarDay(nowMs), nowMin = minuteOfDay(nowMs);
  let day = today, min = null;
  if (/\bieri\b/.test(s)) day = addDays(today, -1);
  if (/\bl'altro ieri\b|\bieri l'altro\b/.test(s)) day = addDays(today, -2);
  const ago = s.match(/\b(\d+|un|una|mezz)'?\s*(min|minuti|ora|ore)\s+fa\b/);
  if (ago) {
    const n = ago[1].startsWith('mezz') ? 30 : (NUM[ago[1]] ?? +ago[1]) * (ago[2].startsWith('or') ? 60 : 1);
    return nowMs - n * MIN;
  }
  const at = s.match(/\b(?:alle|verso le|dalle)\s+(\d{1,2})(?:[:.](\d{2})|\s+e\s+(mezza|un quarto))?\b/);
  if (at) min = +at[1] * 60 + (at[2] ? +at[2] : at[3] === 'mezza' ? 30 : at[3] ? 15 : 0);
  else if (/\bstamattina\b|\bdi mattina\b/.test(s)) min = 10 * 60;
  else if (/\b(oggi )?pomeriggio\b|\bdopo pranzo\b/.test(s)) min = 15 * 60;
  else if (/\bstasera\b|\bdi sera\b|\bdopo cena\b/.test(s)) min = 21 * 60;
  else if (/\bstanotte\b/.test(s)) min = 1 * 60;
  if (min === null) return day === today ? null : romeMs(day, 12 * 60);
  if (day === today && min > nowMin && min - nowMin > 60 && min >= 12 * 60 && min - 12 * 60 <= nowMin) min -= 12 * 60;
  return romeMs(day, min);
};

// Quando, nel futuro (per una missione nuova): giorno ed eventuale ora. "entro" = scadenza.
export const parseFuture = (text, nowMs) => {
  const s = norm(text);
  const today = calendarDay(nowMs);
  let day = null;
  if (/\bdopodomani\b/.test(s)) day = addDays(today, 2);
  else if (/\bdomani\b/.test(s)) day = addDays(today, 1);
  else if (/\boggi\b|\bstasera\b|\bstamattina\b/.test(s)) day = today;
  const inDays = s.match(/\btra\s+(\d+|due|tre|cinque|dieci)\s+giorni\b/);
  if (inDays) day = addDays(today, NUM[inDays[1]] ?? +inDays[1]);
  if (/\b(la )?settimana prossima\b/.test(s)) { const d = parseDay(today).getUTCDay(); day = addDays(today, ((8 - d) % 7) || 7); }
  const wd = WEEKDAYS.findIndex(w => new RegExp(`\\b${w}\\b`).test(s));
  if (wd >= 0) { const d = parseDay(today).getUTCDay(); let n = (wd - d + 7) % 7; if (n === 0 || /prossim/.test(s)) n += n === 0 ? 7 : 0; day = addDays(today, n); }
  const dm = s.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/) || null;
  const dn = s.match(new RegExp(`\\b(\\d{1,2})\\s+(${MONTHS.join('|')})\\b`));
  const il = s.match(/\b(?:il|del|al|entro il)\s+(\d{1,2})\b(?!\s*(?:min|ore|h|\/|:))/);
  const pick = (dd, mm, yy) => {
    let y = yy ? (yy < 100 ? 2000 + yy : yy) : +today.slice(0, 4);
    let c = `${y}-${String(mm).padStart(2, '0')}-${String(dd).padStart(2, '0')}`;
    if (!yy && c < today) c = `${y + 1}${c.slice(4)}`;
    return c;
  };
  if (dm) day = pick(+dm[1], +dm[2], dm[3] ? +dm[3] : 0);
  else if (dn) day = pick(+dn[1], MONTHS.indexOf(dn[2]) + 1, 0);
  else if (il && !day) { let mm = +today.slice(5, 7); if (+il[1] < +today.slice(8, 10)) mm = mm % 12 + 1; day = pick(+il[1], mm, 0); }
  const at = s.match(/\b(?:alle|ore)\s+(\d{1,2})(?:[:.](\d{2})|\s+e\s+(mezza|un quarto))?\b/);
  const time = at ? `${String(+at[1]).padStart(2, '0')}:${at[2] || (at[3] === 'mezza' ? '30' : at[3] ? '15' : '00')}` : null;
  if (!day && time) day = today;
  return day ? { day, time, due: /\bentro\b/.test(s) || !time } : null;
};

// "ho chiamato la banca" → "Chiamare la banca": il primo verbo al passato torna all'infinito.
const IRREGULAR = { scritto: 'scrivere', preso: 'prendere', messo: 'mettere', detto: 'dire', letto: 'leggere', visto: 'vedere', chiesto: 'chiedere', risposto: 'rispondere', corso: 'correre', speso: 'spendere', aperto: 'aprire', cotto: 'cuocere', acceso: 'accendere', spento: 'spegnere', deciso: 'decidere', chiuso: 'chiudere', prodotto: 'produrre', tradotto: 'tradurre', scelto: 'scegliere', rotto: 'rompere', mosso: 'muovere', fatto: 'fare' };
const toInfinitive = w => IRREGULAR[w] ? IRREGULAR[w] : /ato$/.test(w) ? w.replace(/ato$/, 'are') : /uto$/.test(w) ? w.replace(/uto$/, 'ere') : /ito$/.test(w) ? w.replace(/ito$/, 'ire') : w;
const DONE_RX = /^(?:fatto|fatta|finito|finita|chiuso|chiusa|completato|completata|terminato)\b[:,]?\s*|^(?:ho|abbiamo)\s+(?:fatto|finito|chiuso|completato)\s+|^(?:sono|siamo)\s+(?:andat[oaie]|stat[oaie])\s+/;
const DONE_VERB_RX = new RegExp(`^(?:ho|abbiamo)\\s+([a-z]+(?:ato|uto|ito)|${Object.keys(IRREGULAR).join('|')})\\b`);
const TIMER_RX = /\badesso\b|^(?:inizio|comincio|parto con|attacco|mi metto a)\b|\bora$/;

// Pulisce la frase da verbi, tempi e link: resta il "cosa".
export const cleanTitle = (text, { infinitive = false } = {}) => {
  let s = String(text ?? '').replace(/https?:\/\/\S+/g, ' ');
  const n = norm(s);
  const cuts = [
    /\b(?:per\s+)?(?:\d+\s*h\s*\d{1,2}|(?:\d+|un|una|due|tre)\s*(?:h|ore|ora)(?:\s*e\s*(?:mezza|mezzo|un quarto|\d+))?|un'?\s*ora(?:\s*e\s*mezza)?|mezz'?\s*ora|un quarto d'?\s*ora|(?:\d+|dieci|venti|trenta|quaranta)\s*(?:min|minuti|m))\b(?:\s+fa)?/g,
    /\b(?:ieri(?:\s+(?:sera|mattina|pomeriggio))?|l'altro ieri|oggi|domani(?:\s+(?:sera|mattina|pomeriggio))?|dopodomani|stamattina|stasera|stanotte|adesso|di (?:sera|mattina)|(?:oggi\s+)?pomeriggio|dopo (?:pranzo|cena)|settimana prossima|la settimana prossima)\b/g,
    /\b(?:entro\s+)?(?:il|del|al)\s+\d{1,2}\b(?!\s*(?:min|ore|h|\/|:|\d))/g,
    /\b(?:entro\s+(?:il\s+)?|il\s+|del\s+)?\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g,
    new RegExp(`\\b(?:entro\\s+)?(?:il\\s+)?\\d{1,2}\\s+(?:${MONTHS.join('|')})\\b`, 'g'),
    new RegExp(`\\b(?:entro\\s+)?(?:${WEEKDAYS.join('|')})(?:\\s+prossimo)?\\b`, 'g'),
    /\b(?:alle|verso le|dalle|ore)\s+\d{1,2}(?:[:.]\d{2}|\s+e\s+(?:mezza|un quarto))?\b/g,
    /\btra\s+\d+\s+giorni\b/g, /\bentro\b/g
  ];
  let mask = n;
  for (const r of cuts) mask = mask.replace(r, m => ' '.repeat(m.length));
  let out = [...s].map((c, i) => mask[i] === ' ' && n[i] !== ' ' ? ' ' : c).join('');
  out = out.replace(DONE_RX, '').replace(/^\s*(?:inizio|comincio|parto con|attacco|mi metto a)\s+/i, '');
  const v = norm(out.trim()).match(DONE_VERB_RX);
  if (v) out = out.trim().replace(/^\S+\s+(\S+)/, (_, w) => infinitive ? toInfinitive(norm(w)) : w);
  out = out.replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').replace(/[,.;:\s-]+$/, '').replace(/^[,.;:\s-]+/, '').trim();
  if (!v) out = out.replace(/^(?:(?:il|lo|la|i|gli|le|un|uno|una|di|del|della|dei|in|a|al|alla)\s+|l'\s*)/i, '').trim();
  return out.replace(/^\p{L}/u, c => c.toUpperCase());
};

// Missioni che la frase può voler dire: parole in comune con titolo, storyline e passi, pesate per rarità.
export const matchMissions = (text, missions, day, { limit = 3 } = {}) => {
  // Ogni parola della frase è un gruppo: lei e le sue equivalenti. Il gruppo conta una volta sola.
  const groups = [...new Map(words(text).map(w => [stem(w), [...new Set([w, ...(SYN[w] || [])].map(stem))]])).values()];
  if (!groups.length) return [];
  const list = Object.values(missions).filter(m => !isDone(m, day));
  const df = new Map();
  const bags = new Map(list.map(m => [m.id, new Set(words(`${m.title} ${m.story || ''}`).map(stem))]));
  for (const b of bags.values()) for (const w of b) df.set(w, (df.get(w) || 0) + 1);
  const idf = w => Math.log(1 + list.length / (1 + (df.get(w) || 0)));
  const gw = g => idf(g[0]);
  const total = groups.reduce((sum, g) => sum + gw(g), 0);
  const scoreIn = b => {
    const hit = groups.filter(g => g.some(w => b.has(w)));
    const extra = groups.reduce((n, g) => n + g.filter(w => b.has(w)).length, 0) - hit.length;
    return { s: hit.reduce((sum, g) => sum + gw(g), 0) / total + 0.01 * extra, long: hit.some(g => g[0].length >= 4) };
  };
  const out = [];
  for (const m of list) {
    let { s: score, long } = scoreIn(bags.get(m.id));
    let step = -1;
    (m.steps || []).forEach((st, i) => {
      if (st.done) return;
      const r = scoreIn(new Set(words(st.t).map(stem)));
      if (r.s >= 0.6 && r.s > score + 0.15) { score = r.s; step = i; long = r.long; }
    });
    const size = bags.get(m.id).size || 1;
    if (score >= 0.5 && long) out.push({ id: m.id, score: Math.round(score * 100) / 100, step, cover: step >= 0 ? 0 : 1 / size });
  }
  // A parità: prima chi lo dice nel titolo, poi il titolo più corto (la frase ne copre di più), poi la più vecchia.
  return out.sort((a, b) => b.score - a.score || b.cover - a.cover || (missions[a.id].createdAt || 0) - (missions[b.id].createdAt || 0) || a.id.localeCompare(b.id))
    .slice(0, limit).map(({ cover, ...x }) => x);
};

const findPeople = (text, network) => {
  const s = norm(text);
  return Object.values(network || {}).filter(p => p.name && new RegExp(`\\b${norm(p.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(s));
};

const contactFromWords = text => {
  const counts = {};
  for (const w of norm(text).split(/[^a-z0-9]+/)) { const c = WORD_CONTACT[w]; if (c) counts[c] = (counts[c] || 0) + 1; }
  return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
};

// La lettura completa della frase. context: { contact, day, story } dagli ingressi precompilati.
export const parsePhrase = (text, { missions = {}, network = {}, nowMs, context = {} } = {}) => {
  const raw = String(text ?? '').trim();
  const s = norm(raw);
  const day = calendarDay(nowMs);
  const links = [...raw.matchAll(/https?:\/\/\S+/g)].map(m => ({ t: linkName(m[0]) || m[0], u: m[0] }));
  const dur = parseMinutes(raw);
  const doneWord = DONE_RX.test(s) || DONE_VERB_RX.test(s);
  const timerWord = TIMER_RX.test(s) && !doneWord;
  const future = !doneWord ? parseFuture(raw, nowMs) : null;
  const pastWord = /\bieri\b|\bstamattina\b|\bfa\b|\bstanotte\b/.test(s);
  const ahead = future && (future.day > day || /\bentro\b/.test(s) || (future.time && !pastWord));
  const kind = doneWord ? 'done' : timerWord ? 'timer' : dur && !ahead ? 'time' : 'new';
  const what = cleanTitle(raw, { infinitive: kind === 'done' || kind === 'new' });
  const matches = kind === 'new' ? [] : matchMissions(what || raw, missions, day);
  const people = findPeople(raw, network);
  const best = matches[0] && missions[matches[0].id];
  const contact = best?.contact || context.contact || contactFromWords(raw) || people[0]?.contacts?.[0] || (people.length ? 'crew' : null);
  const at = kind === 'done' || kind === 'time' ? (parsePast(raw, nowMs) ?? nowMs) : null;
  return {
    kind,
    title: what,
    match: matches[0] || null,
    candidates: matches,
    at,
    mins: dur?.mins ?? null,
    day: kind === 'new' ? (future?.day ?? context.day ?? null) : null,
    event: kind === 'new' && !!future?.time && !/\bentro\b/.test(s),
    time: kind === 'new' ? future?.time ?? null : null,
    due: kind === 'new' ? !!(future?.due ?? context.day) : false,
    contact,
    contactFrom: best ? 'mission' : context.contact ? 'context' : contact ? 'words' : null,
    people: people.map(p => p.name),
    links,
    story: best?.story || context.story || ''
  };
};

export const phraseContact = p => p.contact ? missionContact({ contact: p.contact, story: p.story }) : null;
