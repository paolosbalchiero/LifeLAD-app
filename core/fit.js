// Quando un pezzo di tempo cambia: fino a che ora, e cosa fare se copre qualcos'altro (Pol, 31/12/2026, 26 decisioni in
// `docs/ripartenza.md`). Un impegno va da un'ora a un'altra: spostando l'inizio la fine resta ferma. Se due cose si
// sovrappongono si chiede, con un consiglio pronto. Solo regole: lo schermo sta in `ui/fit.js`.
import { toDay } from './dates.js';
import { moveMission } from './agenda.js';
import { applyW, chain } from './compose.js';
import { peopleIndex } from './people.js';
import { slotOf, clashes, nextSlot, slotClock } from './slots.js';

const DAY = 1440, FIVE = 300, SHORT = 15;
const strip = ({ id, ...data }) => data;
const dayAt = n => toDay(new Date(n * 864e5));
const gameNo = min => Math.floor((min - FIVE) / DAY);

// Fino a che ora, dopo aver spostato l'inizio nello stesso giorno. `{ mins }` = deciso, `{ ask: true }` = va chiesto: resta
// meno di metà del tempo, la fine è già passata, o il tempo è più che raddoppiato. Cambiando giorno si sposta tutto intero.
export const keepEnd = (before, start) => {
  if (!before) return null;
  const was = before.end - before.start, left = before.end - start;
  if (start === before.start || gameNo(start) !== gameNo(before.start)) return { mins: was };
  return left * 2 >= was && left <= was * 2 ? { mins: left } : { ask: true };
};

// Le ore di fine da proporre: la fine di prima, quando comincia il prossimo, la stessa durata. La prima è il consiglio.
export const endOptions = (missions, slot, before) => {
  const next = nextSlot(missions, slot), was = before.end - before.start;
  const out = [];
  const add = (k, end, extra = {}) => { if (end - slot.start >= Math.min(SHORT, was) && !out.some(x => x.end === end)) out.push({ k, end, mins: end - slot.start, ...extra }); };
  if (next && next.start < slot.start + was) add('next', next.start, { id: next.id });
  add('same', slot.start + was);
  if (next && next.start < slot.start + was * 2) add('next', next.start, { id: next.id });
  if (before.end < slot.start + was) add('was', before.end);
  return out;
};

// Quanto conta chi c'è: 0 nessuno, 1 qualcuno, 2 cerchia media, 3 la più stretta. Solo negli impegni fissati con altri.
export const peopleRank = (state, id) => {
  const m = state.missions[id];
  if (m?.type !== 'evento') return 0;
  const { people, byMission } = peopleIndex(state.network || {}, { [id]: m });
  const near = (byMission[id] || []).map(k => ({ 1: 3, 2: 2 })[people.get(k)?.closeness] || 1);
  return Math.max(0, m.gcal ? 1 : 0, ...near);
};

// Mette una missione in un pezzo di tempo preciso, impegno o lavoro che sia.
export const placeMission = (state, id, { start, mins }) => {
  const ev = state.missions[id]?.type === 'evento';
  const r = moveMission(state, id, { day: dayAt(ev ? Math.floor(start / DAY) : gameNo(start)), at: slotClock(start) });
  if (r) r.writes[0].data.mins = mins;
  return r;
};

// Perde l'ora e resta da fare quel giorno. Un impegno solo mio torna un lavoro.
export const dropHour = (state, id) => {
  const m = state.missions[id], s = slotOf(m);
  if (!s) return null;
  const data = { ...strip(m), plan: dayAt(gameNo(s.start)), planAt: '' };
  if (m.type === 'evento') Object.assign(data, { type: 'secondaria', when: '' });
  return { writes: [{ coll: 'missions', id, data, message: `Tolta l'ora: ${m.title}` }], summary: { kind: 'move' }, undo: { missions: { [id]: strip(m) } } };
};

const shared = (a, b) => a && b ? Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start)) : 0;

// La fila dopo: ognuna scala finché c'è un buco. Null se arriva a un impegno con altre persone, che non si muove.
const pushQueue = (state, slot, locked) => {
  const later = Object.values(state.missions).filter(m => m.id !== slot.id).map(slotOf).filter(o => o && o.end > slot.start).sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  const out = [];
  let end = slot.end;
  for (const o of later) {
    if (o.start >= end) break;
    if (o.start < slot.start || locked(o.id)) return null;
    out.push({ id: o.id, start: end, mins: o.end - o.start });
    end += o.end - o.start;
  }
  return out;
};

// Cosa si può fare quando `id`, già al suo posto nuovo, copre altre cose più di prima. Null se non c'è niente da chiedere.
// Ogni scelta: { k, id?, set: [{ id, start, mins }], drop: [id], redate? }. La prima è il consiglio, "insieme" è l'ultima.
export const fitOptions = (state, id, before = null) => {
  const { missions } = state, slot = slotOf(missions[id]);
  const hits = clashes(missions, slot);
  if (!hits.some(h => shared(slot, h) > shared(before, h))) return null;
  const rank = peopleRank(state, id), top = Math.max(...hits.map(h => peopleRank(state, h.id)));
  const locked = x => peopleRank(state, x) > 0;
  const free = s => !clashes(missions, s).length;
  const one = hits.length === 1 ? hits[0] : null;
  const mine = [], theirs = [];
  const add = (to, k, x) => to.push({ k, set: [], drop: [], ...x });

  // Si adatta quello spostato.
  const first = Math.min(...hits.map(h => h.start)), last = Math.max(...hits.map(h => h.end));
  if (first - slot.start >= SHORT) add(mine, 'end', { set: [{ id, start: slot.start, mins: first - slot.start }] });
  const after = { ...slot, start: last, end: last + slot.end - slot.start };
  if (free(after)) add(mine, 'after', { set: [{ id, start: last, mins: slot.end - slot.start }] });

  // Si adattano gli altri.
  const queue = pushQueue(state, slot, locked);
  if (queue?.length) add(theirs, 'push', { set: queue });
  if (one && !locked(one.id)) {
    const was = one.end - one.start;
    if (one.start < slot.start && (slot.start - one.start) * 2 >= was) add(theirs, 'cut', { id: one.id, set: [{ id: one.id, start: one.start, mins: slot.start - one.start }] });
    else if (one.start >= slot.start && (one.end - slot.end) * 2 >= was) add(theirs, 'late', { id: one.id, set: [{ id: one.id, start: slot.end, mins: one.end - slot.end }] });
  }
  if (hits.every(h => !locked(h.id))) add(theirs, 'drop', { drop: hits.map(h => h.id) });
  else if (one) add(theirs, 'date', { redate: one.id });

  // Vince chi ha accanto le persone più vicine; senza persone vince quello appena spostato.
  const wins = rank > top || !top;
  return { slot, hits, options: [...(wins ? [...theirs, ...mine] : [...mine, ...theirs]), { k: 'both', set: [], drop: [] }] };
};

// Applica la scelta insieme allo spostamento da cui nasce: un solo Annulla rimette tutto.
export const applyFit = (state, base, choice) => chain(state, [
  ...base,
  ...(choice?.set || []).map(x => s => placeMission(s, x.id, x)),
  ...(choice?.drop || []).map(x => s => dropHour(s, x))
]);

// Lo spostamento e quello che ne segue: `state` dopo, i pezzi di tempo di prima e di dopo, e se va chiesta la fine.
export const planMove = (state, id, { day, at = '', mins = null }) => {
  const before = slotOf(state.missions[id]);
  const base = [s => moveMission(s, id, { day, at })];
  const r = chain(state, base);
  if (!r) return null;
  let next = applyW(state, r.writes);
  const slot = slotOf(next.missions[id]);
  if (!slot) return { base, state: next, before, slot: null };
  const end = mins ? { mins } : keepEnd(before, slot.start);
  if (end?.mins && end.mins !== slot.end - slot.start) {
    base.push(s => placeMission(s, id, { start: slot.start, mins: end.mins }));
    next = applyW(state, chain(state, base).writes);
  }
  return { base, state: next, before, slot: slotOf(next.missions[id]), ask: !!end?.ask, ends: end?.ask ? endOptions(next.missions, slot, before) : null };
};
