import { test } from 'node:test';
import assert from 'node:assert/strict';
import { liveActivities, liveStart } from '../core/index.js';

// Live Activity (Pol, 30/12/2026): missioni con orario dei prossimi giorni e timer acceso, per il guscio iOS.
const at = (d, hm) => Date.parse(`${d}T${hm}:00+01:00`);
const D = '2026-12-30';
const missions = {
  prove: { id: 'prove', title: 'Prove per la serata (30/12, 18:00)', contact: 'live', type: 'evento', when: `${D}T18:00`, mins: 90, status: 'open' },
  cena: { id: 'cena', title: 'Cena da Bowser', short: 'Cena da Bowser', contact: 'persone', type: 'evento', when: `${D}T20:30`, mins: 120, status: 'open' },
  dopo: { id: 'dopo', title: 'Torneo da Wario', contact: 'persone', type: 'evento', when: '2027-01-05T10:00', mins: 60, status: 'open' },
  lav: { id: 'lav', title: 'Lavatrice', contact: 'casa', type: 'free', weight: 1, plan: D, planAt: '21:15', status: 'open' },
  notte: { id: 'notte', title: 'Mixare la traccia', contact: 'studio', type: 'secondaria', plan: D, planAt: '01:30', mins: 45, status: 'open' },
  fase: { id: 'fase', title: 'Stretching', contact: 'salute', type: 'free', plan: D, planAt: 'serata', status: 'open' },
  fatta: { id: 'fatta', title: 'Spesa', contact: 'casa', type: 'evento', when: `${D}T19:00`, mins: 30, status: 'done' },
  tolta: { id: 'tolta', title: 'Call con Toad', contact: 'lavoro', type: 'evento', when: `${D}T19:00`, dropped: true, status: 'open' },
  libera: { id: 'libera', title: 'Riordinare la scrivania', contact: 'casa', type: 'free', mins: 20, status: 'open' }
};

test('solo le missioni con orario, da adesso a fine domani, con titolo breve e secondi', () => {
  const { list, timer } = liveActivities({ missions, game: {} }, at(D, '17:00'));
  assert.deepEqual(list.map(x => x.id), ['prove', 'cena', 'lav', 'notte']);
  assert.equal(timer, null);
  const p = list[0];
  assert.equal(p.title, 'Prove per la serata', 'senza date e orari tra parentesi');
  assert.equal(p.c, 'live');
  assert.equal(p.start, at(D, '18:00') / 1000);
  assert.equal(p.end - p.start, 90 * 60);
  assert.equal(list[1].title, 'Cena da Bowser');
  assert.equal(list[2].mins, 15, 'senza stima, la durata tipica del peso');
});

test("un'ora prima delle 5 è della notte del giorno di gioco; una fase non è un orario", () => {
  assert.equal(liveStart(missions.notte), at('2026-12-31', '01:30'));
  assert.equal(liveStart(missions.fase), null);
  assert.equal(liveStart(missions.libera), null);
});

test('una missione già cominciata resta finché non finisce', () => {
  const ids = s => liveActivities({ missions, game: {} }, s).list.map(x => x.id);
  assert.ok(ids(at(D, '19:00')).includes('prove'), 'in corso');
  assert.ok(!ids(at(D, '19:31')).includes('prove'), 'finita');
});

test('il timer acceso ha la sua, anche senza orario', () => {
  const start = at(D, '16:40');
  const { timer } = liveActivities({ missions, game: { timer: { active: true, missionId: 'libera', start, contact: 'casa' } } }, at(D, '17:00'));
  assert.deepEqual(timer, { id: 'libera', title: 'Riordinare la scrivania', c: 'casa', mins: 20, since: start / 1000 });
  const t2 = liveActivities({ missions, game: { timer: { active: true, missionId: 'prove', start: at(D, '18:02') } } }, at(D, '18:10')).timer;
  assert.equal(t2.start, at(D, '18:00') / 1000, 'con orario porta anche inizio e fine');
  assert.equal(liveActivities({ missions, game: { timer: { active: false, missionId: 'libera' } } }, at(D, '17:00')).timer, null);
});
