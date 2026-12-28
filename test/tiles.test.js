import test from 'node:test';
import assert from 'node:assert/strict';
import { TILES, tileOrder, tileSizes, packTiles, dropTile, COLS, ROWS } from '../core/tiles.js';

const area = p => Object.values(p).reduce((a, t) => a + t.w * t.h, 0);
const perms = function* (a, n = a.length) { if (n <= 1) { yield a; return; } for (let i = 0; i < n; i++) { yield* perms(a, n - 1); const j = n % 2 ? 0 : i; [a[n - 1], a[j]] = [a[j], a[n - 1]]; } };

test('la griglia è sempre piena, in qualsiasi ordine, con e senza scadenze', () => {
  for (const due of [true, false]) {
    const sizes = tileSizes(due), n = Object.keys(sizes).length;
    assert.equal(area(packTiles(TILES, sizes)), COLS * ROWS);
    for (const o of perms(Object.keys(sizes))) { const p = packTiles(o, sizes); if (Object.keys(p).length !== n || area(p) !== COLS * ROWS) assert.fail(`${o} ${due}`); }
  }
});
test('due mezze di fila stanno una sopra l\'altra', () => {
  const p = packTiles(TILES, tileSizes(true));
  assert.deepEqual([p.me.c, p.me.r, p.bo.c, p.bo.r], [1, 0, 1, 1]);
  assert.deepEqual([p.sy.c, p.sy.r, p.du.c, p.du.r], [2, 0, 2, 2]);
});
test('ordine salvato: via doppioni e sconosciute, le mancanti in fondo', () => {
  assert.deepEqual(tileOrder(['sy', 'zz', 'sy', 'xp']), ['sy', 'xp', 'me', 'bo', 'en', 'st', 'tr', 'du']);
  assert.deepEqual(tileOrder(null), TILES);
});
test('trascinata, ogni tessera arriva vicino al dito e non se ne perde nessuna', () => {
  for (const due of [true, false]) {
    const sizes = tileSizes(due);
    for (const k of Object.keys(sizes)) for (let b = 0; b < 2; b++) for (let c = 0; c < COLS; c++) {
      const o = dropTile(TILES, sizes, k, c + .5, b * 2 + 1), p = packTiles(o, sizes)[k];
      assert.deepEqual([...o].sort(), [...TILES].sort());
      assert.ok(Math.abs(p.c + p.w / 2 - (c + .5)) <= 1.01, `${k} → ${c},${b}: colonna ${p.c}`);
    }
  }
});
