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

test('xp tile: one slice per colour family, biggest first, closing at the average', async () => {
  const { xpSlices } = await import('../core/tiles.js');
  const missions = { a: { contact: 'lavoro' }, b: { contact: 'studio' } };
  const entries = [{ xp: 30, missionId: 'a', contact: 'persone' }, { xp: 20, contact: 'soldi' }, { xp: 25, contact: 'persone' }, { xp: 10, missionId: 'b' }, { xp: 0, contact: 'casa' }, { xp: -5, contact: 'casa' }];
  const s = xpSlices(entries, missions, 170);
  assert.deepEqual(s.map(x => [x.fam, x.xp]), [['doveri', 50], ['persone', 25], ['musica', 10]]);
  assert.deepEqual(s.map(x => +x.from.toFixed(3)), [0, +(50 / 170).toFixed(3), +(75 / 170).toFixed(3)]);
  assert.equal(+(s.at(-1).from + s.at(-1).len).toFixed(3), +(85 / 170).toFixed(3));
  // Oltre la media l'esagono è chiuso e si divide tutto.
  const over = xpSlices(entries, missions, 40);
  assert.equal(+(over.at(-1).from + over.at(-1).len).toFixed(6), 1);
  assert.deepEqual(xpSlices([], missions, 100), []);
});

test('pile: solo posti impilabili e tessere dei LAD, ognuna in un posto solo', async () => {
  const { tileStacks, stackAdd, stackOff, freeTiles, saveTiles } = await import('../core/tiles.js');
  assert.deepEqual(tileStacks({ tr: ['cook', 'cook', 'xp'], sy: ['cook'], zz: ['cook'] }), { tr: ['cook'] });
  assert.deepEqual(tileStacks({ sy: ['cook'], du: ['cook'] }), {});
  assert.deepEqual(tileStacks(null), {});
  let s = stackAdd({}, 'tr', 'cook');
  assert.deepEqual(s, { tr: ['cook'] });
  assert.deepEqual(freeTiles(s), []);
  s = stackAdd(s, 'en', 'cook');
  assert.deepEqual(s, { en: ['cook'] }, 'spostata, non copiata');
  assert.deepEqual(stackAdd(s, 'sy', 'cook'), s, 'la storyline non si impila');
  assert.deepEqual(stackOff(s, 'cook'), {});
  assert.deepEqual(freeTiles({}), ['cook']);
  assert.deepEqual(saveTiles(['xp'], s).writes[0].data, { order: ['xp'], stacks: { en: ['cook'] } });
});
test('pasti del giorno: colazione, pranzo, cena dal nome o dall\'ora; calorie solo se ci sono', async () => {
  const { dayMeals, mealSlot } = await import('../core/cook.js');
  assert.deepEqual(['colazione', '8:10', '13:05', 'pranzo', '20:30', 'notte', '02:00', '16:30'].map(mealSlot), ['colazione', 'colazione', 'pranzo', 'pranzo', 'cena', null, null, null]);
  const m = dayMeals({ meals: [{ t: 'pranzo', what: 'Pasta al pesto', kcal: 620 }, { t: '20:30', what: 'Pizza' }, { t: 'notte', what: 'Biscotto', kcal: 80.4 }] });
  assert.deepEqual(m.slots, [false, true, true]);
  assert.equal(m.kcal, 700);
  assert.deepEqual(dayMeals({}).slots, [false, false, false]);
  assert.equal(dayMeals({ meals: [{ t: 'cena', what: 'Zuppa' }] }).kcal, null);
});

test('CookLAD: la settimana dei pasti e la dispensa per posto', async () => {
  const { cookWeek, pantryByPlace } = await import('../core/cook.js');
  const w = cookWeek({ '2027-01-16': { meals: [{ t: 'cena', what: 'Zuppa', kcal: 400 }] }, '2027-01-17': {} }, '2027-01-17');
  assert.equal(w.length, 7);
  assert.deepEqual([w[0].day, w[6].day], ['2027-01-11', '2027-01-17']);
  assert.deepEqual([w[5].slots, w[5].kcal], [[false, false, true], 400]);
  const g = pantryByPlace({ a: { name: 'Uova', qty: 6, where: 'frigo' }, b: { name: 'Pasta', qty: 500, where: 'dispensa' }, c: { name: 'Burro', qty: 0, where: 'frigo' }, d: { name: 'Spezie', qty: 1, where: 'mensola' } });
  assert.deepEqual(g.map(x => [x.where, x.items.map(i => i.name)]), [['frigo', ['Uova']], ['dispensa', ['Pasta']], ['altro', ['Spezie']]]);
});
