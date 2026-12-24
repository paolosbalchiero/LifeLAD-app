// La scheda missione (docs/design.md, tavola 5 D): cosa mostrare e le azioni che non stanno in Oggi.
import { gameDay } from './dates.js';
import { isBlocked, isDone, unlockAt, chunkOf, unmarkRepeat } from './missions.js';
import { linker, RULES } from './planner.js';
import { closeXp, estimate } from './rules.js';
import { comboXp } from './xp.js';
import { wanted } from './wanted.js';
import { flattenLog } from './progress.js';

const strip = ({ id, ...data }) => data;

// Perché è bloccata, come in dashbored (blockedBy): prima un'altra missione, un'ora, o un testo da confermare.
export const blockReason = (m, missions, nowMs) => {
  const p = m.prereqId && missions[m.prereqId];
  if (p && p.status !== 'done') return { kind: 'prereq', id: p.id, title: p.title };
  const at = unlockAt(m, missions);
  if (at > nowMs) return { kind: 'time', at };
  if (m.prereqText && !m.unlocked) return { kind: 'text', text: m.prereqText };
  return null;
};

export const storyOf = (missions, m) => {
  if (!m.story) return { name: '', list: [], done: 0 };
  // Prima le chiuse in ordine di chiusura, poi le aperte in ordine di creazione: si legge come una strada fatta e da fare.
  const created = (a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id));
  const all = Object.values(missions).filter(x => x.story === m.story);
  const list = [
    ...all.filter(x => x.status === 'done').sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0) || created(a, b)),
    ...all.filter(x => x.status !== 'done').sort(created)
  ];
  return { name: m.story, list: list.map(x => x.id), done: list.filter(x => x.status === 'done').length };
};

// Già che ci sei: le missioni legate come nelle catene del planner (regole §13), le più legate prima.
export const linkedFor = ({ missions, places = {} }, m, day, { rules = RULES, max = 3 } = {}) => {
  const { links, score } = linker({ rules, places });
  return Object.values(missions)
    .filter(x => x.id !== m.id && !isDone(x, day) && !x.sos && x.type !== 'evento')
    .map(x => ({ x, l: links(m, x) }))
    .map(o => ({ ...o, kind: rules.chain.order.find(k => k in o.l) }))
    .filter(o => o.kind)
    .sort((a, b) => score(b.l) - score(a.l) || estimate(a.x) - estimate(b.x))
    .slice(0, max)
    .map((o, i) => ({ id: o.x.id, link: { kind: o.kind, value: o.l[o.kind] }, xp: closeXp(o.x), combo: comboXp(i + 2) }));
};

export const missionView = (state, id, nowMs, opts = {}) => {
  const { missions, log = {}, game = {} } = state;
  const m = missions[id];
  if (!m) return null;
  const day = gameDay(nowMs);
  const steps = m.steps || [];
  const done = isDone(m, day);
  const w = wanted(missions, flattenLog(log), day);
  const linked = done ? [] : linkedFor(state, m, day, opts);
  const queue = game.queue?.day === day ? game.queue.ids || [] : [];
  return {
    id, day, done,
    blocked: done ? null : blockReason(m, missions, nowMs),
    current: steps.findIndex(s => !s.done),
    stepsDone: steps.filter(s => s.done).length,
    chunk: done ? null : chunkOf(m),
    wanted: w.missions.includes(id),
    story: storyOf(missions, m),
    linked,
    comboMax: linked.length ? closeXp(m) + linked.slice(0, 2).reduce((s, o) => s + o.xp + o.combo, 0) : 0,
    unlocks: Object.values(missions).filter(x => x.prereqId === id && x.status !== 'done').map(x => x.id),
    inQueue: queue.includes(id),
    running: !!(game.timer?.active && game.timer.missionId === id)
  };
};

// ---------- azioni ----------

// Riapri (dashbored reopen): la missione torna aperta e dal registro esce la sua ultima chiusura, con i premi legati.
export const reopenMission = (state, id, nowMs) => {
  const m = state.missions[id];
  const day = gameDay(nowMs);
  if (!m || !isDone(m, day)) return null;
  const next = m.repeat ? unmarkRepeat(strip(m)) : { ...strip(m), status: 'open', doneAt: null };
  const writes = [{ coll: 'missions', id, data: next, message: `Riaperta: ${m.title}` }];
  const closes = flattenLog(state.log || {}).filter(e => e.kind === 'mission' && e.missionId === id).sort((a, b) => b.t - a.t);
  const last = closes[0];
  const removed = [];
  if (last) {
    const doc = state.log[last.day];
    const drop = e => e.id === last.id || (e.kind === 'bonus' && ['combo', 'rush'].includes(e.tag) && e.missionId === id && Math.abs(e.t - last.t) < 10);
    const entries = (doc.entries || []).filter(e => !drop(e));
    removed.push(...(doc.entries || []).filter(drop));
    writes.push(entries.length
      ? { coll: 'log', id: last.day, data: { ...strip(doc), entries }, message: `Riaperta: ${m.title}` }
      : { coll: 'log', id: last.day, op: 'delete', message: `Riaperta: ${m.title}` });
  }
  return {
    writes,
    summary: { kind: 'reopen', xp: -removed.reduce((s, e) => s + (e.xp || 0), 0) },
    undo: { missions: { [id]: strip(m) }, restore: last ? { day: last.day, entries: removed } : null }
  };
};

// Metti in coda / togli dalla coda (game/queue di oggi; una coda di un altro giorno riparte vuota).
export const toggleQueue = (state, id, nowMs) => {
  const day = gameDay(nowMs);
  const q = state.game?.queue;
  const ids = q?.day === day ? [...(q.ids || [])] : [];
  const inQ = ids.includes(id);
  const next = inQ ? ids.filter(x => x !== id) : [...ids, id];
  const title = state.missions[id]?.title ?? id;
  return {
    writes: [{ coll: 'game', id: 'queue', data: { day, ids: next }, message: `${inQ ? 'Tolta dalla coda' : 'In coda'}: ${title}` }],
    summary: { kind: 'queue', inQueue: !inQ },
    undo: { game: { queue: q ? strip(q) : null } }
  };
};

// "Sbloccata": il blocco a testo (prereqText) è risolto.
export const unlockMission = (state, id) => {
  const m = state.missions[id];
  if (!m?.prereqText || m.unlocked) return null;
  return {
    writes: [{ coll: 'missions', id, data: { ...strip(m), unlocked: true }, message: `Sbloccata: ${m.title}` }],
    summary: { kind: 'unlock' },
    undo: { missions: { [id]: strip(m) } }
  };
};
