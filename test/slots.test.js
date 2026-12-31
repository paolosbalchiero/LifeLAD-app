import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { slotOf, clashes, nextSlot, slotClock, spanMins, draftFromMission, updateMission } from '../core/index.js';

for (const c of JSON.parse(readFileSync(new URL('../core/cases/slots.json', import.meta.url), 'utf8'))) test(`tempo occupato: ${c.name}`, () => {
  const missions = Object.fromEntries(c.missions.map(m => [m.id, { title: m.id, status: 'open', ...m }]));
  const s = slotOf(missions[c.slot]);
  assert.deepEqual([slotClock(s.start), slotClock(s.end)], [c.start, c.end]);
  assert.deepEqual(clashes(missions, s).map(x => x.id), c.clashes);
  assert.equal(nextSlot(missions, s)?.id ?? null, c.next);
});

test('la durata da inizio e fine, anche oltre la mezzanotte', () => {
  assert.equal(spanMins('14:30', '17:00'), 150);
  assert.equal(spanMins('22:00', '01:30'), 210);
  assert.equal(spanMins('14:30', '14:30'), null);
  assert.equal(spanMins('', '17:00'), null);
});

const state = m => ({ missions: { a: { id: 'a', title: 'Comprare il pane', contact: 'casa', steps: [], links: [], status: 'open', ...m } }, log: {}, game: {} });
const save = (s, change) => updateMission(s, 'a', { ...draftFromMission(s.missions.a), ...change }).writes[0].data;

test('Modifica: giorno e ora di un lavoro si salvano, si tengono e si tolgono', () => {
  const s = state({ type: 'secondaria', mins: 60, plan: '2026-05-04', planAt: '19:00', due: '2026-05-06' });
  assert.deepEqual([save(s, {}).plan, save(s, {}).planAt], ['2026-05-04', '19:00']);
  assert.deepEqual([save(s, { planAt: '18:00', mins: 45 }).planAt, save(s, { planAt: '18:00', mins: 45 }).mins], ['18:00', 45]);
  assert.deepEqual([save(s, { plan: '' }).plan, save(s, { plan: '' }).planAt], ['', '']);
  // cambiando solo la scadenza il giorno messo prima non vale più, com'era; cambiando tutti e due vale quello nuovo
  assert.equal(save(s, { day: '2026-05-08' }).plan, '');
  assert.equal(save(s, { day: '2026-05-08', plan: '2026-05-07' }).plan, '2026-05-07');
  const ev = save(s, { event: true, day: '2026-05-04', time: '19:00' });
  assert.deepEqual([ev.type, ev.when, ev.plan], ['evento', '2026-05-04T19:00', '']);
});
