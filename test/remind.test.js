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

test('promemoria completati o cancellati fuori: da rivedere, poi Fatta, Non serve o Tienila', async () => {
  const { reminderChanges, reminderReview, remindersToClose, settleReminder, linkedReminderIds } = await import('../core/index.js');
  const s = { missions: {
    a: { id: 'a', title: 'Comprare il latte', contact: 'casa', type: 'free', mins: 15, status: 'open', reminder: 'r-a' },
    b: { id: 'b', title: 'Chiamare Bowser', contact: 'persone', type: 'free', mins: 15, status: 'open', reminder: 'r-b' },
    c: { id: 'c', title: 'Pagare', contact: 'soldi', type: 'free', mins: 15, status: 'done', reminder: 'r-c' },
    d: { id: 'd', title: 'Senza promemoria', contact: 'casa', status: 'open' } }, game: {}, log: {} };
  assert.deepEqual(linkedReminderIds(s.missions), ['r-a', 'r-b', 'r-c']);
  const status = { 'r-a': 'done', 'r-b': 'gone', 'r-c': 'open' };
  const ch = reminderChanges(s, status, NOW);
  assert.deepEqual(ch.writes[0].data.items.map(x => [x.id, x.k]), [['a', 'done'], ['b', 'gone']]);
  const s2 = { ...s, game: { remrev: ch.writes[0].data } };
  assert.equal(reminderChanges(s2, status, NOW), null, 'non due volte');
  assert.deepEqual(reminderReview(s2).map(x => x.id), ['a', 'b']);
  assert.deepEqual(remindersToClose(s.missions, status), ['r-c'], 'chiusa in LifeLAD: si completa anche il promemoria');
  const done = settleReminder(s2, 'a', 'done', NOW, rnd);
  assert.ok(done.writes.some(w => w.coll === 'missions' && w.id === 'a' && w.data.status === 'done'));
  assert.deepEqual(done.writes.at(-1).data.items.map(x => x.id), ['b']);
  const drop = settleReminder(s2, 'b', 'drop', NOW, rnd);
  assert.ok(drop.writes.some(w => w.id === 'b' && w.data.dropped));
  const keep = settleReminder(s2, 'b', 'keep', NOW, rnd);
  assert.deepEqual(keep.writes.map(w => w.id), ['remrev']);
});
