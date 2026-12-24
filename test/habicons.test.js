import test from 'node:test';
import assert from 'node:assert/strict';
import { HABITS } from '../core/index.js';
import { HABIT_ICONS, habitIcon } from '../ui/habicons.js';

test('ogni Piccola cosa ha la sua icona, tutte diverse', () => {
  assert.deepEqual([...HABIT_ICONS].sort(), HABITS.map(h => h.id).sort());
  const drawn = HABITS.map(h => habitIcon(h.id).replace(/hi\d+/g, ''));
  assert.equal(new Set(drawn).size, HABITS.length);
});

test('una micro-mossa senza icona non rompe la riga', () => assert.equal(habitIcon('t0'), ''));
