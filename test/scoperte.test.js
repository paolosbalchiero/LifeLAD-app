// Scoperte di Milano (core/scoperte.js). Posti inventati.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nearbyFind, discoverWrites, quarterProgress, haloCenter, discId, project, FOUND_M } from '../core/index.js';

const cat = [
  { id: 'a', title: 'Cortile A', cat: 'scorci', q: 'Q1', addr: 'via A 1', lat: 45.4600, lon: 9.1800 },
  { id: 'b', title: 'Torre B', cat: 'storia', q: 'Q1', addr: 'via B 2', lat: 45.4610, lon: 9.1800 },
  { id: 'c', title: 'Giardino C', cat: 'verde', q: 'Q2', addr: 'via C 3', lat: 45.4700, lon: 9.1900 }
];
const at = (lat, lon, accuracy = 20) => ({ lat, lon, accuracy });

test('si scopre a meno di 60 m, con una posizione abbastanza precisa', () => {
  assert.equal(nearbyFind(cat, {}, at(45.4600, 9.1800))?.id, 'a');
  assert.equal(nearbyFind(cat, {}, at(45.4604, 9.1800))?.id, 'a', 'circa 44 m');
  assert.equal(nearbyFind(cat, {}, at(45.4606, 9.1800, 20))?.id, 'b', 'la più vicina');
  assert.equal(nearbyFind(cat, {}, at(45.4580, 9.1800)), null, 'circa 220 m: no');
  assert.equal(nearbyFind(cat, {}, at(45.4600, 9.1800, 150)), null, 'posizione imprecisa: no');
  assert.equal(nearbyFind(cat, { [discId(cat[0])]: { t: 1 } }, at(45.4600, 9.1800)), null, 'già scoperta');
  assert.equal(FOUND_M, 60);
});

test('la scoperta scrive disc e il registro con +10 XP', () => {
  const now = Date.parse('2026-12-24T16:00:00+01:00');
  const log = { '2026-12-24': { id: '2026-12-24', entries: [{ id: 'x', kind: 'mission', xp: 20 }] } };
  const r = discoverWrites({ log }, cat[0], now, () => 0.5);
  assert.deepEqual(r.writes.map(w => [w.coll, w.id]), [['disc', 'c-a'], ['log', '2026-12-24']]);
  assert.equal(r.writes[0].data.title, 'Cortile A');
  assert.equal(r.writes[1].data.entries.length, 2);
  assert.ok(!('id' in r.writes[1].data));
  assert.deepEqual([r.entry.kind, r.entry.tag, r.entry.xp, r.entry.contact], ['bonus', 'disc', 10, 'salute']);
});

test("l'alone non è sul punto esatto ma vicino", () => {
  const [x, y] = project(cat[0].lon, cat[0].lat), [hx, hy] = haloCenter(cat[0]);
  const d = Math.hypot(hx - x, hy - y);
  assert.ok(d > 0.03 && d <= 0.081, `spostato di ${d} km`);
  assert.deepEqual(haloCenter(cat[0]), haloCenter(cat[0]), 'sempre lo stesso');
});

test('quartieri da completare', () => {
  const q = quarterProgress(cat, { 'c-a': {} });
  assert.deepEqual(q.map(x => [x.n, x.found, x.total]), [['Q1', 1, 2], ['Q2', 0, 1]]);
});
