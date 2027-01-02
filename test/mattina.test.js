// Lo script dell'attività del mattino: cosa accetta e cosa rifiuta (Pol, 25/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planWrites, situation, gcalOf } from '../tools/mattina.mjs';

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

const ok = { checked: { calendar: 1, mail: 8 } };
test('a wrong plan writes nothing', () => {
  assert.match(errs({ ...ok, ids: ['a'] }), /niente coda/);
  assert.match(errs({}), /checked.calendar.*checked.mail/);
  assert.match(errs({ checked: { calendar: null, mail: 3 } }), /perché/);
  assert.match(errs({ ...ok, notes: ['x'.repeat(141)] }), /note/);
  assert.match(errs({ ...ok, mails: [{ t: 'Ciao', u: 'https://bowser.example' }] }), /Gmail/);
  assert.match(errs({ ...ok, mails: [{ t: 'Ciao', missionId: 'zz' }] }), /non esiste/);
  assert.match(errs({ ...ok, events: [{ gcal: 'x', title: 'Kart', when: '2026-12-20T10:00', contact: 'persone' }] }), /passati/);
  assert.match(errs({ ...ok, events: [{ gcal: 'x', title: 'Kart', when: '2026-12-22T18:00', contact: 'persone' }] }), /c'è già ev/);
  assert.deepEqual(planWrites(state(), { ...ok, ids: ['a'] }, NOW).writes, []);
});
test('the report says what was checked, found and changed; the queue is never touched', () => {
  const { errors, writes } = planWrites(state(), { checked: { calendar: 2, mail: null }, notes: ['Posta non raggiungibile'], events: [{ gcal: 'abc123', when: '2026-12-23T19:00' }, { gcal: 'n', title: 'Kart', when: '2026-12-24T17:00', contact: 'persone' }] }, NOW);
  assert.deepEqual(errors, []);
  assert.ok(!writes.some(w => w.id === 'queue'));
  const b = writes.at(-1).data;
  assert.deepEqual([b.day, b.calendar.n, b.mail.n, b.notes.length], ['2026-12-21', 2, null, 1]);
  assert.deepEqual(b.calendar.changes.map(c => [c.k, c.from]), [['moved', '2026-12-22T18:00'], ['new', undefined]]);
});
test('calendar: known events are left alone, moved ones follow, new ones are created once', () => {
  const s = state(), run = e => planWrites(s, { ...ok, events: [e] }, NOW).writes.filter(w => w.coll === 'missions');
  assert.equal(gcalOf(s.missions.ev), 'abc123');
  assert.deepEqual(run({ gcal: 'abc123', when: '2026-12-22T18:00' }), []);
  assert.deepEqual(run({ gcal: 'abc123', when: '2026-12-22T18:00', mins: 60 }), []);
  const [long] = run({ gcal: 'abc123', when: '2026-12-22T18:00', mins: 540 });
  assert.deepEqual([long.data.when, long.data.mins], ['2026-12-22T18:00', 540]);
  const [mv] = run({ gcal: 'abc123', when: '2026-12-23T19:00', mins: 90 });
  assert.deepEqual([mv.id, mv.data.when, mv.data.mins, mv.data.title], ['ev', '2026-12-23T19:00', 90, 'ev']);
  const nw = { gcal: 'new1', title: 'Kart con Peach', when: '2026-12-24T17:00', contact: 'persone', people: 'Peach' };
  const [made] = run(nw);
  assert.deepEqual([made.data.type, made.data.gcal, made.data.status], ['evento', 'new1', 'open']);
  s.missions[made.id] = { id: made.id, ...made.data };
  assert.deepEqual(run(nw), []);
  assert.equal(situation(s, NOW).calendar.length, 2);
});
test('calendar: an invite without a yes is unsure until it is accepted', () => {
  const s = state(), run = e => planWrites(s, { ...ok, events: [e] }, NOW).writes.filter(w => w.coll === 'missions');
  const ev = { gcal: 'abc123', when: '2026-12-22T18:00', mins: 60 };
  const [w] = run({ ...ev, rsvp: 'needsAction' });
  assert.equal(w.data.unsure, true);
  s.missions.ev = { ...w.data, id: 'ev' };
  assert.deepEqual(run({ ...ev, rsvp: 'tentative' }), []);
  assert.deepEqual(run(ev), [], 'without the answer nothing changes');
  assert.equal(run({ ...ev, rsvp: 'accepted' })[0].data.unsure, false);
  assert.equal(run({ gcal: 'n', title: 'Kart', when: '2026-12-24T17:00', contact: 'persone', rsvp: 'needsAction' })[0].data.unsure, true);
  assert.match(errs({ ...ok, events: [{ ...ev, rsvp: 'boh' }] }), /rsvp/);
});
