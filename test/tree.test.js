// Storyline ad albero (docs/design.md "Storyline ad albero", 26/12/2026). Missioni inventate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isBlocked, blockReason, closeMission, dropMission, pathUp, below, orderOpen, missionView, supersededBy, BRANCH_XP, questXp, insideXp, reopenMission, absorbMission, undoWrites } from '../core/index.js';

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

// Contenitore (Pol, 28/12/2026): una main quest `tappa` si chiude con l'ultima missione e dà il 20% degli XP raccolti dentro.
const day = () => ({ missions: Object.fromEntries([
  M('festa', { main: true, tappa: true, boss: true, mins: 600 }), M('spesa', { to: 'gita' }), M('gita', { to: 'festa' }), M('cena', { to: 'festa' })
].map(m => [m.id, m])), log: {}, game: {}, places: {} });

test('quest bonus: 20% rounded to 5, from 40 to 200', () => {
  assert.deepEqual([0, 100, 520, 540, 1000, 5000].map(questXp), [40, 40, 105, 110, 200, 200]);
});

test('a container main quest closes with its last mission, with a bonus on what is inside', () => {
  let s = day();
  s.log['2026-12-26'] = { id: '2026-12-26', entries: [{ id: 'x', t: T0 - 9e6, kind: 'time', missionId: 'spesa', contact: 'studio', xp: 400, mins: 1200, label: 'x' }, { id: 'y', t: T0 - 8e6, kind: 'time', missionId: 'altra', contact: 'studio', xp: 999, mins: 9, label: 'y' }] };
  for (const [i, id] of ['spesa', 'gita'].entries()) s = apply(s, closeMission(s, id, T0 + i * 3 * 3600000, { rand }));
  assert.equal(s.missions.festa.status, 'open');
  const r = closeMission(s, 'cena', T0 + 7 * 3600000, { rand });
  const before = s;
  s = apply(s, r);
  assert.equal(s.missions.festa.status, 'done');
  const inside = insideXp(s.missions, s.log, 'festa');
  const e = Object.values(s.log).flatMap(d => d.entries).find(x => x.missionId === 'festa');
  assert.equal(inside, 460);
  assert.equal(e.xp, questXp(inside));
  assert.equal(e.label, 'Completata: festa');
  // Riaprire una missione dentro riapre il contenitore e toglie il bonus; Annulla rimette tutto.
  const o = reopenMission(s, 'gita', T0 + 8 * 3600000);
  const open = apply(s, o);
  assert.equal(open.missions.festa.status, 'open');
  assert.ok(!Object.values(open.log).flatMap(d => d.entries).some(x => x.missionId === 'festa'));
  const back = apply(open, { writes: undoWrites(open, o.undo) });
  assert.deepEqual(back.missions, s.missions);
  assert.deepEqual(back.log['2026-12-26'].entries.map(x => x.id).sort(), s.log['2026-12-26'].entries.map(x => x.id).sort());
  assert.equal(reopenMission(s, 'festa', T0 + 8 * 3600000), null, 'a container does not reopen by itself');
  assert.equal(before.missions.festa.status, 'open');
});

test('reopening on another day: the bonus of the container goes back where it was', () => {
  let s = day();
  s = apply(s, closeMission(s, 'spesa', T0, { rand }));
  s = apply(s, closeMission(s, 'gita', T0 + 3600000, { rand }));
  s = apply(s, closeMission(s, 'cena', T0 + 30 * 3600000, { rand }));
  assert.equal(s.missions.festa.status, 'done');
  const o = reopenMission(s, 'gita', T0 + 31 * 3600000), open = apply(s, o);
  const ids = x => Object.values(x.log).flatMap(d => d.entries).map(e => e.id).sort();
  assert.equal(ids(open).length, ids(s).length - 1 - (s.log['2026-12-26'].entries.some(e => e.tag === 'combo') ? 1 : 0) - 1);
  assert.deepEqual(ids(apply(open, { writes: undoWrites(open, o.undo) })), ids(s));
});

test('a last branch done inside another mission also closes the container', () => {
  let s = day();
  s.missions.extra = M('extra', { status: 'done', doneAt: T0 });
  for (const [i, id] of ['spesa', 'gita'].entries()) s = apply(s, closeMission(s, id, T0 + i * 3600000, { rand }));
  const r = absorbMission(s, 'cena', 'extra', T0 + 3 * 3600000, rand);
  assert.equal(apply(s, r).missions.festa.status, 'done');
  assert.ok(r.undo.missions.festa);
});
