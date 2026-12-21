import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agendaBoard, dayDetail, removeEntry, undoWrites, xpLevel } from '../core/index.js';

const T0 = Date.parse('2026-12-21T10:30:00+01:00');
const state = () => ({
  missions: {
    ev1: { id: 'ev1', title: 'Treno', type: 'evento', when: '2026-12-22T19:34', status: 'open', contact: 'crew' },
    ev0: { id: 'ev0', title: 'Call di stamattina', type: 'evento', when: '2026-12-21T09:00', status: 'open', contact: 'agenzia' },
    evd: { id: 'evd', title: 'Call passata', type: 'evento', when: '2026-12-10T10:00', status: 'done', doneAt: Date.parse('2026-12-10T11:00:00+01:00'), contact: 'agenzia' },
    d1: { id: 'd1', title: 'Lavatrice', due: '2026-12-15', status: 'open', contact: 'safehouse' },
    d2: { id: 'd2', title: 'Hue', due: '2026-12-21', status: 'open', contact: 'safehouse' },
    d3: { id: 'd3', title: 'CV', due: '2026-12-31', status: 'open', contact: 'banca', story: 'Lavoro' },
    c1: { id: 'c1', title: 'Mix', status: 'done', doneAt: Date.parse('2026-12-19T15:00:00+01:00'), contact: 'studio' }
  },
  log: {
    '2026-12-19': { entries: [
      { id: 'e1', t: Date.parse('2026-12-19T14:00:00+01:00'), kind: 'time', contact: 'officina', mins: 90, xp: 30 },
      { id: 'e2', t: Date.parse('2026-12-19T15:00:00+01:00'), kind: 'mission', contact: 'studio', missionId: 'c1', xp: 50, label: 'Mix' }
    ] }
  }
});

test('next event, what falls before it, the next two weeks', () => {
  const b = agendaBoard(state(), T0);
  assert.equal(b.next.id, 'ev1', 'the 9:00 call already passed');
  assert.equal(b.next.inDays, 1);
  assert.deepEqual(b.next.before, ['d1', 'd2']);
  assert.equal(b.next.late, 1);
  assert.deepEqual(b.timeline.map(x => [x.day, x.events, x.dues]), [['2026-12-21', [], ['d2']], ['2026-12-22', ['ev1'], []], ['2026-12-31', [], ['d3']]]);
  assert.deepEqual(b.counts, { upcoming: 1, dues: 3 });
});

test('week and month cells with XP levels and marks', () => {
  const b = agendaBoard(state(), T0);
  assert.equal(b.week.start, '2026-12-21');
  assert.deepEqual(b.week.days[1], { day: '2026-12-22', xp: 0, level: 0, events: ['19:34'], dues: 0 });
  const prev = agendaBoard(state(), T0, { week: -1 });
  assert.equal(prev.week.days[5].xp, 80);
  assert.equal(prev.week.days[5].level, 2);
  assert.equal(b.month.cells.length % 7, 0);
  assert.equal(b.month.cells[0].day, '2026-11-30');
  assert.equal(b.month.cells.at(-1).day, '2027-01-03');
  assert.equal(agendaBoard(state(), T0, { month: 1 }).month.first, '2027-01-01');
  assert.deepEqual([0, 20, 60, 150, 300].map(xpLevel), [0, 1, 2, 3, 4]);
});

test('day detail: XP, minutes per contact with the new names, closed missions', () => {
  const d = dayDetail(state(), '2026-12-19', T0);
  assert.equal(d.past, true);
  assert.equal(d.xp, 80);
  assert.deepEqual(d.mins, { making: 90 });
  assert.deepEqual(d.closed.map(x => x.id), ['c1']);
  assert.equal(d.entries.length, 2);
  const f = dayDetail(state(), '2026-12-22', T0);
  assert.deepEqual([f.past, f.events.map(e => e.time)], [false, ['19:34']]);
});

test('removing a close reopens the mission; undo puts it back', () => {
  const s = state();
  const r = removeEntry(s, '2026-12-19', 'e2');
  const apply = (st, ws) => { const x = structuredClone(st); for (const w of ws) { x[w.coll] ??= {}; if (w.op === 'delete') delete x[w.coll][w.id]; else x[w.coll][w.id] = { ...w.data, id: w.id }; } return x; };
  const s2 = apply(s, r.writes);
  assert.equal(s2.missions.c1.status, 'open');
  assert.deepEqual(s2.log['2026-12-19'].entries.map(e => e.id), ['e1']);
  assert.equal(r.summary.xp, -50);
  const s3 = apply(s2, undoWrites(s2, r.undo));
  assert.equal(s3.missions.c1.status, 'done');
  assert.deepEqual(s3.log['2026-12-19'].entries.map(e => e.id), ['e1', 'e2']);
});
