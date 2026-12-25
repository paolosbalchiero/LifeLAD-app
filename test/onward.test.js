// "A motore acceso" e giorni scorsi dalla barra di Oggi (Pol, 25/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startTimer, stopTimer, toggleStep, threadNext, closeMission, dayView, dayBounds, dayLineOf } from '../core/index.js';

const at = (hm, d = '2026-12-21') => Date.parse(`${d}T${hm}:00+01:00`);
const M = (id, x = {}) => ({ id, title: id, contact: 'studio', type: 'secondaria', mins: 20, energy: 2, status: 'open', ...x });
const close = (list, id, t, extra = {}) => {
  const st = { missions: Object.fromEntries(list.map(m => [m.id, m])), log: {}, game: {}, places: {}, ...extra };
  for (const w of closeMission(st, id, t).writes) (st[w.coll] ??= {})[w.id] = { id: w.id, ...w.data };
  return st;
};
const next = (list, hm, o = {}, extra) => threadNext(close(list, 'a', at(hm), extra), 'a', at(hm) + 500, o);

test('one proposal on the same thread; nothing when no thread is left', () => {
  assert.equal(next([M('a'), M('b', { contact: 'soldi' })], '10:30'), null);
  assert.equal(next([M('a', { story: 'Castello' }), M('b', { contact: 'soldi', type: 'storia' }), M('c', { story: 'Castello' })], '10:30').id, 'c');
  assert.equal(next([M('a', { people: 'Mario' }), M('b'), M('c', { contact: 'soldi', people: 'Mario' })], '10:30').id, 'c', 'la persona vince sulla famiglia');
});
test('the computer alone is the weakest thread, even when the other one is urgent', () => {
  const pc = { ctx: ['pc'] }, urgent = M('b', { ...pc, contact: 'lavoro', due: '2026-12-22' });
  assert.equal(next([M('a', pc), urgent, M('c')], '10:30').id, 'c');
  assert.equal(next([M('a', pc), urgent], '10:30').id, 'b');
});
test('what the closed one unlocked comes first; ignored ones do not come back', () => {
  const list = [M('a', { people: 'Mario' }), M('b', { people: 'Mario' }), M('c', { contact: 'casa', prereqId: 'a' })];
  assert.equal(next(list, '10:30').id, 'c');
  assert.equal(next(list, '10:30', { skip: ['c'] }).id, 'b');
});
test('the combo bonus is promised to linked ones, long ones too', () => {
  const s = { story: 'Castello' };
  assert.equal(next([M('a', s), M('b', s)], '10:30').combo, 10);
  assert.equal(next([M('a', s), M('b', { ...s, mins: 30 })], '10:30').combo, 10, 'conta quando inizia');
  assert.equal(next([M('a'), M('b')], '10:30').combo, 0, 'stessa famiglia, nessun legame');
});
test('it fits before the next appointment, waits during one, and stays quiet with a timer on', () => {
  const ev = M('ev', { type: 'evento', when: '2026-12-21T11:00', mins: 60, contact: 'persone' });
  assert.equal(next([M('a'), M('b', { mins: 45 }), ev], '10:30'), null);
  assert.equal(next([M('a'), M('b', { mins: 30 }), ev], '10:30').id, 'b');
  assert.equal(next([M('a'), M('b'), ev], '11:20'), null);
  assert.equal(next([M('a'), M('b')], '10:30', {}, { game: { timer: { active: true, missionId: 'b', contact: 'studio', start: at('10:20') } } }), null);
});
test('something to do with a person who is not here is not proposed, even if its first step can be done alone', () => {
  const together = M('b', { people: 'Peach', need: { with: ['Peach'] }, steps: [{ t: 'Chiedere a Peach quando torna', need: { when: 'people' } }, { t: 'Provare insieme' }] });
  assert.equal(next([M('a', { people: 'Peach' }), together], '10:30'), null);
});
test('no work mail is proposed at night', () => {
  assert.equal(next([M('a', { contact: 'lavoro' }), M('b', { contact: 'lavoro', title: 'Mandare il preventivo a Wario', energy: 1 })], '22:30'), null);
});

const state = {
  missions: {
    x: M('x', { status: 'done', doneAt: at('10:00', '2026-12-20') }),
    cena: M('cena', { type: 'evento', when: '2026-12-20T20:00', mins: 90, status: 'done', doneAt: at('21:30', '2026-12-20') }),
    missed: M('missed', { type: 'evento', when: '2026-12-20T15:00', mins: 30 }),
    late: M('late', { type: 'evento', when: '2026-12-21T01:00', mins: 60, status: 'done', doneAt: at('02:00') }),
    due: M('due', { due: '2026-12-22' }), plan: M('plan', { plan: '2026-12-22' }), fair: M('fair', { type: 'evento', when: '2026-12-22T18:00' })
  },
  log: { '2026-12-20': { entries: [{ id: 'e1', t: at('10:00', '2026-12-20'), kind: 'mission', contact: 'studio', xp: 20, missionId: 'x' }, { id: 'e2', t: at('21:30', '2026-12-20'), kind: 'mission', contact: 'studio', xp: 60, missionId: 'cena' }, { id: 'e3', t: at('02:00'), kind: 'mission', contact: 'studio', xp: 40, missionId: 'late' }] } },
  game: { timer: { active: true, missionId: 'due', contact: 'studio', start: at('10:20') } }, days: {}
};
test('a past day shows what was done, once each, with the night after midnight', () => {
  const v = dayView(state, '2026-12-20', at('10:30'));
  assert.equal(v.rel, -1);
  assert.deepEqual(v.events.map(e => [e.id, e.time, e.xp]), [['cena', '20:00', 60], ['late', '01:00', 40]]);
  assert.deepEqual(v.closed.map(x => x.id), ['x']);
  assert.deepEqual(v.late, ['missed']);
  assert.deepEqual([v.xp, v.done, v.line.timer, v.line.dues.length], [120, 3, null, 0]);
  assert.ok(v.line.events.every(e => e.end <= v.line.nowMin));
});
test('a next day shows appointments, plans and deadlines; the range has an end', () => {
  const v = dayView(state, '2026-12-22', at('10:30'));
  assert.deepEqual([v.rel, v.events.map(e => e.id), v.planned.map(x => x.id), v.dues], [1, ['fair'], ['plan'], ['due']]);
  assert.equal(dayLineOf(state, '2026-12-21', at('10:30')).timer.id, 'due', 'il timer sta su oggi');
  assert.deepEqual(dayBounds(state, at('10:30')), { from: '2026-12-20', to: '2027-02-19' });
});

const run = (list, acts) => {
  const st = { missions: Object.fromEntries(list.map(m => [m.id, m])), log: {}, game: {}, places: {} };
  let r;
  for (const [f, id, hm, i] of acts) {
    r = f === stopTimer ? f(st, at(hm)) : f === toggleStep ? f(st, id, i, at(hm)) : f(st, id, at(hm));
    for (const w of r.writes) (st[w.coll] ??= {})[w.id] = { id: w.id, ...w.data };
  }
  return r.summary.combo;
};
const S = { story: 'Castello', mins: 60 };
test('combo: started within 30 minutes of the previous one, however long it takes', () => {
  const l = () => [M('a', S), M('b', S), M('c', S)];
  assert.equal(run(l(), [[closeMission, 'a', '10:00'], [startTimer, 'b', '10:29'], [closeMission, 'b', '12:00']]), 2);
  assert.equal(run(l(), [[closeMission, 'a', '10:00'], [startTimer, 'b', '10:31'], [closeMission, 'b', '11:10']]), 0, 'iniziata tardi');
  assert.equal(run(l(), [[closeMission, 'a', '10:00'], [closeMission, 'b', '10:25']]), 2, 'senza timer vale la chiusura');
  assert.equal(run(l(), [[closeMission, 'a', '10:00'], [closeMission, 'b', '10:40']]), 0);
  assert.equal(run(l(), [[startTimer, 'b', '09:00'], [closeMission, 'a', '10:00'], [closeMission, 'b', '11:00']]), 0, 'cominciata prima della chiusura');
});
test('combo: paused and resumed, started with a step, and a series of long ones', () => {
  assert.equal(run([M('a', S), M('b', S)], [[closeMission, 'a', '10:00'], [startTimer, 'b', '10:10'], [stopTimer, null, '10:40'], [closeMission, 'b', '13:00']]), 2);
  assert.equal(run([M('a', S), M('b', { ...S, steps: [{ t: 'Aprire il castello' }] })], [[closeMission, 'a', '10:00'], [toggleStep, 'b', '10:05', 0], [closeMission, 'b', '11:00']]), 2);
  // La terza è legata solo alla prima: la serie la tiene anche con chiusure lontane più di mezz'ora.
  assert.equal(run([M('a', { ...S, people: 'Peach' }), M('b', S), M('c', { mins: 60, people: 'Peach' })],
    [[closeMission, 'a', '10:00'], [startTimer, 'b', '10:05'], [closeMission, 'b', '11:05'], [startTimer, 'c', '11:10'], [closeMission, 'c', '12:10']]), 3);
});
