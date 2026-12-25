// Il brief del mattino (Pol, 25/12/2026): catena, impegni, scadenze e mail; quando compare e quando va via.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefView } from '../core/index.js';

const at = (hm, d = '2026-12-21') => Date.parse(`${d}T${hm}:00+01:00`);
const M = (id, x = {}) => ({ id, title: id, contact: 'studio', type: 'secondaria', mins: 20, status: 'open', ...x });
const state = (x = {}, over = {}) => ({
  log: {}, days: {},
  missions: { a: M('a'), b: M('b'), c: M('c'), gone: M('gone', { dropped: true }), due: M('due', { due: '2026-12-22' }), ev: M('ev', { type: 'evento', when: '2026-12-21T18:00' }), old: M('old', { type: 'evento', when: '2026-12-21T07:00', mins: 30 }), ...over },
  game: { brief: { day: '2026-12-21', ids: ['a', 'gone', 'zz', 'b', 'c'], mails: [{ t: 'Conferma', who: 'Wario', missionId: 'a', u: 'https://mail.google.com/x' }, { t: 'Altro', missionId: 'zz', u: 'javascript:alert(1)' }], ...x } }
});
test('chain, appointments still to come, deadlines and mail', () => {
  const b = briefView(state(), at('08:20'));
  assert.deepEqual(b.chain.map(x => x.id), ['a', 'b', 'c']);
  assert.deepEqual([b.events.map(e => e.id), b.dues.map(x => x.id)], [['ev'], ['due']]);
  assert.deepEqual(b.mails.map(x => [x.id, x.u]), [['a', 'https://mail.google.com/x'], [null, null]]);
});
test('only today, until noon, or two hours after it was first seen; gone when shut or all done', () => {
  assert.equal(briefView(state({ day: '2026-12-20' }), at('08:20')), null);
  assert.equal(briefView(state(), at('08:20'), { hidden: '2026-12-21' }), null);
  assert.equal(briefView(state(), at('12:10'), { seenAt: at('08:20') }), null);
  assert.ok(briefView(state(), at('12:10'), { seenAt: at('11:30') }));
  assert.ok(briefView(state(), at('13:00')), 'svegliato tardi: lo vede lo stesso');
  const done = { status: 'done', doneAt: at('08:00') };
  assert.deepEqual(briefView(state({}, { a: M('a', done) }), at('09:00')).chain.map(x => x.done), [true, false, false]);
  assert.equal(briefView(state({}, { a: M('a', done), b: M('b', done), c: M('c', done) }), at('09:00')), null);
  assert.equal(briefView({ missions: {}, log: {}, days: {}, game: {} }, at('09:00')), null);
});
