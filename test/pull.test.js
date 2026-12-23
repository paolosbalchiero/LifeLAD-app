import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mouthAt, UP_END } from '../ui/pull.js';

const near = (a, b, msg) => assert.ok(Math.abs(a - b) < 0.05, `${msg}: ${a} invece di ${b}`);

test('la bocca parte e torna al suo posto, passando per i due occhi', () => {
  const at = f => mouthAt(f);
  near(at(0).x, 26, 'riposo x'); near(at(0).y, 37, 'riposo y'); assert.equal(at(0).front, true);
  near(at(UP_END).x, 34.33, 'occhio destro x'); near(at(UP_END).y, 24, 'occhio destro y');
  assert.equal(at(0.47).front, false, 'a metà giro è dietro la maschera');
  near(at(0.64).x, 17.67, 'occhio sinistro x');
  near(at(1).x, 26, 'di nuovo a riposo x'); near(at(1).y, 37, 'di nuovo a riposo y'); near(at(1).r, 2.9, 'raggio');
});

test('il giro è continuo: nessun salto tra due fotogrammi', () => {
  let prev = mouthAt(0);
  for (let i = 1; i <= 1000; i++) {
    const m = mouthAt(i / 1000);
    assert.ok(Math.hypot(m.x - prev.x, m.y - prev.y) < 0.5, `salto a ${i / 1000}`);
    prev = m;
  }
});
