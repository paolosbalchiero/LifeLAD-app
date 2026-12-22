import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streakInfo, sleepHours, nightOnTime, sleepTarget, howAmI, needsCheckin, saveCheckin, seasonView, diary, trophies, editEntry, undoWrites } from '../core/index.js';

const DAY = '2026-12-22';
const at = (d, hm) => Date.parse(`${d}T${hm}:00+01:00`);
const apply = (state, writes) => { const s = structuredClone(state); for (const w of writes) { s[w.coll] ??= {}; if (w.op === 'delete') delete s[w.coll][w.id]; else s[w.coll][w.id] = { ...w.data, id: w.id }; } return s; };
const log = {
  '2026-12-20': { entries: [{ id: 'a', t: at('2026-12-20', '10:00'), kind: 'mission', contact: 'studio', xp: 30, missionId: 'm1', label: 'Uno' }] },
  '2026-12-21': { entries: [{ id: 'b', t: at('2026-12-21', '15:00'), kind: 'time', contact: 'palco', xp: 10, mins: 40, label: 'Chitarra · 40 min' }] },
  '2026-12-22': { entries: [{ id: 'c', t: at(DAY, '11:00'), kind: 'mission', contact: 'safehouse', xp: 10, missionId: 'm2', label: 'Lavatrice' }] }
};
const missions = {
  m1: { id: 'm1', title: 'Uno', story: 'EP', status: 'done', doneAt: at('2026-12-20', '10:00'), createdAt: 1 },
  m2: { id: 'm2', title: 'Lavatrice', story: 'Bucato', status: 'done', doneAt: at(DAY, '11:00'), createdAt: 2 },
  m3: { id: 'm3', title: 'Due', story: 'EP', status: 'open', createdAt: 3 },
  e3: { id: 'e3', title: 'EP chiuso', story: 'EP', status: 'open', createdAt: 4 },
  l1: { id: 'l1', title: 'Curriculum', story: 'Lavoro', status: 'open', createdAt: 5 },
  m4: { id: 'm4', title: 'Altra', contact: 'crew', status: 'open', createdAt: 6 }
};

test('streak and week', () => {
  const s = streakInfo(log, DAY);
  assert.equal(s.current, 3);
  assert.equal(s.week.find(x => x.day === DAY).active, true);
  assert.equal(s.week.find(x => x.day === '2026-12-27').future, true);
});

test('sleep hours, on time, how am I', () => {
  assert.equal(sleepHours('01:10', '09:00'), 7.8);
  assert.equal(sleepHours('23:30', '07:30'), 8);
  const tg = sleepTarget({ sleep: { bed: '01:00', wake: '8:30–9:30' } });
  assert.equal(nightOnTime({ bed: '00:45', wake: '09:00' }, tg), true);
  assert.equal(nightOnTime({ bed: '02:00', wake: '09:00' }, tg), false);
  assert.equal(nightOnTime({ bed: '00:30', wake: '11:00' }, tg), false);
  const h = howAmI({ [DAY]: { bed: '01:00', wake: '09:00', energy: 2 } }, DAY);
  assert.equal(h.length, 7);
  assert.equal(h[6].sleepH, 8);
});

test('check-in once a day, skip counts, undo restores', () => {
  assert.equal(needsCheckin({}, DAY), true);
  const s = { days: {}, log: {}, missions: {} };
  const r = saveCheckin(s, DAY, { bed: '01:00', wake: '09:15', energy: 2 });
  const s2 = apply(s, r.writes);
  assert.equal(s2.days[DAY].sleepH, 8.3);
  assert.equal(needsCheckin(s2.days, DAY), false);
  assert.equal(apply(s2, undoWrites(s2, r.undo)).days[DAY], undefined);
  const k = apply(s, saveCheckin(s, DAY, { skip: true }).writes);
  assert.equal(needsCheckin(k.days, DAY), false);
});

test('season goals linked to storylines and sleep', () => {
  const seasons = { s1: { id: 's1', name: 'Stagione 1', start: '2026-12-01', end: '2027-01-31', goals: [{ missionId: 'e3', title: 'EP chiuso' }, { title: 'Lavoro trovato', done: false }, { title: 'Orario di sonno stabile', done: false }] } };
  const days = { '2026-12-20': { bed: '00:50', wake: '09:00' }, '2026-12-21': { bed: '03:00', wake: '10:00' } };
  const v = seasonView({ seasons, missions, days, char: { me: { sleep: { bed: '01:00', wake: '8:30–9:30' } } } }, DAY);
  assert.equal(v.left, 40);
  assert.deepEqual([v.goals[0].story, v.goals[0].closed, v.goals[0].total], ['EP', 1, 3]);
  assert.equal(v.goals[0].next, 'm3');
  assert.equal(v.goals[1].story, 'Lavoro');
  assert.deepEqual(v.goals[2].sleep, { onTime: 1, marked: 2 });
});

test('diary: week by contact and days back', () => {
  const d = diary(log, DAY);
  assert.equal(d.days[0].day, DAY);
  assert.equal(d.days[0].closed, 1);
  assert.deepEqual(d.week.map(x => x.c), ['live', 'casa']);
  assert.equal(d.week.find(x => x.c === 'live').mins, 40);
});

test('trophies', () => {
  const tr = trophies({ log, missions }, DAY);
  assert.equal(tr.find(x => x.id === 'first').done, true);
  assert.equal(tr.find(x => x.id === 'streak7').left, '3/7 giorni di fila');
});

test('edit entry: time, minutes, mission swap, move day; undo restores', () => {
  const s = { log: structuredClone(log), missions: structuredClone(missions), game: {} };
  const r1 = editEntry(s, '2026-12-21', 'b', { mins: 25, missionId: 'm4' });
  const s1 = apply(s, r1.writes);
  const e1 = s1.log['2026-12-21'].entries[0];
  assert.deepEqual([e1.mins, e1.xp, e1.missionId, e1.contact, e1.label], [25, 5, 'm4', 'crew', 'Altra · 25 min']);
  const back = apply(s1, undoWrites(s1, r1.undo));
  assert.deepEqual(back.log['2026-12-21'].entries, log['2026-12-21'].entries);
  const r2 = editEntry(s, DAY, 'c', { t: at('2026-12-21', '18:00') });
  const s2 = apply(s, r2.writes);
  assert.equal(s2.log[DAY], undefined);
  assert.equal(s2.log['2026-12-21'].entries.length, 2);
  assert.equal(s2.missions.m2.doneAt, at('2026-12-21', '18:00'));
  const r3 = editEntry(s, DAY, 'c', { missionId: 'm4' });
  const s3 = apply(s, r3.writes);
  assert.equal(s3.missions.m2.status, 'open');
  assert.equal(s3.missions.m4.status, 'done');
  assert.equal(s3.log[DAY].entries[0].label, 'Altra');
  const b3 = apply(s3, undoWrites(s3, r3.undo));
  assert.equal(b3.missions.m2.status, 'done');
  assert.equal(b3.missions.m4.status, 'open');
});
