import test from 'node:test';
import assert from 'node:assert/strict';
import { swipeActions } from '../core/index.js';

const day = '2026-01-10', nowMs = Date.parse('2026-01-10T12:00:00+01:00');
const missions = {
  a: { id: 'a', title: 'A', status: 'open' },
  chiusa: { id: 'chiusa', title: 'C', status: 'done' },
  ferma: { id: 'ferma', title: 'F', status: 'open', prereqId: 'a' },
  ev: { id: 'ev', title: 'E', status: 'open', type: 'evento', when: '2026-01-10T18:00' },
  ogni: { id: 'ogni', title: 'O', status: 'open', repeat: 'daily', lastDone: '2026-01-09' }
};
const of = (id, past) => swipeActions(missions[id], { missions, day, nowMs, past });

test('missione da fare: Fatta, Sposta, Altro, fino in fondo Fatta, in oggi a destra', () =>
  assert.deepEqual(of('a'), { left: ['close', 'move', 'more'], full: 'close', right: 'pickin' }));
test('chiusa: Riapri e Altro, niente gesto lungo né oggi', () =>
  assert.deepEqual(of('chiusa'), { left: ['reopen', 'more'], full: null, right: null }));
test('bloccata: mai Fatta', () => assert.deepEqual(of('ferma'), { left: ['move', 'more'], full: null, right: null }));
test('impegno: ha già la sua ora, non si pesca', () => assert.deepEqual(of('ev'), { left: ['close', 'move', 'more'], full: 'close', right: null }));
test('nel Diario una ripetibile di nuovo aperta non si chiude per sbaglio', () => assert.deepEqual(of('ogni', true), { left: ['more'], full: null, right: null }));
test('missione sparita: nessuna azione', () => assert.deepEqual(of('niente').left, []));
test('già pescata: a destra si toglie', () => assert.equal(swipeActions(missions.a, { missions, day, nowMs, picks: ['a'] }).right, 'unpick'));
