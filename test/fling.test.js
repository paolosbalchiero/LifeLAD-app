import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fling, speedOf } from '../ui/fling.js';

test('it always speeds up from the speed of the finger, never slower than before', () => {
  for (const v of [0, 1, 2, 4]) {
    const f = fling(700, v);
    assert.ok(f.start <= 1, 'never slows down');
    assert.ok(f.ms <= 200, `${f.ms} ms`);
  }
  assert.ok(fling(700, 3).ms < fling(700, 0).ms, 'a faster finger leaves sooner');
  assert.ok(fling(300, 1).ms < fling(800, 1).ms, 'less way to go, less time');
});

test('speed comes from the last moments only', () => {
  const pts = [{ y: 0, t: 0 }, { y: 100, t: 100 }, { y: 200, t: 150 }, { y: 300, t: 200 }];
  assert.equal(speedOf(pts, 200), 2);
  assert.equal(speedOf(pts, 500), 0, 'stopped before letting go');
  assert.equal(speedOf([{ y: 300, t: 0 }, { y: 200, t: 50 }], 50), 0, 'moving up');
});
