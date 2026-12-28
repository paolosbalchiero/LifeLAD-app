// Missioni superate (docs/design.md, "Decisioni del grill-me", 21/12): una missione chiusa rende inutile una
// precedente. Quali sono, e le tre risposte: Fatta dentro questa (con i suoi XP), Non serviva, Lascia aperta.
import { calendarDay, gameDay } from './dates.js';
import { closeXp, missionContact } from './rules.js';
import { newId } from './today.js';
import { tappaCloses, openKids } from './tree.js';

const strip = ({ id, ...data }) => data;
const dateOf = m => (m.when || '').slice(0, 10) || m.due || '';
const live = m => !!m && m.status !== 'done' && !m.repeat && !m.again;
const keptAfter = (m, ms) => Number(m.keptAt) >= ms;

// Le missioni aperte superate da `by`, chiusa (o che si sta chiudendo) all'istante `atMs`:
// - il suo prerequisito ancora aperto;
// - le missioni della stessa storyline create prima, con una data già passata il giorno della chiusura.
// Non torna su una missione per cui Pol ha detto "Lascia aperta" dopo quella chiusura.
export const supersededBy = (missions, by, atMs) => {
  const day = calendarDay(atMs);
  const out = [];
  const p = by.prereqId && missions[by.prereqId];
  if (live(p) && !keptAfter(p, atMs)) out.push({ id: p.id, by: by.id, why: 'prereq' });
  for (const k of openKids(missions, by.id)) if (live(k) && !keptAfter(k, atMs) && !out.some(o => o.id === k.id)) out.push({ id: k.id, by: by.id, why: 'prereq' });
  if (by.story) {
    for (const x of Object.values(missions)) {
      if (x.id === by.id || x.story !== by.story || !live(x) || out.some(o => o.id === x.id) || keptAfter(x, atMs)) continue;
      const d = dateOf(x);
      if (d && d < day && (x.createdAt || 0) < (by.createdAt || 0)) out.push({ id: x.id, by: by.id, why: 'story' });
    }
  }
  return out;
};

// Da sistemare (riquadro in Missioni): le superate rimaste aperte, dalla chiusura più recente.
export const toSettle = ({ missions }) => {
  const seen = new Set();
  const out = [];
  const closed = Object.values(missions)
    .filter(m => m.status === 'done' && m.doneAt && !m.dropped)
    .sort((a, b) => b.doneAt - a.doneAt);
  for (const by of closed) {
    for (const o of supersededBy(missions, by, by.doneAt)) {
      if (seen.has(o.id)) continue;
      seen.add(o.id);
      out.push(o);
    }
  }
  return out;
};

// Fatta dentro questa: i passi rimasti entrano in `by`, la vecchia si chiude con i suoi XP all'ora di `by`.
export const absorbMission = (state, id, byId, nowMs, rand) => {
  const m = state.missions[id];
  const by = state.missions[byId];
  if (!live(m) || !by) return null;
  const at = by.status === 'done' && by.doneAt ? by.doneAt : nowMs;
  const day = gameDay(at);
  const left = (m.steps || []).filter(s => !s.done);
  const steps = (m.steps || []).map(s => (s.done ? { ...s } : { ...s, done: true, doneAt: at }));
  const xp = closeXp(m);
  const entry = { id: newId('e', at + 7, rand), t: at, kind: 'mission', contact: m.contact, xp, missionId: id, meta: !!m.meta, label: m.title };
  const doc = state.log?.[day];
  // L'ultimo ramo di una tappa: si chiude anche lei.
  const tc = tappaCloses(state.missions, [id], at, ms => newId('e', ms, rand), state.log, [entry]);
  const writes = [
    { coll: 'missions', id, data: { ...strip(m), steps, status: 'done', doneAt: at, doneIn: byId }, message: `Fatta dentro «${by.title}»: ${m.title}` },
    { coll: 'log', id: day, data: { ...(doc ? strip(doc) : {}), entries: [...(doc?.entries || []), entry, ...tc.added].sort((a, b) => a.t - b.t) }, message: `Chiusa: ${m.title} +${xp} XP` },
    ...tc.writes
  ];
  if (left.length) {
    writes.push({ coll: 'missions', id: byId, message: `Passi da «${m.title}»`, data: {
      ...strip(by), steps: [...(by.steps || []), ...left.map(s => ({ ...s, done: true, doneAt: at, from: id }))]
    } });
  }
  return {
    writes,
    summary: { kind: 'absorb', xp: xp + tc.added.reduce((s, e) => s + e.xp, 0), contact: missionContact(m) },
    undo: { day, ids: [entry.id, ...tc.added.map(e => e.id)], missions: { [id]: strip(m), ...tc.prev, ...(left.length ? { [byId]: strip(by) } : {}) } }
  };
};

// Non serviva: si archivia senza XP (resta nella storyline, barrata e segnata).
export const dropMission = (state, id, nowMs, rand = Math.random) => {
  const m = state.missions[id];
  if (!live(m)) return null;
  const tc = tappaCloses(state.missions, [id], nowMs, ms => newId('e', ms, rand), state.log);
  const day = gameDay(nowMs);
  const doc = state.log?.[day];
  const log = tc.added.length ? { coll: 'log', id: day, data: { ...(doc ? strip(doc) : {}), entries: [...(doc?.entries || []), ...tc.added] } } : null;
  return {
    writes: [{ coll: 'missions', id, data: { ...strip(m), status: 'done', doneAt: nowMs, dropped: true }, message: `Non serviva: ${m.title}` }, ...tc.writes, ...(log ? [{ ...log, message: tc.writes[0].message }] : [])],
    summary: { kind: 'drop', xp: tc.added.reduce((s, e) => s + e.xp, 0) },
    undo: { missions: { [id]: strip(m), ...tc.prev }, ...(log ? { day, ids: tc.added.map(e => e.id) } : {}) }
  };
};

// Lascia aperta: la domanda non torna per le chiusure fatte fin qui.
export const keepMission = (state, id, nowMs) => {
  const m = state.missions[id];
  if (!live(m)) return null;
  return {
    writes: [{ coll: 'missions', id, data: { ...strip(m), keptAt: nowMs }, message: `Resta aperta: ${m.title}` }],
    summary: { kind: 'keep' },
    undo: { missions: { [id]: strip(m) } }
  };
};
