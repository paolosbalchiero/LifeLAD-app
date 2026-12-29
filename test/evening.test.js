// Il foglio della sera (Pol, 29/12/2026): dalle 21:30 alle 5, cosa hai fatto e cosa c'è domani, finché non è visto. Dati inventati.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eveningView, seeEvening, moveMission, unplanMission, buildToday, applyW } from '../core/index.js';

const at = (hm, d = '2027-01-12') => Date.parse(`${d}T${hm}:00+01:00`), D = '2027-01-12', T = '2027-01-13';
const M = (id, x = {}) => ({ id, title: id, contact: 'studio', type: 'secondaria', mins: 30, energy: 2, status: 'open', steps: [], ...x });
const state = () => ({ days: {}, places: {}, weeks: {}, seasons: {}, game: {},
  log: { [D]: { entries: [{ id: '1', t: at('11:00'), kind: 'time', mins: 90, xp: 30, contact: 'studio', missionId: 'a' }, { id: '2', t: at('11:00'), kind: 'mission', xp: 20, contact: 'studio', missionId: 'a' }, { id: '3', t: at('16:00'), kind: 'mission', xp: 40, contact: 'persone', missionId: 'kart' }] } },
  missions: Object.fromEntries([M('a', { status: 'done', doneAt: at('11:00') }), M('kart', { type: 'evento', when: `${D}T15:00`, status: 'done', doneAt: at('16:00') }), M('ev', { type: 'evento', when: `${T}T15:00` }), M('due', { due: T }), M('p', { plan: T }), M('q', { due: '2027-02-01' })].map(m => [m.id, m])) });

test('from 21:30 to 5: what was done today, appointments, deadlines and missions of tomorrow', () => {
  const s = state(), v = eveningView(s, at('21:30'));
  assert.equal(eveningView(s, at('21:29')), null);
  assert.equal(eveningView(s, at('05:00', T)), null);
  assert.deepEqual([v.done.map(x => [x.id, x.xp]).sort(), v.xp, v.mins], [[['a', 20], ['kart', 40]], 90, 90]);
  assert.deepEqual([v.tomorrow, v.events, v.dues, v.planned], [T, [{ id: 'ev', time: '15:00' }], ['due'], ['p']]);
  assert.equal(eveningView(s, at('02:00', T)).tomorrow, T, 'dopo mezzanotte domani è lo stesso');
  assert.deepEqual(eveningView({ ...state(), log: {}, missions: {} }, at('22:00')).done, []);
});
test('Pol puts a mission in tomorrow and takes it out; the day after it is in Oggi', () => {
  const s = state(), now = at('22:00');
  const s1 = applyW(s, moveMission(s, 'q', { day: T }).writes);
  assert.deepEqual(eveningView(s1, now).planned, ['p', 'q']);
  assert.deepEqual(eveningView(applyW(s1, unplanMission(s1, 'q').writes), now).planned, ['p']);
  const next = buildToday({ ...s1, nowMs: at('10:00', T) });
  assert.ok([next.now.id, ...next.then.map(x => x.id)].includes('q'));
});
test('seen: gone for tonight, back tomorrow', () => {
  const s = state(), s1 = applyW(s, seeEvening(s, at('22:00')).writes);
  assert.equal(eveningView(s1, at('23:00')), null);
  assert.equal(eveningView(s1, at('03:00', T)), null);
  assert.ok(eveningView(s1, at('22:00', T)));
});
