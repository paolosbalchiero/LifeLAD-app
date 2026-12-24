// Cosa consigliare dopo (grill-me con Pol del 24/12/2026, docs/design.md "Oggi: spazi e cosa consigliare").
// Gerarchia, prima il tempo: 1 da chiudere prima di un impegno di oggi → 2 scadenze di oggi → 3 fuori posto →
// 4 scadenze di domani → 5 principale scelta la sera → 6 storyline della settimana → 7 peso.
// Energia: dai livelli 6 e 7 escono le missioni troppo pesanti (energia bassa nel check-in, oppure dopo le 22).
// Agganciate ad Adesso: solo per spareggiare dentro lo stesso livello. Varietà: fuori dalle urgenze al massimo
// una missione per storyline.
import { addDays } from './dates.js';
import { isBlocked, isDone, isWaiting, isWaitStep } from './missions.js';
import { linker, RULES } from './planner.js';

export const LEVEL = { before: 1, today: 2, off: 3, tomorrow: 4, main: 5, week: 6, rest: 7 };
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

export const nextStep = m => {
  const steps = m?.steps || [];
  const i = steps.findIndex(s => !s.done);
  if (i < 0 || isWaitStep(steps[i])) return null;
  return { i, t: steps[i].t, min: Number(steps[i].min) || null };
};

// Tutte le candidate col loro livello e il motivo, già in ordine (senza agganci, che dipendono da Adesso).
export const rankNext = ({ missions, day, calDay = day, nowMs, nowMin, offIds = [], mainId = '', weekStoryId = '', energy = null, exclude = [] }) => {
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
  const out = [];
  for (const m of Object.values(missions)) {
    if (skip.has(m.id) || m.sos || m.type === 'evento' || m.dropped || isDone(m, day) || isBlocked(m, missions, nowMs) || isWaiting(m)) continue;
    let level, why;
    const due = m.repeat ? '' : m.due || '';
    if (before.has(m.id)) { level = LEVEL.before; why = { kind: 'before', event: before.get(m.id) }; }
    else if (due === day) { level = LEVEL.today; why = { kind: 'today' }; }
    else if (off.has(m.id)) { level = LEVEL.off; why = { kind: 'off', day: due }; }
    else if (due === tomorrow) { level = LEVEL.tomorrow; why = { kind: 'tomorrow' }; }
    else if (m.id === mainId) { level = LEVEL.main; why = { kind: 'main' }; }
    else if (weekStoryId && (m.id === weekStoryId || (weekStory && m.story === weekStory))) { level = LEVEL.week; why = { kind: 'week' }; }
    else { level = LEVEL.rest; why = null; }
    if (level >= LEVEL.week && energyOf(m) > cap) continue;
    out.push({ id: m.id, level, why, sub: level === LEVEL.rest ? -(WEIGHT[m.type] || 1) : level === LEVEL.week && m.id === weekStoryId ? -1 : 0, due: due || '9999', fit: fitsHour(m, nowMin) ? 0 : 1 });
  }
  out.sort((a, b) => a.level - b.level || a.sub - b.sub || a.due.localeCompare(b.due) || a.fit - b.fit);
  return out.map(({ id, level, why, sub }) => ({ id, level, why, sub }));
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
    then.push({ id: r.id, kind: r.link ? 'chain' : 'main', level: r.level, why: r.why, link: r.link });
    if (story) stories.add(story);
  }
  let combo = 2;
  for (const x of then) if (x.link) x.combo = combo++;
  return then;
};
