// Il Lad di Oggi: neutro di base, segue l'ultima cosa aperta, indossa l'accessorio solo durante un impegno o col timer.
import test from 'node:test';
import assert from 'node:assert/strict';
import { ladMood, skyMood, xpRows, xpDays } from '../core/index.js';

const missions = { cena: { title: 'Cena da Bowser', contact: 'persone' }, mix: { title: 'Mix', short: 'Mix corto', contact: 'studio' } };
const line = (o = {}) => ({ nowMin: 1250, events: [{ id: 'cena', start: 1200, end: 1350 }], work: [{ entry: 'w1', c: 'casa' }], ticks: [{ entry: 't1', id: 'mix' }], timer: null, ...o });

test('neutro senza niente di aperto, anche con un impegno che deve ancora venire o già chiuso', () => {
  assert.deepEqual(ladMood({ line: line({ nowMin: 1100 }), missions }), { mood: null });
  assert.deepEqual(ladMood({ line: line({ events: [] }), missions }), { mood: null });
  assert.deepEqual(ladMood({ line: line({ nowMin: 1350 }), missions }), { mood: null });
});
test('durante un impegno e col timer acceso l\'accessorio della famiglia, a riposo', () => {
  assert.deepEqual(ladMood({ line: line(), missions }), { mood: 'persone', rest: true });
  assert.deepEqual(ladMood({ line: line({ events: [], timer: { id: 'mix' } }), missions }), { mood: 'musica', rest: true });
});
test('vince la schermata aperta, poi la nuvoletta toccata; quella aperta da sola non conta', () => {
  const sel = { k: 't', id: 't1' };
  assert.equal(ladMood({ card: 'bo', sel, line: line(), missions }).mood, 'sonno');
  assert.deepEqual(ladMood({ card: 'en', energy: 1, line: line(), missions }), { mood: 'energia', arg: 1 });
  assert.equal(ladMood({ sel, line: line(), missions }).mood, 'musica');
  assert.equal(ladMood({ sel: { k: 'w', id: 'w1' }, line: line(), missions }).mood, 'cura');
  assert.deepEqual(ladMood({ sel: { k: 's', id: '0' }, night: true, line: line(), missions }), { mood: 'cielo', arg: true });
  assert.deepEqual(ladMood({ sel: { k: 'e', id: 'cena', auto: true }, line: line({ nowMin: 1100 }), missions }), { mood: null });
});
test('il meteo sceglie ombrello, nuvola, occhiali o luna', () => {
  assert.equal(skyMood({ code: 61, rain: 0 }).mood, 'pioggia');
  assert.equal(skyMood({ code: 0, rain: 80 }).mood, 'pioggia');
  assert.equal(skyMood({ code: 3, rain: 10 }).mood, 'nuvole');
  assert.equal(skyMood({ code: 0, rain: 0 }).mood, 'sole');
  assert.deepEqual(skyMood({ code: 0, rain: 0 }, true), { mood: 'cielo', arg: true });
});
test('la giornata somma tempo e chiusura della stessa missione, dall\'ultima', () => {
  const entries = [{ id: 'a', t: 1, xp: 15, missionId: 'mix' }, { id: 'b', t: 2, xp: 4, label: 'Letto', contact: 'casa' }, { id: 'c', t: 3, xp: 60, missionId: 'mix' }, { id: 'd', t: 4, xp: 0, missionId: 'cena' }];
  assert.deepEqual(xpRows(entries, missions).map(x => [x.id, x.title, x.xp]), [['mix', 'Mix corto', 75], [null, 'Letto', 4]]);
  assert.deepEqual(xpDays({ '2027-03-10': { entries } }, '2027-03-10', 2).map(x => x.xp), [0, 79]);
});
