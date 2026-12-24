import { test } from 'node:test';
import assert from 'node:assert/strict';
import { supersededBy, toSettle, absorbMission, dropMission, keepMission, closeMission, undoWrites, missionView, closeXp } from '../core/index.js';

const T0 = Date.parse('2026-12-21T10:30:00+01:00');
const DAY_MS = 864e5;
const rand = () => 0.5;

const apply = (state, writes) => {
  const s = structuredClone(state);
  for (const w of writes) {
    s[w.coll] ??= {};
    if (w.op === 'delete') delete s[w.coll][w.id];
    else s[w.coll][w.id] = { id: w.id, ...w.data };
  }
  return s;
};

// Il caso di Pol: la session (dopo) chiusa, l'organizzazione (prima) ancora aperta.
const base = () => ({
  missions: {
    org: { id: 'org', title: 'Organizzare la session', contact: 'studio', type: 'secondaria', status: 'open', story: 'EP', createdAt: 1, due: '2026-12-08',
      steps: [{ t: 'Sentire Wario', done: true, doneAt: 5 }, { t: 'Scrivere ad Bowser', done: false }] },
    ses: { id: 'ses', title: 'Session', contact: 'studio', type: 'evento', status: 'open', story: 'EP', createdAt: 2, prereqId: 'org', when: '2026-12-12T10:00', steps: [{ t: 'Suonare', done: false }] },
    old: { id: 'old', title: 'Brief artwork', contact: 'studio', type: 'secondaria', status: 'open', story: 'EP', createdAt: 0, due: '2026-12-10' },
    fut: { id: 'fut', title: 'Pubblicare', contact: 'studio', type: 'storia', status: 'open', story: 'EP', createdAt: 0, due: '2027-03-31' },
    late: { id: 'late', title: 'Creata dopo', contact: 'studio', type: 'secondaria', status: 'open', story: 'EP', createdAt: 9, due: '2026-12-01' },
    rep: { id: 'rep', title: 'Ripetibile', contact: 'studio', status: 'open', story: 'EP', createdAt: 0, due: '2026-12-01', repeat: 'daily' }
  },
  log: {}, game: {}, places: {}
});

test('supersededBy: open prerequisite and older story missions with a past date', () => {
  const s = base();
  const out = supersededBy(s.missions, s.missions.ses, T0);
  assert.deepEqual(out.map(o => [o.id, o.why]), [['org', 'prereq'], ['old', 'story']]);
});

test('supersededBy: nothing when the date is the same day as the closure, or after a "keep"', () => {
  const s = base();
  assert.deepEqual(supersededBy(s.missions, s.missions.ses, Date.parse('2026-12-10T12:00:00+01:00')).map(o => o.id), ['org']);
  s.missions.org.keptAt = T0; s.missions.old.keptAt = T0;
  assert.deepEqual(supersededBy(s.missions, s.missions.ses, T0 - 1000), []);
  assert.equal(supersededBy(s.missions, s.missions.ses, T0 + 1000).length, 2, 'a later closure asks again');
});

test('closeMission with force closes past an open prerequisite; without it, it refuses', () => {
  const s = base();
  assert.equal(closeMission(s, 'ses', T0, { rand }), null);
  const r = closeMission(s, 'ses', T0, { rand, force: true });
  assert.ok(r);
  const s2 = apply(s, r.writes);
  assert.equal(s2.missions.ses.status, 'done');
  assert.deepEqual(toSettle(s2).map(o => o.id), ['org', 'old']);
});

test('absorbMission: steps move into the closed one, XP at its time, undo restores both', () => {
  let s = base();
  s = apply(s, closeMission(s, 'ses', T0, { rand, force: true }).writes);
  const r = absorbMission(s, 'org', 'ses', T0 + 60000, rand);
  const s2 = apply(s, r.writes);
  assert.equal(s2.missions.org.status, 'done');
  assert.equal(s2.missions.org.doneAt, s.missions.ses.doneAt);
  assert.equal(s2.missions.org.doneIn, 'ses');
  assert.ok(s2.missions.org.steps.every(x => x.done));
  assert.deepEqual(s2.missions.ses.steps.map(x => [x.t, x.done, x.from]), [['Suonare', false, undefined], ['Scrivere ad Bowser', true, 'org']]);
  const entry = s2.log['2026-12-21'].entries.find(e => e.missionId === 'org');
  assert.equal(entry.xp, closeXp(s.missions.org));
  assert.equal(r.summary.xp, entry.xp);
  assert.deepEqual(toSettle(s2).map(o => o.id), ['old']);
  const s3 = apply(s2, undoWrites(s2, r.undo));
  assert.equal(s3.missions.org.status, 'open');
  assert.equal(s3.missions.ses.steps.length, 1);
  assert.ok(!s3.log['2026-12-21'].entries.some(e => e.missionId === 'org'));
});

test('dropMission archives without XP and shows as done; keepMission stops the question', () => {
  let s = base();
  s = apply(s, closeMission(s, 'ses', T0, { rand, force: true }).writes);
  const d = dropMission(s, 'old', T0);
  const s2 = apply(s, d.writes);
  assert.equal(s2.missions.old.status, 'done');
  assert.equal(s2.missions.old.dropped, true);
  assert.equal(Object.keys(s2.log).length, 1, 'no new log document');
  assert.equal(s2.log['2026-12-21'].entries.filter(e => e.missionId === 'old').length, 0);
  const k = keepMission(s2, 'org', T0 + 1);
  const s3 = apply(s2, k.writes);
  assert.deepEqual(toSettle(s3), []);
  assert.equal(apply(s3, undoWrites(s3, k.undo)).missions.org.keptAt, undefined);
});

test('story list: closed first by closing time, then open as they will happen', () => {
  const s = base();
  s.missions.fut.status = 'done'; s.missions.fut.doneAt = T0 - DAY_MS;
  s.missions.late.status = 'done'; s.missions.late.doneAt = T0 - 2 * DAY_MS;
  const v = missionView(s, 'ses', T0);
  assert.deepEqual(v.story.list, ['late', 'fut', 'rep', 'org', 'old', 'ses']);
});
