// Gli impegni di LifeLAD nel Calendario del telefono (Pol, 29/12/2026): solo quelli che non sono già su Google.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarEvents, gcalOf } from '../core/index.js';

const NOW = Date.parse('2026-12-29T15:00:00+01:00');
const E = (id, x = {}) => ({ id, title: id, contact: 'persone', type: 'evento', when: '2026-12-30T20:00', mins: 90, status: 'open', ...x });
const eid = Buffer.from('abc123 mario@example.com').toString('base64url');
const missions = Object.fromEntries([
  E('kart', { title: 'Kart con Peach (20:00)', placeId: 'pista' }),
  E('google', { gcal: 'g1' }),
  E('link', { links: [{ u: `https://www.google.com/calendar/event?eid=${eid}` }] }),
  E('gone', { dropped: true }),
  E('fatto', { when: '2026-12-29T10:00', mins: 0, status: 'done', place: 'Castello di Bowser' }),
  E('ieri', { when: '2026-12-28T10:00' }),
  E('vecchio', { when: '2026-12-01T10:00' }),
  E('lontano', { when: '2027-06-01T10:00' }),
  E('senzaora', { when: '2026-12-31' }),
  { id: 'lavoro', title: 'Riparare la bici di Yoshi', type: 'secondaria', status: 'open', when: '2026-12-30T10:00' }
].map(m => [m.id, m]));
const places = { pista: { name: 'Pista Arcobaleno', addr: 'Via dei Funghi 1', lat: 45.1, lon: 9.2 } };

test('only events not on Google, from today to two months ahead, with an hour', () => {
  const { list } = calendarEvents({ missions, places }, NOW);
  assert.deepEqual(list.map(e => e.id), ['fatto', 'kart']);
  assert.equal(gcalOf(missions.link), 'abc123');
});
test('times in Rome, duration from mins (60 if missing), place with its coordinates', () => {
  const { list, from, to } = calendarEvents({ missions, places }, NOW);
  const kart = list.find(e => e.id === 'kart'), fatto = list.find(e => e.id === 'fatto');
  assert.equal(kart.start * 1000, Date.parse('2026-12-30T20:00:00+01:00'));
  assert.equal(kart.end - kart.start, 90 * 60);
  assert.equal(kart.title, 'Kart con Peach');
  assert.deepEqual([kart.place, kart.lat, kart.lon], ['Pista Arcobaleno, Via dei Funghi 1', 45.1, 9.2]);
  assert.equal(fatto.end - fatto.start, 60 * 60);
  assert.equal(fatto.place, 'Castello di Bowser');
  assert.equal(from * 1000, Date.parse('2026-12-29T00:00:00+01:00'));
  assert.equal(to * 1000, Date.parse('2027-02-28T00:00:00+01:00'));
});
test('summer time: the hour stays the Rome hour', () => {
  const { list } = calendarEvents({ missions: { s: E('s', { when: '2027-07-10T09:30' }) } }, Date.parse('2027-07-01T12:00:00+02:00'));
  assert.equal(list[0].start * 1000, Date.parse('2027-07-10T09:30:00+02:00'));
});
