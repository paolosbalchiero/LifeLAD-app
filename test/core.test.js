import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { level, missionXp, timeXp, addDays, weekStart, progress } from '../core/index.js';

const cases = name => JSON.parse(readFileSync(new URL(`../core/cases/${name}.json`, import.meta.url)));

const pick = (actual, expected) => {
  if (expected === null || typeof expected !== 'object' || Array.isArray(expected)) return actual;
  return Object.fromEntries(Object.keys(expected).map(k => [k, pick(actual?.[k], expected[k])]));
};

test('level', () => {
  for (const c of cases('level')) assert.deepEqual(level(c.xp), c.expect, `xp ${c.xp}`);
});

test('missionXp', () => {
  for (const c of cases('mission-xp')) assert.equal(missionXp(c.mission), c.expect, JSON.stringify(c.mission));
});

test('timeXp', () => {
  for (const c of cases('time-xp')) assert.equal(timeXp(c.minutes), c.expect, `${c.minutes} min`);
});

test('dates', () => {
  const d = cases('dates');
  for (const c of d.addDays) assert.equal(addDays(c.day, c.n), c.expect, `${c.day} ${c.n}`);
  for (const c of d.weekStart) assert.equal(weekStart(c.day), c.expect, c.day);
});

test('progress', () => {
  const p = cases('progress');
  for (const c of p.cases) assert.deepEqual(pick(progress(p.log, c.today, p.spend), c.expect), c.expect, c.today);
});

import { wanted, gameDay, ladState } from '../core/index.js';

test('wanted', () => {
  const c = cases('wanted');
  assert.deepEqual(wanted(c.missions, c.log, c.today), c.expect);
});

test('gameDay ends at 5 in Rome', () => {
  for (const c of cases('game-day')) assert.equal(gameDay(Date.parse(c.iso)), c.expect, c.iso);
});

test('ladState', () => {
  for (const c of cases('lad-state')) assert.equal(ladState(c.in), c.expect, JSON.stringify(c.in));
});

import { planDay, LEGACY_RULES } from '../core/index.js';

test('planDay matches the dashbored planner', () => {
  const c = cases('planner');
  const missions = Object.fromEntries(Object.entries(c.missions).map(([k, v]) => [k, { ...v, id: k }]));
  for (const e of c.expect) {
    const [h, m] = e.time;
    const nowMs = Date.parse(`${c.day}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+01:00`);
    const items = planDay({ missions, day: c.day, nowMin: h * 60 + m, nowMs, wantedIds: e.wantedIds, mainId: c.mainId, weekStoryId: c.weekStoryId, rules: LEGACY_RULES })
      .map(i => ({ id: i.id || i.hint, start: i.start, end: i.end }));
    assert.deepEqual(items, e.items, e.time.join(':'));
  }
});
