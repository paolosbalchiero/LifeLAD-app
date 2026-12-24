import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storyPicks, chooseWeekStory, storylines, missionsBoard, contactBoard, findMissions } from '../core/index.js';

const T0 = Date.parse('2026-12-21T10:30:00+01:00');
const DAY_MS = 864e5;
const state = () => ({
  missions: {
    a1: { id: 'a1', title: 'Mix', contact: 'studio', story: 'EP', status: 'done', doneAt: T0 - DAY_MS, createdAt: 1 },
    a2: { id: 'a2', title: 'Master', contact: 'studio', story: 'EP', status: 'open', createdAt: 2, prereqId: 'a3' },
    a3: { id: 'a3', title: 'Copertina', contact: 'studio', story: 'EP', status: 'open', createdAt: 3, due: '2026-12-30' },
    b1: { id: 'b1', title: 'Bolletta luce', contact: 'banca', story: 'Conti', status: 'done', doneAt: T0 - 20 * DAY_MS, createdAt: 1 },
    b2: { id: 'b2', title: 'Bolletta gas', contact: 'banca', story: 'Conti', status: 'open', createdAt: 2, due: '2026-12-19' },
    c1: { id: 'c1', title: 'CV', contact: 'banca', story: 'Lavoro', status: 'open', createdAt: 1, notes: 'chiedere a Mario' },
    d1: { id: 'd1', title: 'Letto', contact: 'safehouse', status: 'open', repeat: 'daily', createdAt: 1 },
    d2: { id: 'd2', title: 'Spazzatura', contact: 'safehouse', status: 'done', doneAt: T0 - 2 * DAY_MS, createdAt: 2 }
  },
  log: {}
});

test('storylines: progress, next mission, contact, near the end', () => {
  const s = Object.fromEntries(storylines(state(), T0).map(x => [x.name, x]));
  assert.deepEqual([s.EP.done, s.EP.total, s.EP.open, s.EP.next, s.EP.contact, s.EP.left], [1, 3, 2, 'a3', 'studio', 2], 'blocked a2 is not next');
  assert.equal(s.Conti.left, 1, 'manca 1');
  assert.equal(s.Conti.wanted, 1, 'overdue is wanted');
  assert.equal(s.Lavoro.contact, 'lavoro', 'Banca + storyline Lavoro goes to Lavoro');
  assert.equal(s.Lavoro.left, 0, 'nothing done yet: not near the end');
});

test('missionsBoard: moving in the last 7 days, still sorted by deadline', () => {
  const b = missionsBoard(state(), T0);
  assert.deepEqual(b.moving.map(s => s.name), ['EP']);
  assert.deepEqual(b.still.map(s => s.name), ['Conti', 'Lavoro']);
  assert.deepEqual(b.counts, { open: 5, blocked: 1, repeat: 1, stories: 3 });
  assert.equal(b.contacts.find(c => c.id === 'soldi').open, 1);
  assert.equal(b.contacts.find(c => c.id === 'lavoro').open, 1);
  assert.equal(b.contacts.find(c => c.id === 'studio').stories, 1);
});

test('contactBoard: next unblocked, storylines with their missions, loose and closed', () => {
  const c = contactBoard(state(), 'studio', T0);
  assert.equal(c.next, 'a3');
  assert.deepEqual(c.stories.map(s => [s.name, s.mine]), [['EP', ['a3', 'a2']]]);
  assert.equal(c.blocked, 1);
  const casa = contactBoard(state(), 'casa', T0);
  assert.deepEqual([casa.loose, casa.closed], [['d1'], ['d2']]);
});

test('findMissions: text in title, notes, steps; filters', () => {
  assert.deepEqual(findMissions(state(), T0, {}), [], 'nothing asked, nothing shown');
  assert.deepEqual(findMissions(state(), T0, { q: 'bolletta' }), ['b2']);
  assert.deepEqual(findMissions(state(), T0, { q: 'mario' }), ['c1']);
  assert.deepEqual(findMissions(state(), T0, { blocked: true }), ['a2']);
  const s = state();
  s.missions.b2.ctx = ['pc'];
  assert.deepEqual(findMissions(s, T0, { ctx: 'pc' }).filter(id => id === 'b2'), ['b2']);
  assert.ok(findMissions(s, T0, { ctx: 'pc' }).every(id => (s.missions[id].ctx || []).includes('pc')));
  assert.deepEqual(findMissions(state(), T0, { repeat: true }), ['d1']);
  assert.deepEqual(findMissions(state(), T0, { done: true }), ['a1', 'd2', 'b1']);
  assert.deepEqual(findMissions(state(), T0, { done: true, q: 'bolletta' }), ['b1']);
});

test('storyPicks: week storyline first, then moving, then still', () => {
  const s = { ...state(), weeks: { '2026-12-21': { story: 'b1', target: 500 } } };
  assert.deepEqual([storyPicks(s, T0).week, storyPicks(s, T0).list.map(x => x.name)], ['Conti', ['Conti', 'EP', 'Lavoro']]);
  assert.equal(storyPicks(state(), T0).week, null, 'nothing chosen');
});

test('chooseWeekStory: saves the next mission, keeps the rest of the week, can be cleared', () => {
  const s = { ...state(), weeks: { '2026-12-21': { id: '2026-12-21', story: 'b2', target: 500 } } };
  const [w] = chooseWeekStory(s, 'EP', T0).writes;
  assert.deepEqual([w.coll, w.id, w.data], ['weeks', '2026-12-21', { story: 'a3', target: 500 }]);
  assert.deepEqual(chooseWeekStory(state(), null, T0).writes[0].data, { story: '' });
  assert.equal(chooseWeekStory(s, 'Sparita', T0), null);
});
