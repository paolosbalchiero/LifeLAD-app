// Il foglio della domenica (Pol, 29/12/2026): la settimana in numeri e strati, la domenica dalle 20, finché non è visto.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sundayView, seeSunday, weekSummary, isSundayEvening } from '../core/index.js';

const at = iso => Date.parse(iso);
const E = (id, t, xp, contact, kind = 'mission', x = {}) => ({ id, t: at(t), xp, contact, kind, ...x });
const state = () => ({
  missions: { allen: { id: 'allen', title: 'Allenamento', contact: 'salute', repeat: 'weekly', times: 3, status: 'open' } },
  log: {
    '2027-01-12': { entries: [E('a', '2027-01-12T10:00:00+01:00', 50, 'lavoro'), E('b', '2027-01-12T12:00:00+01:00', 25, 'persone')] },
    '2027-01-15': { entries: [E('c', '2027-01-15T18:00:00+01:00', 10, 'studio', 'time', { mins: 30 })] },
    '2027-01-17': { entries: [E('d', '2027-01-17T11:00:00+01:00', 80, 'persone'), E('e', '2027-01-17T19:00:00+01:00', 40, 'salute', 'mission', { missionId: 'allen' })] },
    '2027-01-06': { entries: [E('p', '2027-01-06T10:00:00+01:00', 100, 'lavoro')] }
  },
  days: { '2027-01-12': { sleepH: 7 }, '2027-01-13': { bed: '23:30', wake: '07:30' }, '2027-01-14': { steps: 8000 }, '2027-01-15': { steps: 4000, workouts: [{ at: '18:00', k: 'gym', min: 50 }] } },
  game: {}
});

test('only on Sunday from 20:00 to 5:00, until seen', () => {
  assert.equal(isSundayEvening(at('2027-01-17T19:59:00+01:00')), false);
  assert.equal(isSundayEvening(at('2027-01-17T20:00:00+01:00')), true);
  assert.equal(isSundayEvening(at('2027-01-18T04:30:00+01:00')), true);
  assert.equal(isSundayEvening(at('2027-01-16T21:00:00+01:00')), false);
  const s = state(), now = at('2027-01-17T21:00:00+01:00');
  assert.ok(sundayView(s, now));
  const [w] = seeSunday(s, now).writes;
  assert.deepEqual([w.coll, w.id, w.data.week], ['game', 'sunday', '2027-01-11']);
  assert.equal(sundayView({ ...s, game: { sunday: w.data } }, now), null);
  // La domenica dopo torna.
  assert.ok(sundayView({ ...s, game: { sunday: w.data } }, at('2027-01-24T21:00:00+01:00')));
});
test('the week: total against the week before, layers per day, best day, active days, body', () => {
  const w = weekSummary(state(), '2027-01-17');
  assert.deepEqual([w.from, w.to, w.xp, w.prev, w.delta], ['2027-01-11', '2027-01-17', 205, 100, 105]);
  assert.deepEqual(w.days.map(d => d.xp), [0, 75, 0, 0, 10, 0, 120]);
  assert.deepEqual(w.days.map(d => d.best), [false, false, false, false, false, false, true]);
  assert.deepEqual(w.days[1].slices.map(x => x.fam), ['doveri', 'persone']);
  assert.deepEqual(w.days.map(d => d.active), [false, true, false, false, true, false, true]);
  assert.equal(w.sleep, 7.5);
  assert.equal(w.steps, 6000);
  assert.deepEqual(w.train, { n: 2, goal: 3 });
});
test('a first week with nothing before: no comparison', () => {
  const s = state(); delete s.log['2027-01-06'];
  assert.equal(weekSummary(s, '2027-01-17').delta, null);
});
