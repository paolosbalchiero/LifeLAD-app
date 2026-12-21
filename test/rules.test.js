import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { closeXp, timerXp, ladLevel, missionContact, contactLevels } from '../core/index.js';

const cases = name => JSON.parse(readFileSync(new URL(`../core/cases/${name}.json`, import.meta.url)));

test('closeXp follows regole §3', () => {
  for (const c of cases('close-xp')) assert.equal(closeXp(c.mission), c.expect, c.note);
});

test('timerXp: 5 XP every full 15 minutes', () => {
  for (const c of cases('timer-xp')) assert.equal(timerXp(c.minutes), c.expect, `${c.minutes} min`);
});

test('ladLevel: 100 more XP per level', () => {
  for (const c of cases('lad-level')) assert.deepEqual(ladLevel(c.xp), c.expect, `xp ${c.xp}`);
});

test('missionContact maps old ids and the Banca storylines', () => {
  for (const c of cases('contacts')) assert.equal(missionContact(c.mission), c.expect, JSON.stringify(c.mission));
});

test('contactLevels maps log entries one to one', () => {
  const lv = contactLevels([{ contact: 'agenzia', xp: 780 }, { contact: 'palco', xp: 65 }, { contact: 'banca', xp: 10 }, { contact: 'boh', xp: 99 }]);
  assert.equal(lv.lavoro.level, 4);
  assert.equal(lv.live.xp, 65);
  assert.equal(lv.soldi.xp, 10);
  assert.equal(Object.values(lv).reduce((s, x) => s + x.xp, 0), 855);
});
