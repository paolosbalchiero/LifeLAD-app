// Promemoria del guscio nativo (docs/guscio.md, tappa 2). Dati inventati.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reminders } from '../core/index.js';

const rome = s => Date.parse(s);
const hm = ms => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
const NOW = rome('2026-12-25T10:00:00+01:00');

test('impegno: 15 minuti prima e alla fine "l\'hai fatto?"; il posto nel testo', () => {
  const missions = { e: { id: 'e', title: 'Pranzo con Mario (13:00)', type: 'evento', when: '2026-12-25T13:00', mins: 60, place: 'Castello di Bowser' } };
  const r = reminders({ missions }, NOW);
  assert.deepEqual(r.map(x => [x.id, hm(x.at), x.title, x.body]), [
    ['before-e', '12:45', 'Pranzo con Mario', 'tra 15 min · Castello di Bowser'],
    ['after-e', '14:00', 'Pranzo con Mario', "L'hai fatto?"],
  ]);
});

test('con la Live Activity niente "tra 15 min": resta "l\'hai fatto?" alla fine', () => {
  const missions = { e: { id: 'e', title: 'Pranzo con Mario (13:00)', type: 'evento', when: '2026-12-25T13:00', mins: 60 } };
  assert.deepEqual(reminders({ missions }, NOW, { before: false }).map(x => x.id), ['after-e']);
});

test('niente per il passato, le chiuse, le tolte e oltre i 3 giorni', () => {
  const missions = {
    passato: { id: 'passato', title: 'Colazione', type: 'evento', when: '2026-12-25T08:00', mins: 30 },
    chiusa: { id: 'chiusa', title: 'Call con Yoshi', type: 'evento', when: '2026-12-25T16:00', status: 'done' },
    tolta: { id: 'tolta', title: 'Cena', type: 'evento', when: '2026-12-25T20:00', dropped: true },
    lontano: { id: 'lontano', title: 'Dentista', type: 'evento', when: '2027-01-10T09:00' },
  };
  assert.deepEqual(reminders({ missions }, NOW), []);
});

test('impegno già cominciato: solo la domanda alla fine', () => {
  const missions = { e: { id: 'e', title: 'Prove con Wario', type: 'evento', when: '2026-12-25T09:30', mins: 90 } };
  assert.deepEqual(reminders({ missions }, NOW).map(x => x.id), ['after-e']);
});

test('ora legale: un impegno d\'estate suona all\'ora di Roma', () => {
  const now = rome('2027-07-01T08:00:00+02:00');
  const missions = { e: { id: 'e', title: 'Spiaggia', type: 'evento', when: '2027-07-01T10:00', mins: 60 } };
  assert.deepEqual(reminders({ missions }, now).map(x => hm(x.at)), ['09:45', '11:00']);
});

test('attesa: avvisa quando finisce', () => {
  const done = rome('2026-12-25T09:40:00+01:00');
  const missions = { w: { id: 'w', title: 'Pane', steps: [{ t: 'Impastare', done: true, doneAt: done }, { t: 'Lievitare 45 min', wait: true }] } };
  assert.deepEqual(reminders({ missions }, NOW).map(x => [x.id, hm(x.at), x.body]), [['wait-w', '10:25', "L'attesa è finita"]]);
});

test('al massimo 60, i primi in ordine di tempo', () => {
  const missions = Object.fromEntries(Array.from({ length: 50 }, (_, i) => {
    const h = String(11 + Math.floor(i / 6)).padStart(2, '0'), m = String((i % 6) * 10).padStart(2, '0');
    return [`e${i}`, { id: `e${i}`, title: `Cosa ${i}`, type: 'evento', when: `2026-12-25T${h}:${m}`, mins: 10 }];
  }));
  const r = reminders({ missions }, NOW);
  assert.equal(r.length, 60);
  assert.ok(r.every((x, i) => !i || r[i - 1].at <= x.at));
});
