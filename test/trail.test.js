import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pushCard, packNav, readNav, emptyTrails, TRAIL_MS, onlyTransit } from '../core/index.js';

const m = id => ({ k: 'm', id }), u = id => ({ k: 'u', id });

test('le schede si mettono una sopra l\'altra', () => {
  const t = [];
  assert.equal(pushCard(t, m('a')), 1);
  assert.equal(pushCard(t, u('mario')), 1);
  assert.equal(pushCard(t, m('b')), 1);
  assert.deepEqual(t.map(c => c.id), ['a', 'mario', 'b']);
});

test('la stessa scheda si aggiorna, quella appena sotto è un passo indietro', () => {
  const t = [m('a'), u('mario')];
  assert.equal(pushCard(t, { ...u('mario'), all: true }), 0);
  assert.equal(t.length, 2);
  assert.equal(t[1].all, true);
  assert.equal(pushCard(t, m('a')), -1);
  assert.deepEqual(t.map(c => c.id), ['a']);
  assert.equal(pushCard([m('x')], u('x')), 1, 'stesso id ma cosa diversa');
});

test('il sentiero salvato vale 30 minuti', () => {
  const trails = { ...emptyTrails(), map: [m('a'), u('mario')] };
  const s = packNav({ tab: 'map', trails, y: { missions: 300 } }, 1000);
  assert.deepEqual(readNav(s, 1000 + TRAIL_MS).trails.map, trails.map);
  assert.equal(readNav(s, 1000).y.missions, 300);
  assert.equal(readNav(s, 1001 + TRAIL_MS), null);
  assert.equal(readNav(s, 0), null, 'orologio andato indietro');
  for (const bad of [null, '', '{', '{}', packNav({ tab: 'boh' }, 1000)]) assert.equal(readNav(bad, 1000), null);
});

test('Mezzi: solo metro o solo tram, senza cambiare i numeri delle linee', () => {
  const tr = { lines: [{ i: 0, k: 'M', paths: [1] }, { i: 1, k: 'T', paths: [2] }], stops: [{ i: 0, k: 'M', lines: [0] }, { i: 1, k: 'T', lines: [1] }, { i: 2, k: 'M', lines: [0, 1] }] };
  assert.equal(onlyTransit(tr, 'all'), tr);
  const x = onlyTransit(tr, 'T');
  assert.deepEqual(x.lines.map(l => l.paths.length), [0, 1]);
  assert.deepEqual(x.stops.map(s => [s.i, s.lines]), [[1, [1]], [2, [1]]]);
  assert.equal(onlyTransit(tr, 'T'), x, 'calcolato una volta');
});
