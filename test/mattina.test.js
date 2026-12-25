// Lo script dell'attività del mattino: cosa accetta e cosa rifiuta (Pol, 25/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planWrites, candidates, situation, gcalOf } from '../tools/mattina.mjs';

const NOW = Date.parse('2026-12-21T08:15:00+01:00');
const M = (id, x = {}) => ({ id, title: id, contact: 'studio', type: 'secondaria', mins: 30, energy: 2, status: 'open', ...x });
const eid = Buffer.from('abc123 mario@example.com').toString('base64url');
const state = () => ({
  log: {}, days: {}, places: {}, weeks: {}, seasons: {}, game: { queue: { day: '2026-12-20', ids: ['a'] } },
  missions: Object.fromEntries([M('a'), M('b'), M('c'), M('d'), M('done', { status: 'done' }), M('locked', { prereqId: 'a' }), M('peach', { need: { with: ['Peach'] } }), M('snow', { need: { cond: 'neve' } }),
    M('mail', { contact: 'lavoro', title: 'Mandare il preventivo a Wario' }), M('shop', { need: { when: '10:00-12:00' } }),
    M('ev', { type: 'evento', when: '2026-12-22T18:00', mins: 60, links: [{ u: `https://www.google.com/calendar/event?eid=${eid}` }] })].map(m => [m.id, m]))
});
const errs = plan => planWrites(state(), plan, NOW).errors.join(' ');

test('only missions that can be done today, at the first useful hour', () => {
  const c = Object.fromEntries(candidates(state(), NOW).map(r => [r.id, r.from]));
  assert.ok('a' in c && 'mail' in c);
  assert.equal(c.shop, '11:00');
  for (const id of ['done', 'locked', 'peach', 'snow', 'ev']) assert.ok(!(id in c), id);
});
test('a wrong plan writes nothing', () => {
  assert.match(errs({ ids: ['a', 'b', 'c', 'd'] }), /più di 3/);
  assert.match(errs({ ids: ['zz'] }), /non esiste/);
  assert.match(errs({ ids: ['done'] }), /già chiusa/);
  assert.match(errs({ ids: ['locked'] }), /bloccata/);
  assert.match(errs({ ids: ['peach'] }), /non si può fare/);
  assert.match(errs({ mails: [{ t: 'Ciao', u: 'https://bowser.example' }] }), /Gmail/);
  assert.match(errs({ events: [{ gcal: 'x', title: 'Kart', when: '2026-12-20T10:00', contact: 'persone' }] }), /passati/);
  assert.match(errs({ events: [{ gcal: 'x', title: 'Kart', when: '2026-12-22T18:00', contact: 'persone' }] }), /c'è già ev/);
  assert.deepEqual(planWrites(state(), { ids: ['a', 'zz'] }, NOW).writes, []);
});
test('queue and brief for today', () => {
  const { errors, writes } = planWrites(state(), { ids: ['b', 'mail'], mails: [{ t: 'Conferma', who: 'Wario', at: '7:42', missionId: 'mail' }] }, NOW);
  assert.deepEqual(errors, []);
  assert.deepEqual(writes.map(w => [w.id, w.data.day, w.data.ids]), [['queue', '2026-12-21', ['b', 'mail']], ['brief', '2026-12-21', ['b', 'mail']]]);
});
test('calendar: known events are left alone, moved ones follow, new ones are created once', () => {
  const s = state(), run = e => planWrites(s, { events: [e] }, NOW).writes.filter(w => w.coll === 'missions');
  assert.equal(gcalOf(s.missions.ev), 'abc123');
  assert.deepEqual(run({ gcal: 'abc123', when: '2026-12-22T18:00' }), []);
  const [mv] = run({ gcal: 'abc123', when: '2026-12-23T19:00', mins: 90 });
  assert.deepEqual([mv.id, mv.data.when, mv.data.mins, mv.data.title], ['ev', '2026-12-23T19:00', 90, 'ev']);
  const nw = { gcal: 'new1', title: 'Kart con Peach', when: '2026-12-24T17:00', contact: 'persone', people: 'Peach' };
  const [made] = run(nw);
  assert.deepEqual([made.data.type, made.data.gcal, made.data.status], ['evento', 'new1', 'open']);
  s.missions[made.id] = { id: made.id, ...made.data };
  assert.deepEqual(run(nw), []);
  assert.equal(situation(s, NOW).calendar.length, 2);
});
