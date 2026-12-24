// Le aggiunte a Oggi (grill-me del 21/12): Non so che fare, micro-abitudini, attese con Riprendi, Scarta.
// Solo funzioni: ricevono lo stato e restituiscono le scritture, come today.js.
import { gameDay, minuteOfDay } from './dates.js';
import { isLater } from './phase.js';
import { isDone, restsToday, isBlocked, isWaitStep, isWaiting } from './missions.js';
import { flattenLog } from './progress.js';
import { estimate, missionContact } from './rules.js';
import { wanted } from './wanted.js';
import { newId, toggleStep, startTimer } from './today.js';
import { chain } from './compose.js';
import { feasibleNow } from './next.js';

const MIN = 60000;
const strip = ({ id, ...data }) => data;

// ---------- micro-abitudini (lista di dashbored, valori raddoppiati: regole.md §5) ----------
// [id, testo, contatto (nome di LifeLAD), XP, momento in cui ha senso: m mattina, p pranzo, s sera, x sempre]
export const HABITS = [
  ['h-letto', 'Letto rifatto', 'casa', 2, 'm'], ['h-camera', 'Check camera: vestiti, bucato, ordine', 'casa', 4, 'x'], ['h-casa', 'Check casa: piatti, spazzatura, cucina', 'casa', 4, 'x'], ['h-kit', 'Kit della sera: vestiti, cucina, prima cosa di domani', 'salute', 6, 's'],
  ['h-acq', "Bicchiere d'acqua", 'salute', 2, 'x'], ['h-col', 'Colazione vera', 'salute', 4, 'm'], ['h-luce', 'Dieci minuti di luce fuori', 'salute', 4, 'm'],
  ['h-stretch', 'Due minuti di stretching', 'salute', 4, 'x'], ['h-strum', 'Due minuti con lo strumento', 'studio', 4, 'x'], ['h-voc', 'Due minuti di voce o vocalizzi', 'studio', 4, 'x'],
  ['h-verd', 'Verdura o frutta in un pasto', 'salute', 4, 'p'], ['h-cuc', 'Pasto cucinato invece del delivery', 'salute', 6, 'p'], ['h-piatti', 'Piatti lavati subito dopo mangiato', 'casa', 4, 'p'],
  ['h-scale', "Scale invece dell'ascensore", 'salute', 4, 'x'], ['h-piedi', 'Un tratto a piedi invece dei mezzi', 'salute', 6, 'x'], ['h-spazz', 'Spazzatura portata giù passando', 'casa', 4, 'x'],
  ['h-spesa', 'Spesa segnata appena fatta', 'soldi', 4, 'x'], ['h-risp', 'Risposto a un messaggio in sospeso', 'persone', 4, 'x'], ['h-msg', 'Scrivi a un amico invece di scrollare', 'persone', 6, 's'],
  ['h-mus', 'Musica invece di Instagram', 'studio', 6, 's'], ['h-alb', 'Un album intero, senza fare altro', 'studio', 6, 's'], ['h-read', 'Dieci pagine di un libro', 'casa', 6, 's'],
  ['h-pranzo', 'Pranzo di domani preparato', 'salute', 6, 's'], ['h-tel', 'Telefono fuori dal letto stanotte', 'casa', 6, 's']
].map(([id, t, contact, xp, when]) => ({ id, t, contact, xp, when }));
export const HABIT_CAP = 40;

// Micro-mosse di Emergenza (dashbored, +1 → +2): entrano in "Non so che fare" quando l'energia è poca.
export const MOVES = ["Bevi un bicchiere d'acqua", 'Apri la finestra e resta lì un minuto', 'Lavati la faccia', 'Accendi le luci o apri le tende', 'Cambia stanza, anche solo per cinque minuti',
  'Mettiti le scarpe. Non devi uscire, solo metterle', "Fai il giro dell'isolato", 'Una canzone che ti carica, in piedi', 'Mangia qualcosa di semplice, se è da ore che non mangi',
  'Dieci respiri lenti, contando le espirazioni', 'Timer da 5 minuti: solo il primo passo, poi puoi fermarti', 'Apri una missione e leggi il primo passo ad alta voce',
  "Scrivi su un foglio l'unica cosa che ti pesa adesso", 'Metti a posto cinque oggetti. Solo cinque', 'Libera solo il pezzo di scrivania davanti a te',
  "Telefono in un'altra stanza per 15 minuti", 'Scrivi a qualcuno: "adesso faccio X"', 'Doccia veloce', 'Venti squat, o quanti ne riesci',
  'Prendi lo strumento e suona un solo giro', 'Riascolta cinque minuti di una cosa che hai fatto tu', 'Siediti per terra cinque minuti, senza telefono'];
export const MOVE_XP = 2;

export const habitsToday = (log, day) => {
  const entries = (log?.[day]?.entries || []).filter(e => e.tag === 'habit');
  return { done: new Set(entries.map(e => e.hid)), xp: entries.reduce((s, e) => s + (e.xp || 0), 0) };
};

// In ordine: quelle del momento della giornata, poi le altre; le fatte in fondo.
export const habitList = (log, nowMs) => {
  const day = gameDay(nowMs), min = minuteOfDay(nowMs);
  const moment = min < 11 * 60 ? 'm' : min < 16 * 60 ? 'p' : 's';
  const { done, xp } = habitsToday(log, day);
  const rank = h => (h.when === moment ? 0 : h.when === 'x' ? 1 : 2);
  return { list: [...HABITS].sort((a, b) => rank(a) - rank(b)).map(h => ({ ...h, done: done.has(h.id) })), xp, cap: HABIT_CAP, moment };
};

const appendEntry = (state, day, entry, message) => {
  const prev = state.log?.[day];
  return { coll: 'log', id: day, data: { ...(prev ? strip(prev) : {}), entries: [...(prev?.entries || []), entry] }, message };
};

// Segna una micro-abitudine (o una micro-mossa: id 't0'…). Oltre il tetto conta, ma a 0 XP.
export const logHabit = (state, hid, nowMs, rand) => {
  const day = gameDay(nowMs);
  const { done, xp: got } = habitsToday(state.log, day);
  if (done.has(hid)) return null;
  const h = HABITS.find(x => x.id === hid);
  const mi = /^t\d+$/.test(hid) ? Number(hid.slice(1)) : -1;
  if (!h && !MOVES[mi]) return null;
  const base = h ? h.xp : MOVE_XP;
  const xp = Math.min(base, Math.max(0, HABIT_CAP - got));
  const entry = { id: newId('e', nowMs, rand), t: nowMs, kind: 'bonus', tag: 'habit', hid, contact: h ? h.contact : 'making', xp, label: h ? h.t : `Micro-mossa: ${MOVES[mi]}` };
  return { writes: [appendEntry(state, day, entry, `${entry.label} +${xp} XP`)], undo: { day, ids: [entry.id], missions: {} }, summary: { kind: 'habit', xp, full: xp < base, label: entry.label } };
};

// ---------- attese ----------
// Il passo d'attesa corrente, con la fine prevista se il passo dice quanto ("10 min", "1-2 ore") o ha i minuti.
export const waitInfo = m => {
  const st = m.steps || [];
  const i = st.findIndex(x => !x.done);
  if (i < 0 || !isWaitStep(st[i])) return null;
  const t = st[i].t || '';
  const mm = t.match(/(\d+)\s*(?:[-–]\s*(\d+))?\s*(min|minuti|ora|ore|h)\b/i);
  let lo = Number(st[i].waitMin) || Number(st[i].min) || 0, hi = lo;
  if (mm) { const k = /^(ora|ore|h)$/i.test(mm[3]) ? 60 : 1; lo = Number(mm[1]) * k; hi = Number(mm[2] || mm[1]) * k; }
  const start = Math.max(0, ...st.slice(0, i).map(x => x.doneAt || 0));
  return { i, t, start, end: start && lo ? start + lo * MIN : 0, endMax: start && hi ? start + hi * MIN : 0 };
};

export const waitingList = (missions, day, nowMs) => Object.values(missions)
  .filter(m => !isDone(m, day) && isWaiting(m))
  .map(m => ({ id: m.id, ...waitInfo(m) }))
  .map(w => ({ ...w, ready: !!w.end && nowMs >= w.end }))
  .sort((a, b) => (b.ready - a.ready) || ((a.end || Infinity) - (b.end || Infinity)));

// Riprendi: l'attesa è finita, si spunta il passo e riparte il timer sulla missione.
export const resumeWait = (state, id, nowMs, rand) => {
  const m = state.missions[id];
  const w = m && waitInfo(m);
  if (!w) return null;
  const r = chain(state, [s => toggleStep(s, id, w.i, nowMs, rand), s => startTimer(s, id, nowMs, rand)]);
  if (r) r.summary = { ...r.summary, kind: 'resume', title: m.title };
  return r;
};

// ---------- Scarta ----------
// Ferma il timer senza registrare il tempo (partito per sbaglio). Annulla lo rimette com'era.
export const discardTimer = state => {
  const tm = state.game?.timer;
  if (!tm?.active) return null;
  return { writes: [{ coll: 'game', id: 'timer', data: { active: false }, message: 'Timer scartato' }], undo: { day: null, ids: [], missions: {}, timer: strip(tm) }, summary: { kind: 'discard', mins: Math.floor((Date.now() - tm.start) / MIN) } };
};

// ---------- Non so che fare ----------
// Tre proposte per l'energia scelta: poca = leggere e corte, media = fino a 45 minuti, tanta = anche le pesanti.
// Prima le ricercate e le scadenze vicine, poi un po' di caso; contatti diversi quando si può. Ripesca esclude le già viste.
// Missioni legate a un momento della giornata: proposte solo quando hanno senso.
const MOMENTS = [[/\bcolazione\b|\bmattin/i, 5 * 60, 12 * 60], [/\bpranzo\b/i, 10 * 60, 15 * 60], [/\bcena\b/i, 16 * 60, 22 * 60], [/\bsera\b|\bnotte\b/i, 18 * 60, 27 * 60]];
export const fitsNow = (m, nowMs) => {
  let min = minuteOfDay(nowMs);
  if (min < 5 * 60) min += 24 * 60;
  return MOMENTS.every(([rx, a, b]) => !rx.test(m.title || '') || (min >= a && min < b));
};
export const ENERGY = { 1: { maxEnergy: 1, maxMins: 20 }, 2: { maxEnergy: 2, maxMins: 45 }, 3: { maxEnergy: 3, maxMins: 240 } };

export const suggest = ({ missions, log, game }, { energy = 2, nowMs, exclude = [], rand = Math.random, n = 3 } = {}) => {
  const day = gameDay(nowMs);
  const lim = ENERGY[energy] || ENERGY[2];
  const w = new Set(wanted(missions, flattenLog(log || {}), day).missions);
  const seen = new Set(exclude);
  if (game?.timer?.active && game.timer.missionId) seen.add(game.timer.missionId);
  const pool = Object.values(missions).filter(m => !isDone(m, day) && !restsToday(m, day) && m.type !== 'evento' && !isBlocked(m, missions, nowMs) && !isWaiting(m) && !isLater(m, nowMs) && !m.sos
    && (Number(m.energy) || 2) <= lim.maxEnergy && estimate(m) <= lim.maxMins && fitsNow(m, nowMs) && feasibleNow(m, missions, nowMs, day));
  const score = m => (w.has(m.id) ? 3 : 0) + (m.due && m.due <= day ? 1.5 : 0) + (energy === 3 && (Number(m.energy) || 2) === 3 ? 1 : 0) + rand() * 2.5;
  const ranked = pool.filter(m => !seen.has(m.id)).map(m => ({ m, s: score(m) })).sort((a, b) => b.s - a.s);
  const out = [], used = new Set();
  for (const { m } of ranked) { const c = missionContact(m); if (!used.has(c)) { out.push(m.id); used.add(c); } if (out.length === n) break; }
  for (const { m } of ranked) { if (out.length === n) break; if (!out.includes(m.id)) out.push(m.id); }
  const sos = energy === 1 ? Object.values(missions).filter(m => m.sos && !isDone(m, day)).map(m => m.id) : [];
  const moves = energy === 1 ? pickMoves(log, day, rand) : [];
  return { ids: out, left: Math.max(0, ranked.length - out.length), sos, moves };
};

export const pickMoves = (log, day, rand = Math.random, n = 3) => {
  const { done } = habitsToday(log, day);
  const ix = MOVES.map((_, i) => i).filter(i => !done.has(`t${i}`));
  for (let i = ix.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [ix[i], ix[j]] = [ix[j], ix[i]]; }
  return ix.slice(0, n).map(i => ({ id: `t${i}`, t: MOVES[i], xp: MOVE_XP }));
};
