import { test } from 'node:test';
import assert from 'node:assert/strict';
import { habitList, logHabit, HABIT_CAP, waitInfo, waitingList, resumeWait, discardTimer, suggest, undoWrites } from '../core/index.js';

const NOW = Date.parse('2026-12-22T09:30:00+01:00');
const apply = (state, writes) => { const s = structuredClone(state); for (const w of writes) { s[w.coll] ??= {}; if (w.op === 'delete') delete s[w.coll][w.id]; else s[w.coll][w.id] = { ...w.data, id: w.id }; } return s; };
let k = 0; const rand = () => ((k = (k * 9301 + 49297) % 233280) / 233280);

test('habits: morning first, once a day, cap 40', () => {
  const h = habitList({}, NOW);
  assert.equal(h.moment, 'm');
  assert.ok(['h-letto', 'h-col', 'h-luce'].includes(h.list[0].id));
  let s = { log: {}, missions: {} };
  const r = logHabit(s, 'h-cuc', NOW, rand);
  assert.equal(r.summary.xp, 6);
  s = apply(s, r.writes);
  assert.equal(logHabit(s, 'h-cuc', NOW, rand), null);
  assert.equal(habitList(s.log, NOW).list.find(x => x.id === 'h-cuc').done, true);
  for (const id of ['h-msg', 'h-mus', 'h-alb', 'h-read', 'h-pranzo', 'h-tel']) s = apply(s, logHabit(s, id, NOW, rand).writes);
  assert.equal(habitList(s.log, NOW).xp, HABIT_CAP);
  const over = logHabit(s, 'h-acq', NOW, rand);
  assert.equal(over.summary.xp, 0);
  assert.equal(over.summary.full, true);
  const m = logHabit({ log: {} }, 't3', NOW, rand);
  assert.equal(m.summary.xp, 2);
});

const lav = { id: 'lav', title: 'Lavatrice', contact: 'safehouse', status: 'open', steps: [{ t: 'Caricare', done: true, doneAt: NOW - 30 * 60000 }, { t: 'Aspettare che finisca (90 min)', done: false }, { t: 'Stendere', done: false }] };

test('waits: end from the step text, ready, resume ticks and starts the timer', () => {
  const w = waitInfo(lav);
  assert.equal(w.i, 1);
  assert.equal(w.end, NOW + 60 * 60000);
  const list = waitingList({ lav }, '2026-12-22', NOW);
  assert.equal(list[0].ready, false);
  assert.equal(waitingList({ lav }, '2026-12-22', NOW + 61 * 60000)[0].ready, true);
  const s = { missions: { lav }, log: {}, game: {} };
  const r = resumeWait(s, 'lav', NOW + 61 * 60000, rand);
  const s2 = apply(s, r.writes);
  assert.equal(s2.missions.lav.steps[1].done, true);
  assert.equal(s2.game.timer.missionId, 'lav');
  const s3 = apply(s2, undoWrites(s2, r.undo));
  assert.equal(s3.missions.lav.steps[1].done, false);
  assert.equal(s3.game.timer.active, false);
});

test('discard stops the timer without logging; undo restores', () => {
  const s = { missions: {}, log: {}, game: { timer: { id: 'timer', active: true, contact: 'studio', missionId: 'x', start: NOW - 20 * 60000 } } };
  const r = discardTimer(s);
  const s2 = apply(s, r.writes);
  assert.equal(s2.game.timer.active, false);
  assert.deepEqual(s2.log, {});
  assert.equal(apply(s2, undoWrites(s2, r.undo)).game.timer.active, true);
});

test('suggest: meals only at their time', async () => {
  const { fitsNow } = await import('../core/index.js');
  assert.equal(fitsNow({ title: 'Capire cosa fare per pranzo' }, NOW), false);
  assert.equal(fitsNow({ title: 'Capire cosa fare per pranzo' }, Date.parse('2026-12-22T12:30:00+01:00')), true);
  assert.equal(fitsNow({ title: 'Kit della sera' }, Date.parse('2026-12-23T00:30:00+01:00')), true);
  assert.equal(fitsNow({ title: 'Rifare il letto' }, NOW), true);
});

test('suggest: energy limits, wanted first, different contacts, reroll excludes', () => {
  const ms = {
    a: { id: 'a', title: 'A', contact: 'studio', energy: 1, mins: 10, type: 'free' },
    b: { id: 'b', title: 'B', contact: 'studio', energy: 1, mins: 15, type: 'free' },
    c: { id: 'c', title: 'C', contact: 'crew', energy: 1, mins: 15, type: 'free', due: '2026-12-20' },
    d: { id: 'd', title: 'D', contact: 'banca', energy: 2, mins: 40, type: 'secondaria' },
    e: { id: 'e', title: 'E', contact: 'officina', energy: 3, mins: 90, type: 'storia' },
    f: { id: 'f', title: 'F', contact: 'safehouse', energy: 1, mins: 10, type: 'evento', when: '2026-12-22T20:00' },
    s: { id: 's', title: 'S', contact: 'crew', energy: 1, mins: 15, sos: true }
  };
  const low = suggest({ missions: ms, log: {} }, { energy: 1, nowMs: NOW, rand });
  assert.equal(low.ids[0], 'c');
  assert.ok(!low.ids.includes('d') && !low.ids.includes('f') && !low.ids.includes('s'));
  assert.deepEqual(low.sos, ['s']);
  assert.equal(low.moves.length, 3);
  const mid = suggest({ missions: ms, log: {} }, { energy: 2, nowMs: NOW, rand });
  assert.ok(mid.ids.includes('d'));
  assert.ok(!mid.ids.includes('e'));
  assert.equal(new Set(mid.ids.map(id => ms[id].contact)).size, mid.ids.length);
  const again = suggest({ missions: ms, log: {} }, { energy: 3, nowMs: NOW, rand, exclude: ['a', 'b', 'c'] });
  assert.ok(again.ids.every(id => !['a', 'b', 'c'].includes(id)));
  assert.ok(again.ids.includes('e'));
});
