import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streetNet, matchTrack, heatLines, heatLevel, streetHeat, milanWalks, milanRides } from '../core/index.js';

// Città finta, in km: una via orizzontale lunga 1 km, una parallela a 60 m, una traversa alla fine.
const st = (...f) => ({ n: '', f: Float32Array.from(f) });
const CITY = { a: [], b: [st(0, 0, 1, 0), st(0, 0.06, 1, 0.06)], c: [st(1, 0, 1, 0.5)], p: [] };
const net = streetNet(CITY);
const ways = m => [...new Set(m.ids.map(i => net.pcs[i].way))].sort();
const wobble = (n, y) => Float32Array.from(Array.from({ length: n }, (_, i) => [i / (n - 1), y + (i % 2 ? 0.012 : -0.012)]).flat());

test('a wobbly track lights its own street, whole, and not the parallel one', () => {
  const m = matchTrack(net, wobble(30, 0));
  assert.deepEqual(ways(m), [0]);
  assert.equal(m.ids.length, net.pcs.filter(p => p.way === 0).length);
  assert.equal(m.off.length, 0);
});

test('turning a corner leaves no gap', () => {
  const m = matchTrack(net, Float32Array.from([0.2, 0.005, 0.97, 0.006, 1.004, 0.04, 1.005, 0.4]));
  const near = m.ids.map(i => net.pcs[i]);
  assert.ok(near.some(p => p.way === 0 && Math.abs(p.X - 1) < 1e-6));
  assert.ok(near.some(p => p.way === 2 && Math.abs(p.y) < 1e-6));
});

test('where there is no street the track stays as a thin line', () => {
  const m = matchTrack(net, Float32Array.from([0.1, -0.5, 0.6, -0.5]));
  assert.equal(m.ids.length, 0);
  assert.equal(m.off.length, 1);
});

test('more passages, more light; small holes along a street are closed', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 8, 20].map(heatLevel), [0, 1, 2, 3, 3, 4, 5, 5]);
  const all = net.pcs.flatMap((p, i) => (p.way === 0 ? [i] : []));
  const lines = heatLines(net, [{ ids: all.filter(i => i !== all[10]), off: [] }, { ids: all.slice(0, 5), off: [] }]);
  assert.deepEqual(lines.map(l => l.lv), [1, 2]);
});

test('on foot and by bike stay apart, together in "all"', () => {
  const lon = x => 9.19 + x / 78.07, lat = y => 45.4642 - y / 110.57;
  const p = [[lat(0), lon(0)], [lat(0), lon(0.5)], [lat(0), lon(1)]];
  const raw = { '2026-01-02': [{ t: 'Cycling', a: '10:00', p }, { t: 'Walking', a: '12:00', p }, { t: 'Running', a: '13:00', p }, { t: 'Swimming', a: '14:00' }] };
  assert.equal(milanWalks(raw).length, 2);
  assert.equal(milanRides(raw).length, 1);
  const h = streetHeat(CITY, milanWalks(raw), milanRides(raw));
  const top = l => Math.max(...l.map(o => o.lv));
  assert.deepEqual([top(h.b), top(h.w), top(h.all)], [1, 2, 3]);
});
