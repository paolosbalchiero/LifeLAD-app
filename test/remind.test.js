// Promemoria di Siri → missioni (Pol, 29/12/2026).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reminderWrites } from '../core/index.js';

const NOW = Date.parse('2027-01-12T10:00:00+01:00');
const rnd = () => 0.5;
const state = () => ({ missions: { old: { id: 'old', title: 'Comprare il pane', reminder: 'r-1', status: 'open' } }, network: { mario: { name: 'Mario', kind: 'persona', contacts: ['persone'] } } });

test('un promemoria diventa una missione, con la scadenza di Siri e l\'ora in programma', () => {
  const r = reminderWrites(state(), { id: 'r-2', title: 'Chiamare Mario per la cena', day: '2027-01-14', time: '18:30' }, NOW, rnd);
  const [w] = r.writes;
  assert.equal(w.coll, 'missions');
  assert.deepEqual([w.data.due, w.data.plan, w.data.planAt, w.data.reminder, w.data.type], ['2027-01-14', '2027-01-14', '18:30', 'r-2', 'secondaria']);
  assert.match(w.data.people, /Mario/);
  assert.match(w.data.notes, /Promemoria/);
});
test('senza data niente scadenza; senza ora niente programma', () => {
  const [a] = reminderWrites(state(), { id: 'r-3', title: 'Comprare il latte' }, NOW, rnd).writes;
  assert.deepEqual([a.data.due, a.data.plan], ['', undefined]);
  const [b] = reminderWrites(state(), { id: 'r-4', title: 'Pagare la bolletta', day: '2027-01-20' }, NOW, rnd).writes;
  assert.deepEqual([b.data.due, b.data.plan], ['2027-01-20', undefined]);
});
test('un promemoria già entrato non entra due volte; senza titolo non entra', () => {
  assert.deepEqual(reminderWrites(state(), { id: 'r-1', title: 'Comprare il pane' }, NOW, rnd).writes, []);
  assert.equal(reminderWrites(state(), { id: 'r-5', title: '  ' }, NOW, rnd), null);
});
