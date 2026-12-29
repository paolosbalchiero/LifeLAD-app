// La scelta della sera (Pol, 24/12/2026): quando compare, cosa propone, e la principale davanti il giorno dopo. Dati inventati.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { eveningView, chooseMain, applyW, undoWrites, buildToday, widgetData } from '../core/index.js';
import { situation } from '../tools/mattina.mjs';

const at = (hm, d = '2027-01-12') => Date.parse(`${d}T${hm}:00+01:00`), T = '2027-01-13';
const M = (id, x = {}) => ({ id, title: id, contact: 'studio', type: 'secondaria', mins: 30, energy: 2, status: 'open', steps: [], ...x });
const st = (list, game = {}) => ({ log: {}, days: {}, places: {}, weeks: {}, seasons: {}, game, missions: Object.fromEntries(list.map(m => [m.id, m])) });
const base = () => st([M('a', { story: 'Castello', type: 'storia' }), M('b', { story: 'Castello', type: 'storia' }), M('c', { due: T }), M('late', { due: '2027-01-12' }), M('d', { type: 'free' }),
  M('gone', { dropped: true, status: 'done' }), M('peach', { need: { with: ['Peach'] } }), M('rep', { repeat: 'daily' }), M('ev', { type: 'evento', when: `${T}T15:00` }), M('night', { type: 'evento', when: '2027-01-14T01:00' })]);
const ids = v => v.list.map(x => x.id);

test('from 22 to 5, one per storyline, most urgent first, with the appointments of tomorrow', () => {
  const s = base();
  assert.equal(eveningView(s, at('21:59')), null);
  assert.equal(eveningView(s, at('05:00', T)), null);
  const v = eveningView(s, at('22:00'));
  assert.deepEqual([v.day, ids(v)], [T, ['c', 'late', 'a']]);
  assert.deepEqual(v.events, [{ id: 'ev', start: 900 }, { id: 'night', start: 1500 }]);
  assert.equal(eveningView(s, at('02:30', T)).day, T, 'dopo mezzanotte domani è sempre lo stesso');
  assert.equal(eveningView(s, at('22:30'), '2027-01-12'), null);
  assert.equal(eveningView(st([]), at('23:00')), null);
});
test('tap chooses, tap again clears, Undo restores', () => {
  const s = base(), t = at('23:00'), r = chooseMain(s, 'a', t), s1 = applyW(s, r.writes);
  assert.equal(eveningView(s1, t).chosen, 'a');
  assert.equal(eveningView(applyW(s1, chooseMain(s1, 'a', t).writes), t).chosen, null);
  assert.equal(applyW(s1, undoWrites(s1, r.undo)).game.plan, undefined);
  const s2 = applyW(s, chooseMain(s, 'd', t).writes);
  assert.deepEqual(ids(eveningView(s2, t)), ['d', 'c', 'late'], 'la scelta resta in vista');
});
test('the day after it comes before the queue, but after what is due', () => {
  const s = st([M('a'), M('q')], { plan: { day: T, missionId: 'a' }, queue: { day: T, ids: ['q'] } }), now = t => buildToday({ ...s, nowMs: t }).now;
  assert.deepEqual([now(at('11:00', T)).id, now(at('11:00', T)).source], ['a', 'main']);
  assert.equal(widgetData(s, at('11:00', T)).now.id, 'a');
  assert.equal(situation(s, at('08:15', T)).main, 'a');
  assert.equal(now(at('11:00', '2027-01-14')).id === 'a' && now(at('11:00', '2027-01-14')).source === 'main', false);
  s.missions.x = M('x', { due: T });
  assert.notEqual(now(at('11:00', T)).source, 'main');
  s.missions.a = { ...s.missions.a, status: 'done' }; delete s.missions.x;
  assert.equal(now(at('11:00', T)).id, 'q');
});
