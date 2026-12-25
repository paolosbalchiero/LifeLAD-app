import test from 'node:test';
import assert from 'node:assert/strict';
import { parseHealth, mergeHealth, workoutKind, workoutCounts, creditWorkout, trend, yearTrend, monthTrend, usualBed, trainedDays, agendaDays, addDays } from '../core/index.js';

const DAY = '2026-01-07'; // mercoledì
const NOW = Date.parse('2026-01-07T20:00:00+01:00');
const gym = { id: 'g', title: 'Allenamento', contact: 'salute', repeat: 'weekly', times: 3, runs: [], mins: 60, type: 'secondaria', status: 'open' };
const base = (over = {}) => ({ missions: { g: gym }, log: {}, game: {}, days: {}, ...over });
const apply = (s, writes) => { const n = structuredClone(s); for (const w of writes) (n[w.coll] ??= {})[w.id] = { ...w.data, id: w.id }; return n; };
const credit = (s, days) => { let xp = 0; for (let i = 0; i < 20; i++) { const r = creditWorkout(s, days, NOW, () => .5); if (!r) return { s, xp, i }; s = apply(s, r.writes); xp += r.close?.summary.xp || 0; } throw new Error('non finisce'); };

test('allenamenti: nomi in italiano e in inglese, camminate mai, bici da 30 minuti', () => {
  assert.deepEqual(['Camminata', 'Walking', 'Ciclismo', 'Cycling', 'Corsa', 'Nuoto', 'TraditionalStrengthTraining', 'Yoga'].map(workoutKind), ['walk', 'walk', 'bike', 'bike', 'run', 'swim', 'gym', 'other']);
  assert.deepEqual([{ k: 'walk', min: 90 }, { k: 'bike', min: 29 }, { k: 'bike', min: 30 }, { k: 'gym', min: 10 }].map(workoutCounts), [false, false, true, true]);
});
test('dal file al giorno: ripassarlo non raddoppia e non perde il segno di visto', () => {
  const p = parseHealth('W|Corsa|2026-01-06T18:00|2026-01-06T18:40\nW|Camminata|2026-01-06T10:00|2026-01-06T10:20');
  const a = mergeHealth({}, p, DAY)[0].data;
  assert.deepEqual(a.workouts, [{ at: '10:00', k: 'walk', min: 20 }, { at: '18:00', k: 'run', min: 40 }]);
  a.workouts[1].seen = true;
  assert.equal(mergeHealth({ '2026-01-06': { id: '2026-01-06', ...a } }, p, DAY).length, 0);
});
test("l'allenamento chiude una volta della settimana, all'ora in cui finisce, una volta sola", () => {
  const s0 = base({ days: { '2026-01-06': { workouts: [{ at: '18:00', k: 'run', min: 40 }, { at: '20:00', k: 'gym', min: 30 }] } } });
  const { s, xp } = credit(s0, ['2026-01-06']);
  assert.equal(xp, 40);
  assert.equal(s.missions.g.runs.length, 1);
  assert.equal(s.missions.g.runs[0], Date.parse('2026-01-06T18:40:00+01:00'));
  assert.equal(s.log['2026-01-06'].entries.filter(e => e.kind === 'mission').length, 1);
  // Tolta la chiusura, il file riletto non la rimette.
  assert.equal(credit({ ...s, missions: { g: gym }, log: {} }, ['2026-01-06']).xp, 0);
});
test('già segnato a mano quel giorno, solo camminate o settimana piena: niente XP', () => {
  const run = { at: '18:00', k: 'run', min: 40 }, hand = Date.parse('2026-01-06T12:00:00+01:00');
  assert.equal(credit(base({ missions: { g: { ...gym, runs: [hand], lastDone: '2026-01-06' } }, days: { '2026-01-06': { workouts: [run] } } }), ['2026-01-06']).xp, 0);
  assert.equal(credit(base({ days: { '2026-01-06': { workouts: [{ at: '10:00', k: 'walk', min: 99 }] } } }), ['2026-01-06']).xp, 0);
  assert.equal(credit(base({ missions: { g: { ...gym, times: 1, runs: [hand - 864e5], lastDone: '2026-01-05' } }, days: { '2026-01-06': { workouts: [run] } } }), ['2026-01-06']).xp, 0);
  assert.equal(credit(base({ missions: {}, days: { '2026-01-06': { workouts: [run] } } }), ['2026-01-06']).xp, 0);
});
test('andamento: 28 giorni, ora del letto oltre mezzanotte, confronto solo con abbastanza giorni', () => {
  const days = {};
  for (let i = 0; i < 28; i++) days[addDays(DAY, -i)] = { steps: 6000, sleepH: 7 };
  for (let i = 28; i < 40; i++) days[addDays(DAY, -i)] = { steps: 4000 };
  for (let i = 28; i < 32; i++) days[addDays(DAY, -i)].sleepH = 5;
  const x = trend(base({ days }), DAY);
  assert.equal(x.rows.length, 28);
  assert.equal(x.rows.at(-1).day, DAY);
  assert.deepEqual(x.body.vs, { was: 4000, dir: 1 });
  assert.equal(x.sleep.vs, null, 'quattro notti sole non fanno un confronto');
  assert.equal(x.energy.avg, null);
  assert.equal(usualBed([{ bed: '23:30' }, { bed: '00:30' }, { bed: '01:00' }]), '00:30');
  assert.equal(usualBed([{}]), null);
});
test('allenamento: Watch e missione chiusa a mano contano un giorno solo; anno per settimane', () => {
  const s = base({ days: { '2026-01-06': { workouts: [{ at: '18:00', k: 'gym', min: 40 }] } }, log: {
    '2026-01-06': { entries: [{ id: 'a', t: Date.parse('2026-01-06T18:40:00+01:00'), kind: 'mission', missionId: 'g', contact: 'salute', xp: 40 }] },
    '2026-01-05': { entries: [{ id: 'b', t: Date.parse('2026-01-05T18:40:00+01:00'), kind: 'mission', missionId: 'g', contact: 'salute', xp: 40 }] } } });
  assert.deepEqual([...trainedDays(s)].sort(), ['2026-01-05', '2026-01-06']);
  const x = trend(s, DAY);
  assert.deepEqual([x.train.n, x.train.goal, x.train.weeks.length], [2, 3, 4]);
  assert.deepEqual(x.train.kinds, [{ k: 'gym', n: 1 }]);
  const y = yearTrend(s, DAY, 'train');
  assert.deepEqual([y.weeks.length, y.weeks.at(-1).n, y.n], [52, 2, 2]);
});
test('Agenda: i segni del giorno solo nei passati e oggi; la chiusura del Watch non si ripete', () => {
  const s = base({ days: { '2026-01-06': { steps: 5000, workouts: [{ at: '10:00', k: 'walk', min: 20 }, { at: '18:00', k: 'run', min: 40 }] } } });
  const done = credit(s, ['2026-01-06']).s;
  const d = agendaDays(done, NOW).days.find(x => x.day === '2026-01-06');
  assert.equal(d.body.steps, 5000);
  assert.deepEqual(d.workouts.map(w => w.k), ['walk']);
  assert.equal(d.empty, false);
  assert.equal(agendaDays(done, NOW).days.find(x => x.day === '2026-01-08').body, null);
});
test("storico dell'anno: un mese per riga, dal più recente, senza i mesi vuoti", () => {
  const days = { '2026-01-05': { sleepH: 8, bed: '01:00', wake: '09:00' }, '2026-01-06': { sleepH: 6, bed: '02:00', wake: '08:00', steps: 4000, restHR: 60 }, '2025-11-10': { sleepH: 5 }, '2025-01-10': { sleepH: 9 } };
  const m = monthTrend(base({ days }), DAY, 'sleep');
  assert.deepEqual(m.map(x => [x.ym, x.n, x.v]), [['2026-01', 2, 7], ['2025-11', 1, 5]]);
  assert.deepEqual(monthTrend(base({ days }), DAY, 'body'), [{ ym: '2026-01', n: 1, v: 4000, bed: null, mood: null, hr: 60 }]);
  const w = base({ days: { '2026-01-06': { workouts: [{ at: '18:00', k: 'run', min: 40 }] }, '2026-01-05': { workouts: [{ at: '10:00', k: 'walk', min: 40 }] } } });
  assert.deepEqual(monthTrend(w, DAY, 'train'), [{ ym: '2026-01', n: 1, v: 1, kinds: [{ k: 'run', n: 1 }] }]);
});
