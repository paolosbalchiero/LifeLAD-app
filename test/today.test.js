import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildToday, pickNow, startTimer, stopTimer, closeMission, toggleStep, undoWrites, gameDay } from '../core/index.js';

const T0 = Date.parse('2026-12-21T10:30:00+01:00');
const DAY = '2026-12-21';
const MIN = 60000;
let seed = 0;
const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);

const base = () => ({
  missions: {
    a: { id: 'a', title: 'Mix del brano', contact: 'studio', type: 'storia', energy: 3, mins: 60, status: 'open', people: 'Mario', steps: [{ t: 'Apri il progetto', done: false }, { t: 'Esporta', done: false }] },
    b: { id: 'b', title: 'Chiama Mario', contact: 'crew', type: 'free', energy: 1, mins: 10, status: 'open', people: 'Mario' },
    c: { id: 'c', title: 'Bolletta', contact: 'banca', type: 'secondaria', mins: 30, status: 'open' },
    d: { id: 'd', title: 'Letto', contact: 'safehouse', type: 'free', mins: 5, status: 'open', repeat: 'daily' },
    w: { id: 'w', title: 'Aspetta', contact: 'studio', type: 'secondaria', status: 'open', steps: [{ t: 'Attendere la risposta', done: false }] },
    x: { id: 'x', title: 'Bloccata', contact: 'studio', type: 'secondaria', status: 'open', prereqId: 'a' }
  },
  log: {},
  game: {},
  places: {}
});

// Applica le scritture come farebbe lo store.
const apply = (state, writes) => {
  const s = structuredClone(state);
  for (const w of writes) {
    s[w.coll] ??= {};
    if (w.op === 'delete') delete s[w.coll][w.id];
    else s[w.coll][w.id] = { ...w.data, id: w.id };
  }
  return s;
};
const entries = s => Object.values(s.log).flatMap(d => d.entries);

test('pickNow: timer, then today queue, then planner', () => {
  const s = base();
  assert.deepEqual(pickNow({ missions: s.missions, game: {}, day: DAY, nowMs: T0, plan: [{ id: 'd', kind: 'main', start: 1320 }, { id: 'b', kind: 'chain', start: 600 }, { id: 'c', kind: 'main', start: 840 }] }), { id: 'c', source: 'planner', start: 840 }, 'earliest main block');
  const game = { queue: { day: DAY, ids: ['x', 'w', 'b'] } };
  assert.deepEqual(pickNow({ missions: s.missions, game, day: DAY, nowMs: T0, plan: [] }), { id: 'b', source: 'queue' }, 'skips blocked and waiting');
  assert.equal(pickNow({ missions: s.missions, game: { queue: { day: '2026-12-16', ids: ['b'] } }, day: DAY, nowMs: T0, plan: [] }), null, 'old queue ignored');
  assert.deepEqual(pickNow({ missions: s.missions, game, day: DAY, nowMs: T0, plan: [], pin: { day: DAY, id: 'c' } }), { id: 'c', source: 'pin' }, 'touched mission stays in front');
  assert.deepEqual(pickNow({ missions: s.missions, game, day: DAY, nowMs: T0, plan: [], pin: { day: '2026-12-20', id: 'c' } }).source, 'queue', 'yesterday pin ignored');
  const timer = { active: true, missionId: 'a', start: T0 };
  assert.deepEqual(pickNow({ missions: s.missions, game: { ...game, timer }, day: DAY, nowMs: T0, plan: [] }), { id: 'a', source: 'timer' });
});

test('buildToday: Adesso is out of the day list, contacts use the new names', () => {
  const t = buildToday({ ...base(), nowMs: T0 });
  assert.equal(t.day, DAY);
  assert.ok(t.now);
  assert.ok(!t.items.some(i => i.kind === 'main' && i.id === t.now.id));
  assert.deepEqual(t.contacts.map(c => c.id), ['studio', 'live', 'lavoro', 'soldi', 'salute', 'casa', 'making', 'persone']);
  assert.equal(t.contacts.find(c => c.id === 'studio').open, 3);
  assert.equal(t.contacts.find(c => c.id === 'soldi').open, 1);
});

test('timer: start, stop, minutes and XP with the new rules', () => {
  let s = base();
  const r1 = startTimer(s, 'a', T0, rand);
  s = apply(s, r1.writes);
  assert.equal(s.game.timer.active, true);
  assert.equal(s.game.timer.missionId, 'a');
  assert.equal(startTimer(s, 'a', T0 + MIN, rand), null, 'same mission twice');
  const r2 = stopTimer(s, T0 + 47 * MIN, rand);
  s = apply(s, r2.writes);
  assert.equal(s.game.timer.active, false);
  const e = entries(s);
  assert.equal(e.length, 1);
  assert.deepEqual([e[0].kind, e[0].mins, e[0].xp, e[0].missionId, e[0].contact], ['time', 47, 15, 'a', 'studio']);
  assert.equal(r2.summary.xp, 15);
});

test('starting another mission logs the time of the running one', () => {
  let s = apply(base(), startTimer(base(), 'a', T0, rand).writes);
  s = apply(s, startTimer(s, 'c', T0 + 30 * MIN, rand).writes);
  assert.equal(s.game.timer.missionId, 'c');
  assert.deepEqual(entries(s).map(e => [e.missionId, e.mins, e.xp]), [['a', 30, 10]]);
});

test('close: XP from the estimate, timer time added, mission done', () => {
  let s = apply(base(), startTimer(base(), 'a', T0, rand).writes);
  const r = closeMission(s, 'a', T0 + 50 * MIN, { rand });
  s = apply(s, r.writes);
  assert.equal(s.missions.a.status, 'done');
  assert.equal(s.missions.a.doneAt, T0 + 50 * MIN);
  assert.equal(s.game.timer.active, false);
  assert.deepEqual(entries(s).map(e => [e.kind, e.xp]), [['time', 15], ['mission', 60]]);
  assert.equal(r.summary.xp, 75);
  assert.equal(r.summary.contact, 'studio');
  assert.equal(closeMission(s, 'a', T0 + 51 * MIN, { rand }), null, 'already closed');
});

test('close: blocked missions do not close, daily ones stay open', () => {
  const s = base();
  assert.equal(closeMission(s, 'x', T0, { rand }), null);
  const s2 = apply(s, closeMission(s, 'd', T0, { rand }).writes);
  assert.equal(s2.missions.d.status, 'open');
  assert.equal(s2.missions.d.lastDone, DAY);
  assert.equal(closeMission(s2, 'd', T0 + MIN, { rand }), null, 'done for today');
});

test('combo: linked mission closed within 30 minutes', () => {
  let s = apply(base(), closeMission(base(), 'a', T0, { rand }).writes);
  const r = closeMission(s, 'b', T0 + 20 * MIN, { rand });
  s = apply(s, r.writes);
  const e = entries(s);
  assert.deepEqual(e.filter(x => x.missionId === 'b').map(x => [x.kind, x.tag ?? null, x.xp, x.combo ?? null]), [['mission', null, 5, 2], ['bonus', 'combo', 10, null]]);
  assert.equal(r.summary.combo, 2);
  const late = closeMission(apply(base(), closeMission(base(), 'a', T0, { rand }).writes), 'b', T0 + 31 * MIN, { rand });
  assert.equal(late.summary.combo, 0, 'too late');
  const unlinked = closeMission(apply(base(), closeMission(base(), 'a', T0, { rand }).writes), 'c', T0 + 5 * MIN, { rand });
  assert.equal(unlinked.summary.combo, 0, 'no shared person, place, context or story');
});

test('first step gives Partito once a day', () => {
  let s = base();
  const r1 = toggleStep(s, 'a', 0, T0, rand);
  s = apply(s, r1.writes);
  assert.equal(s.missions.a.steps[0].done, true);
  assert.equal(r1.summary.xp, 10);
  s = apply(s, toggleStep(s, 'a', 1, T0 + MIN, rand).writes);
  assert.deepEqual(entries(s).map(e => [e.tag, e.xp]), [['start', 10]]);
  const w = toggleStep(base(), 'w', 0, T0, rand);
  assert.equal(w.summary.xp, 0, 'wait steps give nothing');
});

test('undo puts everything back and keeps entries written by others', () => {
  const s0 = apply(base(), startTimer(base(), 'a', T0, rand).writes);
  const r = closeMission(s0, 'a', T0 + 20 * MIN, { rand });
  let s = apply(s0, r.writes);
  s.log[DAY].entries.push({ id: 'claude1', t: T0 + 21 * MIN, kind: 'mission', xp: 5, contact: 'crew' });
  s = apply(s, undoWrites(s, r.undo));
  assert.equal(s.missions.a.status, 'open');
  assert.equal(s.game.timer.active, true);
  assert.deepEqual(entries(s).map(e => e.id), ['claude1']);
});

test('log goes to the game day: before 5 it is still yesterday', () => {
  const late = Date.parse('2026-12-22T02:10:00+01:00');
  assert.equal(gameDay(late), DAY);
  const r = closeMission(base(), 'c', late, { rand });
  assert.ok(r.writes.some(w => w.coll === 'log' && w.id === DAY));
});
