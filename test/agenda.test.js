import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agendaBoard, dayDetail, removeEntry, undoWrites, xpLevel, moveMission, bareTitle, linkName } from '../core/index.js';

const T0 = Date.parse('2026-12-21T10:30:00+01:00');
const state = () => ({
  missions: {
    ev1: { id: 'ev1', title: 'Treno', type: 'evento', when: '2026-12-22T19:34', status: 'open', contact: 'crew', story: 'Natale', place: 'Milano Centrale',
      steps: [{ t: 'Checklist', min: 5, done: false }, { t: 'Fatto', done: true }], links: [{ t: 'Mail col biglietto', u: 'https://mail.google.com/mail/x' }] },
    n1: { id: 'n1', title: 'Telecamera', due: '2026-12-20', status: 'open', contact: 'safehouse', story: 'Natale', mins: 40 },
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

test('next event: ready steps, what to close before it (its storyline), links', () => {
  const b = agendaBoard(state(), T0);
  assert.equal(b.next.id, 'ev1', 'the 9:00 call already passed');
  assert.equal(b.next.inDays, 1);
  assert.equal(b.next.where, 'Milano Centrale');
  assert.equal(b.next.walk, null, 'no coordinates, no walking time');
  assert.deepEqual(b.next.ready.map(x => [x.i, x.t]), [[0, 'Checklist']]);
  assert.deepEqual(b.next.before, ['n1']);
  assert.deepEqual(b.next.links, ['https://mail.google.com/mail/x']);
});

test('missed and overdue: wanted first, then most recent; time needed and time free before the next event', () => {
  const b = agendaBoard(state(), T0);
  assert.deepEqual(b.late.ids, ['n1', 'd1', 'ev0'], 'wanted (overdue) first, the most recent first; the missed call is not wanted');
  assert.deepEqual(b.late.need, ['n1']);
  // oggi 10:30→23:30 (330 max) + domani 9:00→18:34 (330 max)
  assert.equal(b.late.free, 660);
  assert.deepEqual(b.counts, { upcoming: 1, late: 3 });
  assert.deepEqual(b.timeline.map(x => [x.day, x.events, x.dues]), [['2026-12-21', [], ['d2']], ['2026-12-22', ['ev1'], []], ['2026-12-31', [], ['d3']]]);
});

test('month cells: XP levels, events, deadlines ahead, late ones behind', () => {
  const b = agendaBoard(state(), T0);
  const c = d => b.month.cells.find(x => x.day === d);
  assert.deepEqual(c('2026-12-22'), { day: '2026-12-22', xp: 0, level: 0, events: ['19:34'], dues: 0, late: 0, out: false });
  assert.deepEqual([c('2026-12-15').dues, c('2026-12-15').late], [0, 1]);
  assert.deepEqual([c('2026-12-21').dues, c('2026-12-21').late, c('2026-12-21').events], [1, 1, []]);
  assert.equal(c('2026-12-19').level, 2);
  assert.equal(b.month.cells.length % 7, 0);
  assert.equal(b.month.cells[0].day, '2026-11-30');
  assert.equal(b.month.cells.at(-1).day, '2027-01-03');
  assert.equal(agendaBoard(state(), T0, { month: 1 }).month.first, '2027-01-01');
  assert.deepEqual([0, 20, 60, 150, 300].map(xpLevel), [0, 1, 2, 3, 4]);
});

test('postpone: a deadline moves; an event keeps its time', () => {
  const s = state();
  assert.equal(moveMission(s, 'd1', { day: '2026-12-23' }).writes[0].data.due, '2026-12-23');
  assert.equal(moveMission(s, 'ev0', { day: '2026-12-28' }).writes[0].data.when, '2026-12-28T09:00');
  assert.equal(moveMission(s, 'd1', { day: 'domani' }), null);
});

test('text rules without AI: bare titles, link names', () => {
  assert.equal(bareTitle('Treno per Fungopoli (Diretto 100, 22/12 19:34)'), 'Treno per Fungopoli (Diretto 100)');
  assert.equal(bareTitle('Setting 2027 con Toad (23/12 16-17)'), 'Setting 2027 con Toad');
  assert.equal(bareTitle('Festa a Fungopoli (31 dicembre, arrivo 21–21:30)'), 'Festa a Fungopoli (31 dicembre, arrivo 21–21:30)');
  assert.deepEqual(['https://mail.google.com/mail/?x', 'https://www.google.com/calendar/event?eid=1', 'https://maps.google.com/?q=1', 'https://www.italotreno.com/it', 'nope'].map(linkName),
    ['Mail', 'Calendario', 'Mappa', 'Italotreno', '']);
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
  assert.deepEqual(dayDetail(state(), '2026-12-15', T0).late, ['d1'], 'an old deadline still open shows as late, not as due');
  assert.deepEqual(dayDetail(state(), '2026-12-15', T0).dues, []);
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

test('moving fixes a two-digit year and rejects bad dates', async () => {
  const { moveMission, normalizeDay } = await import('../core/index.js');
  assert.equal(normalizeDay('0027-01-12'), '2027-01-12');
  assert.equal(normalizeDay('2027-02-30'), null);
  const st = { missions: { k: { id: 'k', title: 'K', due: '2026-12-18' } } };
  assert.equal(moveMission(st, 'k', { day: '0027-01-12' }).writes[0].data.due, '2027-01-12');
  assert.equal(moveMission(st, 'k', { day: 'ciao' }), null);
});

test('Gmail links: the same conversation in the iPhone app, only with an account and a conversation', async () => {
  const { gmailApp } = await import('../core/index.js');
  const app = 'googlegmail://conversation/?conversationID=thread-f:1311768467463790320&account=mario@example.com';
  const web = 'https://mail.google.com/mail/?authuser=mario@example.com#all/';
  assert.equal(gmailApp(`${web}thread-f:1311768467463790320`), app);
  assert.equal(gmailApp(`${web}thread-f:1311768467463790320|msg-f:12`), app);
  assert.equal(gmailApp(`${web}123456789abcdef0`), app, 'the hex id is the same number');
  for (const u of ['https://mail.google.com/mail/u/0/#all/123456789abcdef0', web, 'https://example.com/#all/thread-f:1', 'nope']) assert.equal(gmailApp(u), null);
});
