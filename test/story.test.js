// Ordine delle storyline (core/story.js): come succederanno le cose. Missioni inventate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { orderOpen, orderStory, storylines, missionView } from '../core/index.js';

const DAY = '2026-12-24', NOW = Date.parse('2026-12-24T17:30:00+01:00');
let n = 0;
const M = (id, o = {}) => ({ id, title: id, contact: 'persone', story: 'S', status: 'open', type: 'secondaria', mins: 10, createdAt: ++n, steps: [], ...o });
const ids = list => orderOpen(list, DAY).map(m => m.id);

test('an appointment today comes before a later one, whatever was created first', () => {
  const party = M('party', { type: 'evento', when: '2026-12-31T21:00' });
  const confirm = M('confirm', { type: 'evento', when: '2026-12-24T19:30' });
  assert.deepEqual(ids([party, confirm]), ['confirm', 'party']);
  const s = { missions: { party, confirm }, log: {}, weeks: {} };
  const line = storylines(s, NOW)[0];
  assert.equal(line.next, 'confirm', 'the next step is tonight, not the party');
  assert.equal(line.due, '2026-12-24');
  assert.deepEqual(missionView(s, 'party', NOW).story.list, ['confirm', 'party']);
});

test('undated missions come before the next appointment, but after what is due by tomorrow', () => {
  assert.deepEqual(ids([M('gig', { type: 'evento', when: '2027-01-20T21:00' }), M('today', { due: DAY }), M('prep')]), ['today', 'prep', 'gig']);
});

test('nothing stands before what unlocks it', () => {
  const list = [M('publish', { due: '2027-03-31', prereqId: 'upload' }), M('closed', { due: '2027-02-01' }), M('upload', { prereqId: 'closed' }), M('mix', { prereqId: 'take' }), M('take')];
  assert.deepEqual(ids(list), ['take', 'mix', 'closed', 'upload', 'publish']);
});

test('a prerequisite inherits the closer date of what it unlocks', () => {
  assert.deepEqual(ids([M('loose'), M('send', { due: '2026-12-31', prereqId: 'cv' }), M('cv')]), ['cv', 'loose', 'send']);
  assert.deepEqual(ids([M('loose'), M('send', { due: '2026-12-25', prereqId: 'cv' }), M('cv')]), ['cv', 'send', 'loose']);
});

test('waiting for something in words goes last among the undated; same day sorted by time', () => {
  assert.deepEqual(ids([M('warm', { prereqText: 'Quando fa caldo' }), M('free')]), ['free', 'warm']);
  assert.deepEqual(ids([M('late', { when: '2026-12-24T21:00' }), M('early', { when: '2026-12-24T09:00' })]), ['early', 'late']);
});

test('two missions waiting for each other never disappear', () => {
  assert.deepEqual(ids([M('a', { prereqId: 'b' }), M('b', { prereqId: 'a' }), M('c', { prereqId: 'c' })]).sort(), ['a', 'b', 'c']);
});

test('closed ones first, by closing time', () => {
  assert.deepEqual(orderStory([M('x'), M('d2', { status: 'done', doneAt: 2 }), M('d1', { status: 'done', doneAt: 1 })], DAY).map(m => m.id), ['d1', 'd2', 'x']);
});
