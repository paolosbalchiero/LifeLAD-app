import test from 'node:test';
import assert from 'node:assert/strict';
import { isDone, weekRuns, closeMission, reopenMission, storylines, agendaDays, rankNext, removeEntry, nextOnLine, endedOnLine } from '../core/index.js';

const at = (d, h = 18) => Date.parse(`2026-12-${d}T${h}:00:00+01:00`);
const base = { contact: 'salute', type: 'secondaria', mins: 60, status: 'open' };
const apply = (st, r) => {
  const out = structuredClone(st);
  for (const w of r.writes) { out[w.coll] ??= {}; if (w.op === 'delete') delete out[w.coll][w.id]; else out[w.coll][w.id] = { id: w.id, ...structuredClone(w.data) }; }
  return out;
};
const start = () => ({ missions: { a: { id: 'a', title: 'Corsa', repeat: 'weekly', times: 2, ...base } }, log: {}, game: {}, places: {} });

test('due volte a settimana: fatta alla seconda, di nuovo aperta il lunedì dopo', () => {
  let s = apply(start(), closeMission(start(), 'a', at('22')));
  assert.equal(weekRuns(s.missions.a, '2026-12-22'), 1);
  assert.equal(isDone(s.missions.a, '2026-12-22'), false);
  s = apply(s, closeMission(s, 'a', at('24')));
  assert.equal(isDone(s.missions.a, '2026-12-24'), true);
  assert.equal(isDone(s.missions.a, '2026-12-28'), false);
  assert.equal(weekRuns(s.missions.a, '2026-12-28'), 0);
  assert.equal(closeMission(s, 'a', at('25')), null);
  const r = apply(s, reopenMission(s, 'a', at('24', 19)));
  assert.equal(weekRuns(r.missions.a, '2026-12-24'), 1);
  assert.equal(r.missions.a.lastDone, '2026-12-22');
});

test('annullare la voce del registro toglie proprio quella volta', () => {
  let s = apply(start(), closeMission(start(), 'a', at('22')));
  s = apply(s, closeMission(s, 'a', at('24')));
  s = apply(s, removeEntry(s, '2026-12-22', s.log['2026-12-22'].entries[0].id));
  assert.deepEqual(s.missions.a.runs, [at('24')]);
});

test('fatta oggi non si ripropone oggi; chiusa da una versione vecchia conta una volta', () => {
  const s = apply(start(), closeMission(start(), 'a', at('22', 11)));
  const ids = day => rankNext({ missions: s.missions, day, calDay: day, nowMs: at(day.slice(8), 12), nowMin: 720 }).map(x => x.id);
  assert.deepEqual(ids('2026-12-22'), []);
  assert.deepEqual(ids('2026-12-23'), ['a']);
  assert.equal(weekRuns({ repeat: 'weekly', times: 2, lastDone: '2026-12-22' }, '2026-12-23'), 1);
});

test('le missioni tolte non contano nella storyline e non la fanno muovere', () => {
  const m = (id, x) => ({ id, title: id, story: 'S', ...base, ...x });
  const [s] = storylines({ missions: { a: m('a', { status: 'done', doneAt: at('20') }), b: m('b', { status: 'done', dropped: true, doneAt: at('24') }), c: m('c') } }, at('24'));
  assert.deepEqual([s.done, s.total, s.last], [1, 2, at('20')]);
});

test('agenda: un impegno chiuso è una riga sola, con i suoi XP', () => {
  const missions = { e: { id: 'e', title: 'Pranzo', ...base, type: 'evento', when: '2026-12-24T12:00', status: 'done', doneAt: at('24', 14) }, x: { id: 'x', title: 'X', ...base, status: 'done', doneAt: at('24', 15) } };
  const entries = [{ id: '1', t: at('24', 14), kind: 'mission', missionId: 'e', contact: 'salute', xp: 40 }, { id: '2', t: at('24', 15), kind: 'mission', missionId: 'x', contact: 'salute', xp: 20 }];
  const d = agendaDays({ missions, log: { '2026-12-24': { id: '2026-12-24', entries } } }, at('24', 16)).days.find(y => y.isToday);
  assert.equal(d.events[0].xp, 40);
  assert.deepEqual(d.closed.map(c => c.id), ['x']);
  assert.equal(d.entries.length, 2);
});

test('due impegni alla stessa ora: davanti il più lungo', () => {
  const events = [{ id: 'corto', start: 1170, end: 1180 }, { id: 'lungo', start: 1170, end: 1320 }];
  assert.equal(nextOnLine({ events, nowMin: 900 }).id, 'lungo');
});

// Impegno finito e non segnato (Pol, 25/12): all'apertura l'app chiede "l'hai fatto?".
test('impegno finito e non segnato: chiede quello più recente, e non più dopo un No', () => {
  const events = [{ id: 'pranzo', start: 780, end: 840 }, { id: 'caffe', start: 600, end: 630 }, { id: 'chitarra', start: 1110, end: 1170 }];
  const line = { rel: 0, events, nowMin: 880 };
  assert.equal(endedOnLine(line).id, 'pranzo');
  assert.equal(endedOnLine(line, ['pranzo']).id, 'caffe');
  assert.equal(endedOnLine(line, ['pranzo', 'caffe']), null);
  // Un altro giorno non chiede niente, e un impegno non ancora finito nemmeno.
  assert.equal(endedOnLine({ rel: -1, events, nowMin: 1740 }), null);
  assert.equal(endedOnLine({ rel: 0, events: [events[2]], nowMin: 880 }), null);
});
