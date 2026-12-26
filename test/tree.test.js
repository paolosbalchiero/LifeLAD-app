// Storyline ad albero (docs/design.md "Storyline ad albero", 26/12/2026). Missioni inventate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBlocked, blockReason, closeMission, dropMission, pathUp, below, orderOpen, missionView, supersededBy, BRANCH_XP } from '../core/index.js';

const T0 = Date.parse('2026-12-26T11:00:00+01:00');
const DAY = '2026-12-26';
let seed = 1;
const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
const M = (id, o = {}) => ({ id, title: id, contact: 'studio', story: 'Disco di Mario', type: 'secondaria', mins: 30, status: 'open', steps: [], createdAt: 1, ...o });
// Pubblicare ← Disco chiuso ← (mix ← take), (Uscita pronta: tappa ← distributore, etichette)
const tree = () => {
  const list = [
    M('pub', { main: true, boss: true, due: '2027-03-31' }),
    M('chiuso', { to: 'pub', due: '2027-02-01' }),
    M('mix', { to: 'chiuso' }), M('take', { to: 'mix' }),
    M('uscita', { to: 'pub', tappa: true }),
    M('distr', { to: 'uscita' }), M('etich', { to: 'uscita' })
  ];
  return { missions: Object.fromEntries(list.map(m => [m.id, m])), log: {}, game: {}, places: {} };
};
const apply = (s, r) => {
  const out = { ...s, missions: { ...s.missions }, log: { ...s.log } };
  for (const w of r.writes) if (w.coll === 'missions') out.missions[w.id] = { id: w.id, ...w.data }; else if (w.coll === 'log') out.log[w.id] = { id: w.id, ...w.data };
  return out;
};

test('a mission waits for its open branches; leaves are free; a tappa is never doable', () => {
  const { missions } = tree();
  assert.equal(isBlocked(missions.take, missions, T0), false);
  assert.equal(isBlocked(missions.mix, missions, T0), true);
  assert.equal(isBlocked(missions.pub, missions, T0), true);
  assert.equal(isBlocked(missions.uscita, missions, T0), true);
  assert.deepEqual(blockReason(missions.mix, missions, T0), { kind: 'prereq', id: 'take', title: 'take' });
  const after = { ...missions, take: { ...missions.take, status: 'done' } };
  assert.equal(isBlocked(after.mix, after, T0), false, 'the branch below is closed');
  const dropped = { ...missions, take: { ...missions.take, status: 'done', dropped: true } };
  assert.equal(isBlocked(dropped.mix, dropped, T0), false, 'a dropped branch does not count');
});

test('the road up to the main quest, and what is below a mission', () => {
  const { missions } = tree();
  assert.deepEqual(pathUp(missions, 'take'), ['take', 'mix', 'chiuso', 'pub']);
  assert.deepEqual([...below(missions, 'chiuso')].sort(), ['mix', 'take']);
  const loop = { a: M('a', { to: 'b' }), b: M('b', { to: 'a' }) };
  assert.deepEqual(pathUp(loop, 'a'), ['a', 'b'], 'a loop in the data stops');
});

test('closing the last branch closes the tappa with +20 "Ramo chiuso"; the first one does not', () => {
  let s = tree();
  const r1 = closeMission(s, 'distr', T0, { rand });
  assert.equal(r1.writes.filter(w => w.coll === 'missions').length, 1);
  s = apply(s, r1);
  const r2 = closeMission(s, 'etich', T0 + 3 * 3600000, { rand });
  const shut = r2.writes.find(w => w.coll === 'missions' && w.id === 'uscita');
  assert.equal(shut.data.status, 'done');
  const bonus = r2.writes.find(w => w.coll === 'log').data.entries.find(e => e.tag === 'branch');
  assert.equal(bonus.xp, BRANCH_XP);
  assert.equal(bonus.missionId, 'uscita');
  assert.equal(r2.summary.xp, 20 + BRANCH_XP, 'close XP plus the branch bonus');
  assert.ok(r2.undo.missions.uscita, 'undo reopens the tappa too');
});

test('dropping the last branch also closes the tappa', () => {
  let s = tree();
  s = apply(s, closeMission(s, 'distr', T0, { rand }));
  const r = dropMission(s, 'etich', T0 + 60000, rand);
  assert.ok(r.writes.some(w => w.id === 'uscita' && w.data.status === 'done'));
  assert.equal(r.summary.xp, BRANCH_XP);
  assert.ok(r.undo.ids.length === 1 && r.undo.missions.uscita);
});

test('"done anyway" closes a mission with open branches; the branches become to settle', () => {
  const s = tree();
  assert.equal(closeMission(s, 'mix', T0, { rand }), null);
  const r = closeMission(s, 'mix', T0, { rand, force: true });
  assert.ok(r);
  const after = apply(s, r);
  assert.deepEqual(supersededBy(after.missions, after.missions.mix, T0).map(o => o.id), ['take']);
});

test('branches come before what they lead to, and inherit its date', () => {
  const { missions } = tree();
  const order = orderOpen(Object.values(missions), DAY).map(m => m.id);
  assert.ok(order.indexOf('take') < order.indexOf('mix') && order.indexOf('mix') < order.indexOf('chiuso') && order.indexOf('chiuso') < order.indexOf('pub'));
  assert.ok(order.indexOf('take') < order.indexOf('distr'), 'the branch for the nearer goal (1/2) comes before the one for the release (31/3)');
});

test('the mission sheet says what a mission leads to', () => {
  const s = tree();
  assert.deepEqual(missionView(s, 'take', T0).unlocks, ['mix']);
  assert.deepEqual(missionView(s, 'uscita', T0).blocked.kind, 'prereq');
});
