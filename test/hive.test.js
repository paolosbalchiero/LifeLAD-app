import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hive, linkGroup, shortName, HIVE_WIDE } from '../core/index.js';

const L = (...hows) => hows.map((how, i) => ({ key: `k${i}`, name: `N${i}`, how }));
const pos = (cells, g) => cells.filter(c => c.group === g).map(c => [c.x, c.row]);

test('la posizione dice il legame: genitori sopra, figli sotto, fratelli a sinistra, coppia a destra', () => {
  const c = hive(L('moglie', 'figlia', 'figlio', 'figlio', 'fratello', 'fratello', 'sorella'));
  assert.deepEqual(pos(c, 'partner'), [[1, 0]]);
  assert.deepEqual(pos(c, 'sibling'), [[-1, 0], [-2, 0], [-3, 0]]);
  assert.deepEqual(pos(c, 'child').sort(), [[-0.5, 1], [0, 2], [0.5, 1]]);
  assert.ok(pos(hive(L('padre', 'madre')), 'parent').every(([, r]) => r === -1));
});

test('famiglie grandi: nessuno sparisce, nessuna sovrapposizione, mai più larga dello schermo', () => {
  for (const hows of [Array(9).fill('fratello'), ['padre', 'madre', 'marito', ...Array(6).fill('sorella'), ...Array(7).fill('figlio')], Array(8).fill('coinquilino'), ['amico']]) {
    const c = hive(L(...hows)), xs = c.map(k => k.x);
    assert.equal(c.length, hows.length + 1);
    assert.equal(new Set(c.map(k => `${k.x}|${k.row}`)).size, c.length);
    assert.ok(Math.max(...xs) - Math.min(...xs) <= HIVE_WIDE - 1);
  }
});

test('legami sconosciuti e nomi corti', () => {
  assert.equal(linkGroup('suona con lui'), 'other');
  assert.equal(linkGroup('Sorella'), 'sibling');
  assert.deepEqual(['Zio Teo', 'Zio Ugo (fratello di Lia)', 'Lia Neri', 'Nonna'].map(shortName), ['Teo', 'Ugo', 'Lia', 'Nonna']);
});
