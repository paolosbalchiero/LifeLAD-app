import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offTrack, fixedBlocks, buildToday } from '../core/index.js';

const DAY = '2026-12-22';
const at = hm => Date.parse(`${DAY}T${hm}:00+01:00`);
const plan = { day: DAY, blocks: [{ id: 'a', start: 600, end: 660 }, { id: 'b', start: 900, end: 960 }, { id: 'c', start: 1200, end: 1230 }] };
const ms = () => ({
  a: { id: 'a', title: 'A', status: 'open' }, b: { id: 'b', title: 'B', status: 'open' }, c: { id: 'c', title: 'C', status: 'open' },
  od: { id: 'od', title: 'Scaduta', status: 'open', due: '2026-12-18' }, ev: { id: 'ev', title: 'Evento', type: 'evento', when: '2026-12-20T10:00', status: 'open' },
  rep: { id: 'rep', title: 'Ripetibile', repeat: 'daily', due: '2026-12-01', status: 'open' }, soon: { id: 'soon', title: 'Domani', due: '2026-12-23', status: 'open' }
});

test('skipped 30 minutes after the end, overdue without a place, max 5', () => {
  const s = { missions: ms(), log: {}, game: { dayplan: plan } };
  assert.deepEqual(offTrack(s, DAY, at('11:20')).missions, ['od', 'ev']);
  const r = offTrack(s, DAY, at('11:31'));
  assert.deepEqual(r.missions, ['a', 'od', 'ev']);
  assert.equal(r.stars, 3);
  assert.equal(r.items[0].why, 'skipped');
  assert.equal(offTrack({ ...s, game: {} }, DAY, at('11:31')).missions.length, 2);
});

test('closing, 15 minutes of timer, moving, dropping or running remove a star', () => {
  const m = ms();
  m.a.status = 'done';
  m.od.due = '2026-12-24';
  m.ev.dropped = true; m.ev.status = 'done';
  const log = { [DAY]: { entries: [{ kind: 'time', missionId: 'b', mins: 15, t: at('16:30') }] } };
  assert.deepEqual(offTrack({ missions: m, log, game: { dayplan: plan } }, DAY, at('21:00')).missions, ['c']);
  assert.deepEqual(offTrack({ missions: m, log, game: { dayplan: plan, timer: { active: true, missionId: 'c' } } }, DAY, at('21:00')).missions, []);
  const log2 = { [DAY]: { entries: [{ kind: 'time', missionId: 'b', mins: 10, t: at('16:30') }] } };
  assert.ok(offTrack({ missions: m, log: log2, game: { dayplan: plan } }, DAY, at('21:00')).missions.includes('b'));
});

test('an overdue mission inside the fixed day counts only when skipped', () => {
  const m = ms();
  const p = { day: DAY, blocks: [...plan.blocks, { id: 'od', start: 1300, end: 1330 }] };
  assert.ok(!offTrack({ missions: m, log: {}, game: { dayplan: p } }, DAY, at('16:00')).missions.includes('od'));
  assert.ok(offTrack({ missions: m, log: {}, game: { dayplan: p } }, DAY, at('22:45')).missions.includes('od'));
});

test('after midnight the game day keeps counting', () => {
  const r = offTrack({ missions: ms(), log: {}, game: { dayplan: plan } }, DAY, Date.parse('2026-12-23T01:00:00+01:00'));
  assert.deepEqual(r.missions.slice(0, 3), ['a', 'b', 'c']);
});

test('buildToday fixes the day once and uses it for the stars', () => {
  const missions = { x: { id: 'x', title: 'X', contact: 'studio', type: 'secondaria', mins: 30, status: 'open' } };
  const t1 = buildToday({ missions, log: {}, game: {}, nowMs: at('10:00') });
  assert.equal(t1.fixPlan.day, DAY);
  assert.ok(t1.fixPlan.blocks.some(b => b.id === 'x'));
  assert.equal(t1.wanted.stars, 0);
  const t2 = buildToday({ missions, log: {}, game: { dayplan: t1.fixPlan }, nowMs: at('23:00') });
  assert.equal(t2.fixPlan, null);
  assert.deepEqual(t2.wanted.missions, ['x']);
  assert.equal(fixedBlocks([{ kind: 'pause', start: 1, end: 2 }, { kind: 'main', id: 'q', start: 3, end: 4 }]).length, 1);
});
