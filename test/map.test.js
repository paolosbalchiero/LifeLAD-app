import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { project, prepStreets, prepQuarters, quarterAt, milanWalks, exploration, mapPins, outsideMissions, placeMissions, placeLinks, placeType, fromHome } from '../core/index.js';
import { createPrivateFiles } from '../store/index.js';
import { fakeGitHub, memoryStorage } from '../test-support/fake-github.js';

const DAY = '2026-12-22';
const NOW = Date.parse('2026-12-22T10:00:00Z');
// Due quartieri quadrati affiancati attorno al Duomo.
const sq = (lo, la, d = 0.01) => [[lo, la], [lo + d, la], [lo + d, la + d], [lo, la + d], [lo, la]];
const MAPJ = { q: [{ n: 'Uno', r: [sq(9.18, 45.46)] }, { n: 'Due', r: [sq(9.19, 45.46)] }, { n: 'Tre', r: [sq(9.25, 45.46)] }] };
const HOME = { id: 'h', home: true, lat: 45.465, lon: 9.185, contact: 'safehouse', name: 'Casa' };

test('projection matches dashbored', () => {
  assert.deepEqual(project(9.19, 45.4642).map(v => Math.round(v * 1000)), [0, 0]);
  const [x, y] = project(9.2, 45.4542);
  assert.ok(x > 0.77 && x < 0.79 && y > 1.10 && y < 1.11);
});

test('streets decode deltas into projected floats', () => {
  const st = prepStreets({ o: [9.19, 45.4642], L: { a: [['Via', [0, 0, 1000, 0]], ['corta', [0, 0]]], s: [['Duomo', 0, 0]] } });
  assert.equal(st.a.length, 1);
  assert.equal(st.a[0].n, 'Via');
  assert.ok(Math.abs(st.a[0].f[2] - 0.781) < 0.01);
  assert.equal(st.s[0].n, 'Duomo');
});

test('quarters, walks in Milan and exploration', () => {
  const q = prepQuarters(MAPJ);
  assert.equal(quarterAt(q, project(9.185, 45.465)).n, 'Uno');
  assert.equal(quarterAt(q, project(9.30, 45.465)), null);
  const pts = Array.from({ length: 40 }, (_, i) => [45.465, 9.182 + i * 0.0004]);
  const tracks = {
    '2025-03-01': [{ t: 'Walking', a: '10:00', km: 1.3, min: 18, p: pts }, { t: 'Cycling', km: 9, p: pts }],
    '2024-01-02': [{ t: 'Running', a: '08:00', km: 2, min: 12, p: [[45.55, 11.56], [45.56, 11.57]] }]
  };
  const w = milanWalks(tracks);
  assert.equal(w.length, 1);
  const ex = exploration(w, q, HOME);
  assert.deepEqual([...ex.touched].sort(), ['Due', 'Uno']);
  assert.equal(ex.total, 3);
  assert.equal(ex.unexplored[0].n, 'Tre');
  assert.equal(ex.km, 1.3);
  assert.equal(ex.days, 1);
});

test('pins: places by group, home always, missions with coordinates, discoveries', () => {
  const places = { h: HOME, r: { id: 'r', kind: 'ristorante', lat: 45.47, lon: 9.19, contact: 'safehouse' }, g: { id: 'g', kind: 'palestra', lat: 45.47, lon: 9.2, contact: 'palestra' } };
  const missions = { m1: { id: 'm1', title: 'X', contact: 'crew', lat: 45.46, lon: 9.18 }, m2: { id: 'm2', title: 'Y', contact: 'crew' }, m3: { id: 'm3', title: 'Z', contact: 'crew', status: 'done', lat: 45.46, lon: 9.18 } };
  const disc = { d1: { id: 'd1', lat: 45.45, lon: 9.19, todo: true } };
  const all = mapPins({ places, missions, disc }, DAY, NOW);
  assert.deepEqual(all.map(p => p.k + p.id), ['pr', 'pg', 'mm1', 'dd1', 'ph']);
  const some = mapPins({ places, missions, disc }, DAY, NOW, { ristoranti: false, m: false, d: false });
  assert.deepEqual(some.map(p => p.id), ['g', 'h']);
  assert.equal(all.find(p => p.id === 'g').c, 'salute');
  assert.equal(placeType({ kind: 'spesa-rapida' }).g, 'spesa');
  assert.equal(placeType({ kind: 'ristorante', tgtg: true }).g, 'tgtg');
});

test('outside missions: open, not events, unblocked and wanted first', () => {
  const missions = {
    a: { id: 'a', title: 'A', ctx: ['fuori'], createdAt: 1 },
    b: { id: 'b', title: 'B', ctx: ['fuori'], due: '2026-12-20', createdAt: 2 },
    c: { id: 'c', title: 'C', ctx: ['fuori'], type: 'evento' },
    d: { id: 'd', title: 'D', ctx: ['casa'] },
    e: { id: 'e', title: 'E', ctx: ['fuori'], prereqId: 'a', createdAt: 0 },
    f: { id: 'f', title: 'F', ctx: ['fuori'], status: 'done' }
  };
  assert.deepEqual(outsideMissions({ missions, log: {} }, DAY, NOW), ['b', 'a', 'e']);
  // Un posto che non è casa vuol dire fuori, anche senza dirlo.
  const placed = { ...missions, g: { id: 'g', title: 'G', placeId: 'bar', createdAt: 9 }, h: { id: 'h', title: 'H', placeId: 'casa' }, i: { id: 'i', title: 'I', placeId: 'bar', ctx: ['session'] } };
  assert.deepEqual(outsideMissions({ missions: placed, log: {}, places: { bar: { id: 'bar' }, casa: { id: 'casa', home: true } } }, DAY, NOW), ['b', 'a', 'g', 'e']);
});

test('place missions, links and walking time', () => {
  const p = { id: 's', name: 'Studio', people: 'Wario, Bowser', kind: 'studio', lat: 45.47, lon: 9.17 };
  const missions = { a: { id: 'a', people: 'Bowser', due: '2027-01-02' }, b: { id: 'b', placeId: 's' }, c: { id: 'c', people: 'Mario' }, d: { id: 'd', people: 'wario', status: 'done' } };
  assert.deepEqual(placeMissions(p, missions, DAY), ['b', 'a']);
  assert.deepEqual(placeLinks(p).map(l => l.k), ['dir', 'maps']);
  assert.deepEqual(placeLinks({ ...p, home: true }).map(l => l.k), ['maps']);
  for (const l of placeLinks(p)) assert.match(l.u, /^https:\/\/maps\.apple\.com\//, 'una mappa sola: la sceglie il telefono');
  const w = fromHome(HOME, p);
  assert.ok(w.km > 1 && w.km < 1.5);
  assert.equal(w.min % 5, 0);
  assert.equal(fromHome(HOME, HOME), null);
});

const fakeCaches = () => {
  const m = new Map();
  const cache = { match: async k => m.has(k) ? new Response(m.get(k)) : undefined, put: async (k, r) => m.set(k, await r.blob()) };
  return { open: async () => cache, delete: async () => m.clear(), m };
};

test('private files: downloaded once, again when sha changes, cached copy offline', async () => {
  const gh = fakeGitHub({ 'programma/tracks.json': '{"a":1}', 'programma/foto.jpg': 'JPG' });
  const storage = memoryStorage();
  const caches = fakeCaches();
  let pf = createPrivateFiles({ github: gh, storage, caches });
  assert.equal(await (await pf.get('programma/tracks.json')).text(), '{"a":1}');
  assert.equal(gh.state.calls.filter(c => c === 'getRaw').length, 1);
  pf = createPrivateFiles({ github: gh, storage, caches });
  await pf.get('programma/tracks.json');
  assert.equal(gh.state.calls.filter(c => c === 'getRaw').length, 1);
  gh.remoteWrite('programma/tracks.json', '{"a":2}');
  pf = createPrivateFiles({ github: gh, storage, caches });
  assert.equal(await (await pf.get('programma/tracks.json')).text(), '{"a":2}');
  assert.equal(await pf.get('programma/manca.json'), null);
  gh.state.offline = true;
  pf = createPrivateFiles({ github: gh, storage, caches });
  assert.equal(await (await pf.get('programma/tracks.json')).text(), '{"a":2}');
  assert.equal(await pf.get('programma/foto.jpg'), null);
  await pf.clear();
  assert.equal(caches.m.size, 0);
});

test('the published city reaches the towns around, in the same format, without too much weight', () => {
  const raw = readFileSync(new URL('../map/streets.json', import.meta.url), 'utf8'), st = prepStreets(JSON.parse(raw));
  assert.ok(raw.length < 6e6, `${raw.length}`);
  const inside = ([lo, la]) => { const [x, y] = project(lo, la); return ['a', 'b', 'c'].some(k => st[k].some(o => o.b[0] < x + 0.5 && o.b[2] > x - 0.5 && o.b[1] < y + 0.5 && o.b[3] > y - 0.5)); };
  // Duomo, Rho, Monza, San Giuliano, Settimo, Segrate, Assago, Garbagnate: comuni, non indirizzi.
  for (const c of [[9.19, 45.464], [9.04, 45.53], [9.27, 45.58], [9.29, 45.395], [9.055, 45.477], [9.295, 45.49], [9.125, 45.405], [9.075, 45.575]]) assert.ok(inside(c), String(c));
  for (const k of ['a', 'b', 'c', 'p', 'w', 'g', 'r']) assert.ok(st[k].length > 100, k);
});

// Il posto nella scheda (Pol, 27/12/2026): mai una ricerca su Mappe col solo nome, porta nel posto sbagliato.
test('mission place: saved place, coordinates, same name, address; never the bare name', async () => {
  const { missionPlace } = await import('../core/index.js');
  const places = { pizza: { name: 'Pizza di Mario', lat: 45.1, lon: 9.1 } };
  assert.deepEqual(missionPlace({ placeId: 'pizza', place: 'altro' }, places), { id: 'pizza', u: null });
  assert.match(missionPlace({ place: 'Campo di Bowser', lat: 45.5, lon: 11.6 }, places).u, /coordinate=45.5,11.6/);
  assert.deepEqual(missionPlace({ place: 'Pizza di Mario, Corso Fungo' }, places), { id: 'pizza', u: null });
  assert.match(missionPlace({ place: 'Castello di Peach, Via dei Funghi 4, Milano' }, places).u, /query=Via%20dei%20Funghi%204/);
  assert.match(missionPlace({ place: 'Bar di Toad, Contrà dei Funghi 12, Vicenza' }, places).u, /query=Contr/);
  assert.deepEqual(missionPlace({ place: 'Contrabbando 3' }, places), { id: null, u: null });
  assert.deepEqual(missionPlace({ place: 'Padel Wario Vicenza' }, places), { id: null, u: null }, 'the bare name has no search link');
  assert.equal(missionPlace({}, places), null);
});
