import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agendaColumns, sleepOf, phaseAtY, packLanes, weekTiles, pileItems, COL_START, COL_END } from '../core/index.js';

// Agenda a colonne (grill-me del 26/12/2026): ogni giorno dalle 5 alle 5, le cose alla loro ora, le senza ora a parte.
const NOW = Date.parse('2026-12-21T16:00:00+01:00');
const base = () => ({
  missions: {
    ev: { id: 'ev', title: 'Prove con Mario', contact: 'live', type: 'evento', when: '2026-12-22T18:00', mins: 120, status: 'open', createdAt: 1 },
    late: { id: 'late', title: 'Concerto di Bowser', contact: 'live', type: 'evento', when: '2026-12-23T01:00', mins: 60, status: 'open', createdAt: 1 },
    due: { id: 'due', title: 'Bolletta', contact: 'soldi', type: 'secondaria', mins: 30, status: 'open', due: '2026-12-22', createdAt: 1 },
    pl: { id: 'pl', title: 'Mix del brano', contact: 'studio', type: 'secondaria', mins: 60, status: 'open', plan: '2026-12-22', planAt: 'primo-pomeriggio', createdAt: 1 },
    day: { id: 'day', title: 'Lavatrice', contact: 'casa', type: 'free', mins: 10, status: 'open', plan: '2026-12-22', planAt: '', createdAt: 1 },
    duePl: { id: 'duePl', title: 'Mandare il master', contact: 'studio', type: 'secondaria', mins: 15, status: 'open', due: '2026-12-22', plan: '2026-12-22', planAt: 'serata', createdAt: 1 },
    done: { id: 'done', title: 'Spesa', contact: 'casa', type: 'secondaria', mins: 30, status: 'done', doneAt: Date.parse('2026-12-20T11:00:00+01:00'), createdAt: 1 }
  },
  log: { '2026-12-20': { entries: [
    { id: 'a', t: Date.parse('2026-12-20T11:00:00+01:00'), kind: 'mission', contact: 'casa', xp: 20, missionId: 'done', label: 'Spesa' },
    { id: 'b', t: Date.parse('2026-12-20T22:30:00+01:00'), kind: 'time', contact: 'studio', xp: 10, mins: 30, label: 'Chitarra' }
  ] } },
  days: {
    '2026-12-20': { bed: '01:30', wake: '09:00', sleepH: 7.5 },
    '2026-12-21': { bed: '02:00', wake: '10:00', sleepH: 8 }
  },
  game: {}, places: {}
});
const col = (s, day) => agendaColumns(s, NOW).days.find(d => d.day === day);

test('sleep: the night ending in the morning on top, a bed before 5 at the bottom of the day before', () => {
  const s = base();
  assert.deepEqual(sleepOf(s.days, '2026-12-20'), [{ k: 'sleep', s: COL_START, e: 540 }, { k: 'sleep', s: 1560, e: COL_END }]);
  assert.deepEqual(sleepOf({ '2026-12-26': { bed: '09:36', wake: '15:11' } }, '2026-12-26'), [{ k: 'sleep', s: 576, e: 911 }], 'asleep after 5: from when he went to bed');
});

test('past day: done things and the timer are dots at their time, XP', () => {
  const d = col(base(), '2026-12-20');
  assert.equal(d.rel, -1);
  assert.equal(d.xp, 30);
  assert.deepEqual(d.dots.map(x => `${x.k}@${x.at}`), ['done@660', 'time@1320']);
  assert.ok(!d.blocks.some(b => b.k === 'done' || b.k === 'time'), 'no blocks for done things');
  assert.deepEqual(d.rows.map(r => r.k), ['wake', 'done', 'time', 'bed']);
});

test('future day: events and timed plans in the column, the rest only in the list on top', () => {
  const d = col(base(), '2026-12-22');
  const ev = d.blocks.find(b => b.id === 'ev');
  assert.deepEqual([ev.s, ev.e, ev.out], [1080, 1200, true]);
  assert.ok(d.blocks.some(b => b.id === 'late' && b.s === 1500), 'an event at 1 am is still that day, at the bottom');
  assert.deepEqual(d.dots.filter(x => x.k === 'plan').map(x => x.at), [870, 1380], 'plans are empty dots at the start of their phase, a deadline with a moment too');
  assert.deepEqual(d.dues, { n: 2, late: false }, 'circles under the day: both deadlines of the day');
  assert.deepEqual(d.loose.map(x => `${x.k}:${x.id}`).sort(), ['due:due', 'plan:day']);
  assert.ok(!d.blocks.some(b => b.id === 'due' || b.id === 'day'), 'nothing without a time in the column');
  assert.deepEqual(d.rows.map(r => r.id), ['pl', 'ev', 'duePl', 'late']);
});

test('second grill-me: only the longest of touching events, past the 5 into the next day, missed ones stay dimmed', () => {
  const s = base();
  s.missions.short = { id: 'short', title: 'Saluto a Wario', contact: 'persone', type: 'evento', when: '2026-12-22T18:30', mins: 10, status: 'open', createdAt: 1 };
  s.missions.night = { id: 'night', title: 'Festa di Peach', contact: 'persone', type: 'evento', when: '2026-12-22T23:00', mins: 480, status: 'open', createdAt: 1 };
  s.missions.miss = { id: 'miss', title: 'Dentista', contact: 'salute', type: 'evento', when: '2026-12-20T10:00', mins: 60, status: 'open', createdAt: 1 };
  const c = agendaColumns(s, NOW);
  const d22 = c.days.find(d => d.day === '2026-12-22'), d23 = c.days.find(d => d.day === '2026-12-23');
  assert.ok(!d22.blocks.some(b => b.id === 'short'), 'the short one is only in the list');
  assert.ok(d22.rows.some(r => r.id === 'short'));
  assert.ok(d23.blocks.some(b => b.id === 'night' && b.s === COL_START && b.e === 420), 'continues on top of the next day until 7');
  assert.ok(!d23.rows.some(r => r.id === 'night'), 'in the list only on the day it starts');
  const d20 = c.days.find(d => d.day === '2026-12-20');
  assert.ok(d20.blocks.some(b => b.id === 'miss' && b.miss) && d20.rows.some(r => r.id === 'miss' && r.miss));
});

test('future nights: the usual night of the last two weeks, dimmed', () => {
  const s = base();
  for (let i = 8; i <= 21; i++) s.days[`2026-12-${String(i).padStart(2, '0')}`] = { bed: '02:00', wake: '10:00' };
  const d = agendaColumns(s, NOW).days.find(x => x.day === '2026-12-24');
  assert.deepEqual(d.blocks.filter(b => b.k === 'sleep').map(b => [b.s, b.e, b.pred]), [[COL_START, 600, true], [1560, COL_END, true]]);
});

test('dropping on a column: the phase at that height', () => {
  assert.equal(phaseAtY(0).id, 'mattina');
  assert.equal(phaseAtY((900 - COL_START) / (COL_END - COL_START)).id, 'primo-pomeriggio');
  assert.equal(phaseAtY(1.2).id, 'notte');
});

// Calendario a ore (grill-me del 27/12): impegni a sinistra affiancati, cose fatte a destra lunghe quanto la stima.
test('lanes: overlapping blocks side by side only where they touch', () => {
  const out = packLanes([{ id: 'a', s: 600, e: 660 }, { id: 'b', s: 600, e: 630 }, { id: 'c', s: 700, e: 760 }]);
  const by = Object.fromEntries(out.map(x => [x.id, [x.li, x.ln]]));
  assert.deepEqual(by, { a: [0, 2], b: [1, 2], c: [0, 1] });
});

test('hour calendar: every event on the left, done things on the right ending at the closing time', () => {
  const s = base();
  s.missions.short = { id: 'short', title: 'Saluto a Wario', contact: 'persone', type: 'evento', when: '2026-12-22T18:30', mins: 10, status: 'open', createdAt: 1 };
  const d22 = agendaColumns(s, NOW).days.find(d => d.day === '2026-12-22');
  assert.deepEqual(d22.lanes.L.map(x => x.id).sort(), ['ev', 'late', 'short'], 'touching events are all there, not only the longest');
  assert.deepEqual(d22.lanes.L.filter(x => x.id !== 'late').map(x => x.ln), [2, 2]);
  assert.deepEqual(d22.lanes.R.map(x => `${x.k}:${x.id}:${x.s}-${x.e}`), ['plan:pl:870-990', 'plan:duePl:1380-1500'], 'plans fill their phase');
  const d20 = agendaColumns(s, NOW).days.find(d => d.day === '2026-12-20');
  assert.deepEqual(d20.lanes.R.map(x => `${x.k}:${x.s}-${x.e}:${x.entry}`), ['pin:630-660:a', 'time:1320-1350:b'], 'a closure without a duration is a pin at 11; the timer uses its real minutes');
});

// Settimana e pile (28/12): le due viste legano la stessa cosa con la stessa chiave.
test('week and piles: same key for the same thing, untimed first, then by time', () => {
  const c = agendaColumns(base(), NOW);
  for (const d of c.days) {
    const week = weekTiles(d).filter(x => !x.spill).map(x => x.key).sort(), { items, now } = pileItems(d), pile = items.filter(x => !x.loose);
    assert.deepEqual(pile.map(x => x.key).sort(), week);
    assert.equal(new Set(items.map(x => x.key)).size, items.length, 'no two tiles with one key');
    assert.deepEqual(pile.map(x => x.at), pile.map(x => x.at).sort((a, b) => a - b));
    assert.equal(items.findLastIndex(x => x.loose) < items.length - pile.length || !pile.length, true);
    if (d.now == null) assert.equal(now, null, 'the red line is only today');
  }
});
test('week: what falls inside an appointment is inset, a missed one is never live', () => {
  const s = base();
  s.missions.long = { id: 'long', title: 'Gita con Mario', contact: 'persone', type: 'evento', when: '2026-12-20T10:00', mins: 180, status: 'open', createdAt: 1 };
  const d = agendaColumns(s, NOW).days.find(x => x.day === '2026-12-20'), t = weekTiles(d);
  assert.equal(t.find(x => x.key === 'x|a').inn, true, 'the pin at 11 is inside');
  assert.equal(t.find(x => x.key === 'x|b').inn, false);
  const p = pileItems(d).items.find(x => x.key === 'e|long');
  assert.ok(p.miss && !p.live);
});

test('an appointment with its timer running is one tile, from the timer start, never missed (30/12)', () => {
  const at = h => Date.parse(`2026-12-22T${h}:00+01:00`), s = base();
  s.game = { timer: { active: true, missionId: 'ev', contact: 'live', start: at('17:59') + 40000 } };
  for (const [h, end] of [['19:00', 1200], ['21:30', 1291]]) {
    const d = agendaColumns(s, at(h)).days.find(x => x.day === '2026-12-22'), mine = pileItems(d).items.filter(x => x.id === 'ev');
    assert.equal(mine.length, 1);
    assert.deepEqual([mine[0].at, mine[0].end, mine[0].live, mine[0].miss], [1079, end, true, false]);
    assert.equal(weekTiles(d).filter(x => x.id === 'ev').length, 1);
  }
  s.game = { timer: { active: false } };
  assert.equal(agendaColumns(s, at('21:30')).days.find(x => x.day === '2026-12-22').lanes.L[0].miss, true, 'without the timer it is missed');
  s.game = { timer: { active: true, missionId: 'ev', contact: 'live', start: at('15:00') } };
  const early = agendaColumns(s, at('15:30')).days.find(x => x.day === '2026-12-22');
  assert.equal(pileItems(early).items.filter(x => x.id === 'ev').length, 2, 'prepared well before: still two moments');
});
