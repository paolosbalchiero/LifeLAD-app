// Dati del widget (core/widget.js): gli stessi per il widget di Claude e per quello del guscio. Dati inventati.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { widgetData } from '../core/index.js';

const NOW = Date.parse('2026-12-25T15:10:00+01:00');
const doc = (id, data) => ({ id, ...data });

test('widget: Adesso col primo passo, impegni di oggi sulla barra, titolo breve, niente altro', () => {
  const missions = {
    p1: doc('p1', { title: 'Ripassare per il colloquio di lavoro col capo', short: 'Ripassare il colloquio', contact: 'lavoro', type: 'secondaria', mins: 45, status: 'open', steps: [{ t: 'Rileggere l\'annuncio', min: 2 }] }),
    e1: doc('e1', { title: 'Prove con Mario', contact: 'live', type: 'evento', when: '2026-12-25T18:30', mins: 90, status: 'open', people: 'Mario' }),
  };
  const d = widgetData({ missions, log: {}, game: { queue: { day: '2026-12-25', ids: ['p1'] } }, weeks: {}, places: {}, days: {} }, NOW);
  assert.equal(d.day, '2026-12-25');
  // La coda di Claude non è una scelta di Pol: Adesso è il prossimo impegno (Pol, 26/12/2026).
  assert.deepEqual(d.now, { id: 'e1', t: 'Prove con Mario', c: 'live', d: '2026-12-25', time: '18:30' });
  assert.deepEqual(d.items, []);
  assert.deepEqual(d.line, [{ id: 'e1', t: 'Prove con Mario', c: 'live', d: '2026-12-25', a: '18:30', b: '20:00', done: false }]);
  // Solo i campi concordati: niente persone, note o luoghi.
  const allowed = new Set(['id', 't', 'c', 'd', 'time', 'why', 'next', 'a', 'b', 'done']);
  for (const x of [d.now, ...d.items, ...d.line]) assert.deepEqual(Object.keys(x).filter(k => !allowed.has(k)), []);
});

test('widget: solo le pescate e gli impegni, mai le missioni consigliate', () => {
  const missions = {
    p1: doc('p1', { title: 'Ripassare il colloquio', contact: 'lavoro', type: 'secondaria', mins: 45, status: 'open', steps: [{ t: 'Rileggere l\'annuncio', min: 2 }] }),
    p2: doc('p2', { title: 'Lucidare il kart di Bowser', contact: 'making', type: 'free', mins: 15, status: 'open', due: '2026-12-25' }),
    p3: doc('p3', { title: 'Comprare i funghi', contact: 'casa', type: 'free', mins: 15, status: 'open' }),
    e1: doc('e1', { title: 'Prove con Mario', contact: 'live', type: 'evento', when: '2026-12-25T18:30', mins: 90, status: 'open' }),
  };
  const d = widgetData({ missions, log: {}, game: { picks: { day: '2026-12-25', ids: ['p3'] }, queue: { day: '2026-12-25', ids: ['p1'] } }, weeks: {}, places: {}, days: {} }, NOW);
  assert.equal(d.now.id, 'p3');
  assert.deepEqual(d.items.map(x => x.id), ['e1']);
  const none = widgetData({ missions: { p1: missions.p1, p2: missions.p2 }, log: {}, game: {}, weeks: {}, places: {}, days: {} }, NOW);
  assert.equal(none.now, null);
  assert.deepEqual(none.items, []);
});
