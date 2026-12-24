// Cosa consigliare dopo (grill-me con Pol del 24/12/2026, docs/design.md "Oggi: spazi e cosa consigliare").
// Gerarchia, prima il tempo: 1 da chiudere prima di un impegno di oggi → 2 scadenze di oggi → 3 fuori posto →
// 4 scadenze di domani → 5 principale scelta la sera → 6 storyline della settimana → 7 peso.
// Energia: dai livelli 6 e 7 escono le missioni troppo pesanti (energia bassa nel check-in, oppure dopo le 22).
// Agganciate ad Adesso: solo per spareggiare dentro lo stesso livello. Varietà: fuori dalle urgenze al massimo
// una missione per storyline.
import { addDays, calendarDay, minuteOfDay } from './dates.js';
import { isBlocked, isDone, isWaiting, isWaitStep, restsToday } from './missions.js';
import { missionContact } from './rules.js';
import { linker, splitNames, RULES } from './planner.js';
import { PHASES, isLater } from './phase.js';

// `daily` (Pol, 24/12): una missione al giorno per ogni storyline con una data di fine (gli obiettivi della Stagione).
export const LEVEL = { before: 1, today: 2, off: 3, tomorrow: 4, daily: 4.5, main: 5, week: 6, rest: 7 };
export const URGENT_MAX = LEVEL.tomorrow;
export const LATE_MIN = 22 * 60;
export const DAY_START_MIN = 5 * 60;

const WEIGHT = { storia: 3, secondaria: 2, free: 1 };
const energyOf = m => Number(m.energy) || 2;

// Quanto pesante può essere una missione non urgente adesso: 3 = tutto, 2 = niente energia 3, 1 = solo leggere.
export const energyCap = ({ energy = null, nowMin }) => {
  if (nowMin >= LATE_MIN || nowMin < DAY_START_MIN) return 1;
  if (energy != null && energy <= 2) return 2;
  return 3;
};

// Fasce del planner (regole §13) usate solo per spareggiare: la missione "giusta per l'ora" passa avanti.
const fitsHour = (m, nowMin) => {
  const e = energyOf(m);
  if (e === 3) return (nowMin >= 600 && nowMin < 780) || (nowMin >= 900 && nowMin < 1080);
  if (e === 2) return nowMin >= 600 && nowMin < 1140;
  return nowMin >= 1140;
};

const eventStart = m => Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16));

// ---------- Fattibilità (campo `need`, dati/schema.md; ripasso con Pol del 24/12: vale anche una chiamata) ----------
export const EVENT_EARLY_MIN = 30;
export const SHOPS = [8 * 60, 20 * 60];
// Chiamare, scrivere, mandare qualcosa a qualcuno: mai in serata, di notte o all'alba (Pol, 24/12).
export const PEOPLE = [8 * 60, 23 * 60];
// Con la luce a Milano, approssimato mese per mese (alba, tramonto), ora locale: basta per non proporre
// una foto all'aperto alle 18 di dicembre.
export const LIGHT = [[480, 1020], [455, 1060], [410, 1110], [400, 1180], [360, 1215], [340, 1235], [350, 1235], [385, 1200], [420, 1145], [455, 1090], [440, 1010], [475, 1000]];
const hm = v => { const [h, m] = String(v).split(':').map(Number); return h * 60 + (m || 0); };
const inWindow = (min, a, b) => a <= b ? min >= a && min < b : min >= a || min < b;

// Dal testo: comincia (o riprende dopo i due punti) con un verbo rivolto a qualcuno. Claude non conta.
const REACH_RX = /(?:^|[:;]\s*)(?:ri)?(?:chiamare|telefonare|sentire|contattare|scrivere a|chiedere a|parlare con|parlarne con|dire a|dirgli|dirle|mandare|mandarl[aeio]|inviare|proporre|rispondere a|fare follow-up|candidarsi)(?![\p{L}])/iu;
export const reachesOut = text => REACH_RX.test(text || '') && !/(?:^|[:;]\s*)[\p{L}-]+ (?:a|con) claude/iu.test(text);

// Invii di lavoro (contatti Lavoro e Live): si propongono solo dalle 8 alle 19 (Pol, 24/12).
export const OFFICE = [8 * 60, 19 * 60];
const SEND_RX = /(?<![\p{L}])(?:mandar(?:e|gli|l[aeio])|inviar(?:e|l[aeio])|spedire|candidarsi|contattare|scrivere a|rispondere a|fare follow-up)(?![\p{L}])/iu;
const workSend = (m, text) => ['lavoro', 'live'].includes(missionContact(m)) && SEND_RX.test(text) && !/(?:scrivere|mandar[a-z]*) a claude/i.test(text);

// Cosa serve adesso: il prossimo passo da fare (che, senza segno proprio, eredita quello della missione).
export const needNow = m => {
  if (!m) return null;
  const s = (m.steps || []).find(x => !x.done);
  const text = (s ? s.t : m.title) || '';
  // Senza segni vale quello che dice il testo del passo da fare, o del titolo se non ci sono passi.
  const need = s?.need || m.need || (reachesOut(text) ? { when: 'people' } : null);
  return (!need || need.when === 'people') && workSend(m, text) ? { ...need, when: 'office' } : need;
};

// Impegni in corso adesso (da mezz'ora prima dell'inizio alla fine), non chiusi.
export const activeEvents = (missions, calDay, nowMin, day = calDay) => Object.values(missions).filter(e => {
  if (e.type !== 'evento' || !e.when || e.when.slice(0, 10) !== calDay || isDone(e, day)) return false;
  const st = eventStart(e);
  return nowMin >= st - EVENT_EARLY_MIN && nowMin < st + (Number(e.mins) || 60);
});

const windowOf = (when, month) => when === 'shops' ? SHOPS : when === 'people' ? PEOPLE : when === 'office' ? OFFICE : when === 'light' ? LIGHT[month] : String(when).split('-').map(hm);
// Una fase va bene se in almeno mezz'ora di quella fase la missione si può fare.
export const phaseFits = (m, phase, month) => {
  const when = m.type === 'evento' ? null : needNow(m)?.when;
  if (!when) return true;
  const [a, b] = windowOf(when, month), end = PHASES[PHASES.indexOf(phase) + 1]?.start ?? 1740;
  for (let min = phase.start; min < end; min += 30) if (inWindow(min % 1440, a, b)) return true;
  return false;
};
// Anche in coda una cosa da dire a qualcuno aspetta l'ora giusta.
export const reachable = (m, nowMin) => {
  const when = needNow(m)?.when;
  return !['people', 'office'].includes(when) || inWindow(nowMin, ...windowOf(when));
};
// Fuori orario: quelle che si potrebbero fare, ma non a quest'ora. Hanno una sezione loro in Missioni, che c'è solo se serve.
export const offHours = (m, nowMs) => {
  if (!m || m.type === 'evento') return false;
  const need = needNow(m);
  if (!['people', 'office', 'shops', 'light'].includes(need?.when) || need.cond || need.with || need.session) return false;
  return !inWindow(minuteOfDay(nowMs), ...windowOf(need.when, Number(calendarDay(nowMs).slice(5, 7)) - 1));
};
export const offHoursList = (missions, day, nowMs) => Object.values(missions)
  .filter(m => !m.sos && !m.dropped && !isDone(m, day) && !restsToday(m, day) && !isBlocked(m, missions, nowMs) && !isWaiting(m) && !isLater(m, nowMs) && offHours(m, nowMs))
  .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999')).map(m => m.id);

export const feasible = (need, { events = [], nowMin, month }) => {
  if (!need) return true;
  if (need.cond) return false;
  if (need.when) {
    const [a, b] = windowOf(need.when, month);
    if (!inWindow(nowMin, a, b)) return false;
  }
  if (need.session && !events.some(e => (e.ctx || []).includes('session') || /\bsession/i.test(e.title || ''))) return false;
  for (const name of need.with || []) {
    const n = name.toLowerCase();
    if (!events.some(e => splitNames(e.people).some(p => p.toLowerCase() === n))) return false;
  }
  return true;
};

// Per chi non ha già impegni e ora: la missione m si può fare adesso?
export const feasibleNow = (m, missions, nowMs, day = calendarDay(nowMs)) => {
  const calDay = calendarDay(nowMs), nowMin = minuteOfDay(nowMs);
  return feasible(needNow(m), { events: activeEvents(missions, calDay, nowMin, day), nowMin, month: Number(calDay.slice(5, 7)) - 1 });
};

export const nextStep = m => {
  const steps = m?.steps || [];
  const i = steps.findIndex(s => !s.done);
  if (i < 0 || isWaitStep(steps[i])) return null;
  return { i, t: steps[i].t, min: Number(steps[i].min) || null };
};

// Tutte le candidate col loro livello e il motivo, già in ordine (senza agganci, che dipendono da Adesso).
export const rankNext = ({ missions, day, calDay = day, nowMs, nowMin, offIds = [], mainId = '', weekStoryId = '', energy = null, exclude = [], dailyStories = [] }) => {
  const tomorrow = addDays(day, 1);
  const off = new Set(offIds);
  const skip = new Set(exclude);
  const weekStory = weekStoryId ? missions[weekStoryId]?.story || '' : '';
  // Impegni di oggi non ancora iniziati: il loro prerequisito e le missioni della storyline che scadono entro oggi.
  const before = new Map();
  for (const ev of Object.values(missions)) {
    if (ev.type !== 'evento' || !ev.when || ev.when.slice(0, 10) !== calDay || isDone(ev, day) || eventStart(ev) <= nowMin) continue;
    for (const m of Object.values(missions)) {
      if (m.id === ev.id || m.type === 'evento') continue;
      if (m.id === ev.prereqId || (ev.story && m.story === ev.story && m.due && m.due <= day)) {
        if (!before.has(m.id) || eventStart(ev) < eventStart(missions[before.get(m.id)])) before.set(m.id, ev.id);
      }
    }
  }
  const cap = energyCap({ energy, nowMin });
  const ctx = { events: activeEvents(missions, calDay, nowMin, day), nowMin, month: Number(calDay.slice(5, 7)) - 1 };
  const out = [];
  for (const m of Object.values(missions)) {
    if (skip.has(m.id) || m.sos || m.type === 'evento' || m.dropped || isDone(m, day) || restsToday(m, day) || isBlocked(m, missions, nowMs) || isWaiting(m) || isLater(m, nowMs)) continue;
    if (!feasible(needNow(m), ctx)) continue;
    let level, why;
    const due = m.repeat ? '' : m.due || '';
    if (before.has(m.id)) { level = LEVEL.before; why = { kind: 'before', event: before.get(m.id) }; }
    else if (due === day) { level = LEVEL.today; why = { kind: 'today' }; }
    // Messa in questo giorno (Agenda, senza ora), o in un giorno passato e non fatta: sale come le scadenze di oggi.
    else if (m.plan && m.plan <= day) { level = LEVEL.today; why = { kind: 'plan', from: m.plan < day ? m.plan : null }; }
    else if (off.has(m.id)) { level = LEVEL.off; why = { kind: 'off', day: due }; }
    else if (due === tomorrow) { level = LEVEL.tomorrow; why = { kind: 'tomorrow' }; }
    else if (m.id === mainId) { level = LEVEL.main; why = { kind: 'main' }; }
    else if (weekStoryId && (m.id === weekStoryId || (weekStory && m.story === weekStory))) { level = LEVEL.week; why = { kind: 'week' }; }
    else { level = LEVEL.rest; why = null; }
    if (level >= LEVEL.week && energyOf(m) > cap) continue;
    out.push({ id: m.id, level, why, solo: !!m.need && !feasible(m.need, ctx), sub: level === LEVEL.rest ? -(WEIGHT[m.type] || 1) : level === LEVEL.week && m.id === weekStoryId ? -1 : 0, due: due || '9999', fit: fitsHour(m, nowMin) ? 0 : 1 });
  }
  out.sort((a, b) => a.level - b.level || a.sub - b.sub || a.due.localeCompare(b.due) || a.fit - b.fit);
  for (const story of dailyStories) {
    if (out.some(r => r.level <= URGENT_MAX && missions[r.id].story === story)) continue;
    const r = out.find(x => missions[x.id].story === story);
    if (r) Object.assign(r, { level: LEVEL.daily, why: { kind: 'daily', story }, sub: 0 });
  }
  out.sort((a, b) => a.level - b.level);
  return out.map(({ id, level, why, sub, solo }) => ({ id, level, why, sub, solo }));
};

// Le storyline degli obiettivi aperti della Stagione che oggi non hai ancora toccato (il sonno si conta a notti).
export const dailyStories = ({ seasons, missions, log }, day) => {
  const s = Object.values(seasons || {}).find(x => x.start <= day && day <= x.end);
  const touched = new Set((log?.[day]?.entries || []).map(e => missions[e.missionId]?.story).filter(Boolean));
  return [...new Set((s?.goals || []).filter(g => !g.done && !/sonno/i.test(g.title) && missions[g.missionId]?.status !== 'done')
    .map(g => g.story || missions[g.missionId]?.story).filter(Boolean))].filter(x => !touched.has(x));
};

// Il dovuto di oggi: quello che scade entro dopodomani e la missione del giorno delle storyline con una fine.
export const mustDo = ({ ranked, missions, day, skip = [] }) => {
  const soon = addDays(day, 2);
  return ranked.filter(r => !skip.includes(r.id) && (r.level <= LEVEL.daily || (!missions[r.id].repeat && missions[r.id].due && missions[r.id].due <= soon)));
};

// Poi: dopo la coda di Claude, le prime della gerarchia; dentro lo stesso livello vince chi è agganciata ad Adesso.
export const pickThen = ({ ranked, missions, now = null, queue = [], n = 3, places = {}, rules = RULES }) => {
  const anchor = now ? missions[now.id] : null;
  const { links, score } = linker({ rules, places });
  const order = new Map(ranked.map((r, i) => [r.id, i]));
  const scored = ranked
    .filter(r => r.id !== now?.id && !queue.includes(r.id))
    .map(r => {
      const l = anchor ? links(anchor, missions[r.id]) : {};
      const kind = rules.chain.order.find(k => k in l);
      return { ...r, link: kind ? { kind, value: l[kind] } : null, s: score(l) };
    })
    .sort((a, b) => a.level - b.level || a.sub - b.sub || b.s - a.s || order.get(a.id) - order.get(b.id));
  const then = [];
  const stories = new Set();
  for (const id of queue) {
    if (then.length >= n || id === now?.id) continue;
    then.push({ id, kind: 'queue', level: 0, why: { kind: 'queue' }, link: null });
    if (missions[id]?.story) stories.add(missions[id].story);
  }
  for (const r of scored) {
    if (then.length >= n) break;
    const story = missions[r.id]?.story || '';
    if (r.level > URGENT_MAX && story && stories.has(story)) continue;
    then.push({ id: r.id, kind: r.link ? 'chain' : 'main', level: r.level, why: r.why, link: r.link, solo: r.solo });
    if (story) stories.add(story);
  }
  let combo = 2;
  for (const x of then) if (x.link) x.combo = combo++;
  return then;
};
