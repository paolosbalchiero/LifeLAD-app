import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { prepTransit, stopName, titleCase, stopAt, lineAt, nearStops, stopsOf, lineTags, pickKind, kindShown, clusterPins, footMin, project, onlyTransit } from '../core/index.js';

test('stop names of the city data become readable', () => {
  assert.deepEqual(stopName('V.le Coni Zugna, 62 prima di C.so Colombo'), { n: 'Viale Coni Zugna', x: 'Corso Colombo' });
  assert.deepEqual(stopName('P.za Napoli'), { n: 'Piazza Napoli', x: '' });
  assert.deepEqual(stopName('P.za 24 Maggio'), { n: 'Piazza 24 Maggio', x: '' });
  assert.deepEqual(stopName('C.SO GENOVA VIA ARIBERTO'), { n: 'Corso Genova', x: 'Via Ariberto' });
  assert.deepEqual(stopName('RIPA DI PORTA TICINESE'), { n: 'Ripa di Porta Ticinese', x: '' });
  assert.deepEqual(stopName('Via Larga, 4 angolo Via Verdi'), { n: 'Via Larga', x: 'Via Verdi' });
  assert.equal(titleCase('P.TA GENOVA F.S.'), 'Porta Genova FS');
  assert.equal(titleCase('S.AMBROGIO'), "Sant'Ambrogio");
  assert.equal(titleCase('S.LEONARDO'), 'S. Leonardo');
});

// Rete finta: una metro orizzontale, un tram che le corre sopra a 200 m, uno verticale. Unità 1e-5 gradi.
const NET = prepTransit({
  date: '2026-01-01', o: [9.19, 45.4642],
  lines: [{ k: 'M', l: '1', n: 'A – B', f: [[0, 0, 5000, 0]] }, { k: 'T', l: '7', n: 'C – D', f: [[0, 180, 5000, 0]] }, { k: 'T', l: '9', n: 'E – F', f: [[2500, -2000, 0, 4000]], q: [3, 1] }],
  stops: [['M', 'Uno', '', 0, 0, [0]], ['T', 'Due', '', 2500, 180, [1, 2]], ['T', 'Tre', '', 2600, 180, [1]], ['T', 'Quattro', '', 2500, 1900, [2]]]
});
const at = (X, Y) => project(9.19 + X / 1e5, 45.4642 + Y / 1e5);

test('tapping finds the stop, then the nearest line, and nothing far away', () => {
  assert.equal(stopAt(NET, at(2505, 182), 0.05).n, 'Due');
  assert.equal(stopAt(NET, at(1200, 90), 0.03), null);
  assert.equal(lineAt(NET, at(1200, 10), 0.05).id, 'M1');
  assert.equal(lineAt(NET, at(1200, 170), 0.05).id, '7');
  assert.equal(lineAt(NET, at(1200, 1000), 0.05), null);
  assert.deepEqual(stopsOf(NET, 2).map(s => s.n), ['Quattro', 'Due']);
});

test('near stops: closest first, skipping the ones that add no line', () => {
  assert.deepEqual(nearStops(NET, at(2600, 180)).map(o => o.s.n), ['Tre', 'Due', 'Uno']);
  assert.equal(footMin(0.3), 5);
  assert.equal(footMin(0), 1);
});

test('line numbers do not cover each other and every line has one', () => {
  const k = 0.01, tags = lineTags(NET.lines, k);
  assert.deepEqual([...new Set(tags.map(x => x.i))].sort(), [0, 1, 2]);
  for (const a of tags) for (const b of tags) if (a !== b) assert.ok(Math.abs(a.p[0] - b.p[0]) >= 30 * k - 1e-9 || Math.abs(a.p[1] - b.p[1]) >= 24 * k - 1e-9);
});

test('legend: All switches everything, one alone isolates, the second is added', () => {
  assert.deepEqual(pickKind('all', 'all'), []);
  assert.equal(pickKind([], 'all'), 'all');
  assert.equal(pickKind(['spesa'], 'all'), 'all');
  assert.deepEqual(pickKind('all', 'spesa'), ['spesa']);
  assert.deepEqual(pickKind(['spesa'], 'svago'), ['spesa', 'svago']);
  assert.deepEqual(pickKind(['spesa', 'svago'], 'spesa'), ['svago']);
  assert.equal(pickKind(['spesa'], 'spesa'), 'all');
  assert.equal(kindShown('all', 'spesa', 6), false);
  assert.equal(kindShown('all', 'spesa', 2), true);
  assert.equal(kindShown(['spesa'], 'spesa', 9), true);
  assert.equal(kindShown([], 'spesa', 1), false);
});

test('pins that would cover each other become one, home first', () => {
  const g = clusterPins([{ id: 'a', xy: [0, 0] }, { id: 'h', home: true, xy: [0.01, 0] }, { id: 'b', xy: [1, 1] }], 0.05);
  assert.deepEqual(g.map(o => [o.home, o.list.map(p => p.id)]), [[true, ['h', 'a']], [false, ['b']]]);
});

test('the published network is whole: 5 metro lines, 17 trams, buses by day, every stop on a line that exists', () => {
  const tj = JSON.parse(readFileSync(new URL('../map/transit.json', import.meta.url), 'utf8'));
  const tr = prepTransit(tj);
  assert.equal(tr.lines.filter(l => l.k === 'M').length, 5);
  assert.equal(tr.lines.filter(l => l.k === 'T').length, 17);
  // Autobus: solo linee di giorno col numero (niente notturne, a chiamata, scolastiche).
  const bus = tr.lines.filter(l => l.k === 'B');
  assert.ok(bus.length > 100 && bus.every(l => /^\d+$/.test(l.num)), String(bus.length));
  assert.ok(tr.lines.every(l => l.name && !/Ã|\(|undefined/.test(l.name)), 'nomi');
  // I tracciati sono a Milano e lunghi quanto una linea vera (nel file di dicembre 2026 erano ridotti a un punto).
  for (const l of tr.lines) { const [x0, y0, x1, y1] = l.paths[0].b; assert.ok(Math.hypot(x1 - x0, y1 - y0) > 1.5 && Math.abs(x0) < 25 && Math.abs(y0) < 25, l.id); }
  for (const l of tr.lines) assert.ok(stopsOf(tr, l.i).length > (l.k === 'B' ? 1 : 5), l.id);
  for (const s of tr.stops) {
    assert.ok(s.n && s.lines.length && s.lines.some(i => tr.lines[i]?.k === s.k) && s.lines.every(i => (tr.lines[i].k === 'M') === (s.k === 'M') && (s.k === 'T' || tr.lines[i].k === s.k)), s.n);
    // La fermata sta davvero sulla sua linea.
    assert.ok(s.lines.some(i => lineAt({ lines: [tr.lines[i]] }, s.p, s.k === 'B' ? 0.2 : 0.12)), `${s.n} lontana dalla linea`);
  }
});

test('buses: a stop shared with the tram stays one, "Bus" keeps only buses, the nearest metro is never lost', () => {
  const net = prepTransit({
    date: '2026-01-01', o: [9.19, 45.4642],
    lines: [{ k: 'M', l: '1', n: 'A – B', f: [[0, 0, 5000, 0]] }, { k: 'T', l: '7', n: 'C – D', f: [[0, 2000, 5000, 0]] }, ...['50', '61', '94'].map(l => ({ k: 'B', l, n: 'E – F', f: [[0, 2000, 5000, 0]] }))],
    stops: [['M', 'Uno', '', 0, 0, [0]], ['T', 'Due', '', 100, 2000, [1, 2]], ['B', 'Tre', '', 200, 2000, [3]], ['B', 'Quattro', '', 300, 2000, [4]]]
  });
  assert.equal(net.lines[2].id, '50');
  const bus = onlyTransit(net, 'B');
  assert.deepEqual(bus.stops.map(s => [s.n, s.k, s.lines]), [['Due', 'B', [2]], ['Tre', 'B', [3]], ['Quattro', 'B', [4]]]);
  assert.deepEqual(bus.lines.map(l => l.paths.length), [0, 0, 1, 1, 1]);
  assert.deepEqual(nearStops(net, at(100, 2000), 3).map(o => o.s.n), ['Due', 'Tre', 'Uno']);
  assert.deepEqual(nearStops(bus, at(100, 2000), 2).map(o => o.s.n), ['Due', 'Tre']);
});
