import test from 'node:test';
import assert from 'node:assert/strict';
import { nightMissing, skipNight, saveMood, parseHealth, mergeHealth, chooseNight, saveNight, saveEnergy, nightsView } from '../core/index.js';

const file = [
  'S|Core|2026-01-05T01:10|2026-01-05T08:00',
  'S|A letto|2026-01-06T00:30|2026-01-06T09:30',
  'S|Principale|2026-01-06T01:00|2026-01-06T04:00', 'S|REM|2026-01-06T04:00|2026-01-06T05:00',
  'S|Sveglio|2026-01-06T05:00|2026-01-06T05:20', 'S|Profondo|2026-01-06T05:20|2026-01-06T09:00',
  'S|Principale|2026-01-06T03:00|2026-01-06T04:30', // la stessa notte vista da un'altra fonte non si somma
  'S|Principale|2026-01-06T15:00|2026-01-06T15:40', // pisolino
  'S|Principale|2026-01-06T23:50|2026-01-07T07:50',
  'P|8.123|2026-01-06T00:00', 'P|11177 passi|2026-01-05T00:00', 'P|300|2026-01-07T00:00', 'K|812,4 kcal|2026-01-05T00:00', 'R|63|2026-01-06T00:00', 'riga rotta', ''
].join('\n');

test('notte: dal primo sonno al risveglio, sveglio escluso, fonti doppie non sommate, pisolino fuori', () => {
  const d = parseHealth(file);
  assert.deepEqual(d['2026-01-06'].night, { bed: '01:00', wake: '09:00', sleepH: 7.7 });
  assert.deepEqual(d['2026-01-07'].night, { bed: '23:50', wake: '07:50', sleepH: 8 });
  assert.equal(d['2026-01-05'].night, undefined, 'la prima può essere tagliata');
  assert.equal(d['2026-01-05'].steps, 11177);
  assert.equal(d['2026-01-05'].activeKcal, 812);
});
test('numeri con il punto delle migliaia o con la virgola', () => {
  const d = parseHealth('P|11.177|2026-01-05T00:00\nP|1.234.567|2026-01-04T00:00\nK|812.4|2026-01-05T00:00\nK|1.046,3 kcal|2026-01-03T00:00\nP|1,234|2026-01-02T00:00');
  assert.equal(d['2026-01-05'].steps, 11177);
  assert.equal(d['2026-01-04'].steps, 1234567);
  assert.equal(d['2026-01-05'].activeKcal, 812);
  assert.equal(d['2026-01-03'].activeKcal, 1046);
  assert.equal(d['2026-01-02'].steps, 1234);
});
test('unione: simili vale il Watch, diversi si chiede, quello deciso da Pol non si tocca, oggi niente passi', () => {
  const night = { bed: '01:00', wake: '09:00', sleepH: 7.7 }, day = '2026-01-06';
  const of = prev => mergeHealth({ [day]: { id: day, energy: 4, ...prev } }, { [day]: { night, steps: 500 } }, day)[0]?.data;
  assert.deepEqual(of({}), { energy: 4, ...night, src: 'watch' });
  assert.equal(of({ bed: '01:20', wake: '09:10', sleepH: 7.8 }).src, 'watch');
  const ask = of({ bed: '04:00', wake: '09:00', sleepH: 5 });
  assert.deepEqual([ask.bed, ask.watch], ['04:00', night]);
  assert.equal(of({ bed: '04:00', wake: '09:00', sleepH: 5, src: 'me' }), undefined);
  assert.equal(mergeHealth({}, { '2026-01-05': { steps: 900 } }, day)[0].data.steps, 900);
  assert.equal(mergeHealth({ '2026-01-05': { id: '2026-01-05', steps: 900 } }, { '2026-01-05': { steps: 900 } }, day).length, 0, 'ripassare lo stesso file non scrive');
});
test('scelta tra Watch e Pol, notte a mano ed energia, con annulla', () => {
  const day = '2026-01-06', st = { days: { [day]: { id: day, bed: '04:00', wake: '09:00', watch: { bed: '01:00', wake: '09:00', sleepH: 7.7 } } } };
  assert.deepEqual(chooseNight(st, day, 'watch').writes[0].data, { bed: '01:00', wake: '09:00', sleepH: 7.7, src: 'watch' });
  assert.deepEqual(chooseNight(st, day, 'me').writes[0].data, { bed: '04:00', wake: '09:00', src: 'me' });
  const n = saveNight(st, day, { bed: '23:30', wake: '07:00' });
  assert.equal(n.writes[0].data.sleepH, 7.5);
  assert.equal(n.undo.days[day].bed, '04:00');
  assert.equal(saveEnergy(st, day, 4).writes[0].data.energy, 4);
});
test("l'obiettivo del sonno si vede solo dal giorno in cui parte", () => {
  const me = { sleep: { bed: '01:00', from: '2026-01-06' } }, days = { '2026-01-05': { bed: '03:00', wake: '10:00' }, '2026-01-06': { bed: '03:00', wake: '10:00' }, '2026-01-07': { bed: '23:50', wake: '08:00' } };
  assert.deepEqual(nightsView(days, '2026-01-07', me, 3).map(x => [x.late, x.goal]), [[false, 60], [true, 60], [false, null]]);
});
test('la prima notte vale se il file ha dati di almeno due ore prima', () => {
  const night = 'S|Core|2026-01-05T03:17|2026-01-05T12:00';
  assert.equal(parseHealth(`P|900|2026-01-05T00:11\n${night}\nS|Core|2026-01-06T02:00|2026-01-06T09:00`)['2026-01-05'].night.bed, '03:17');
  assert.equal(parseHealth(`P|900|2026-01-05T02:00\n${night}\nS|Core|2026-01-06T02:00|2026-01-06T09:00`)['2026-01-05'].night, undefined);
});
test('la riga della notte: sparisce se la notte c\'è o se la salti; energia e umore non la toccano', () => {
  const day = '2026-01-06', st = { days: {} };
  assert.equal(nightMissing(undefined), true);
  assert.equal(nightMissing(saveEnergy(st, day, 3).writes[0].data), true);
  assert.equal(nightMissing(saveMood(st, day, 5).writes[0].data), true);
  assert.equal(nightMissing(skipNight(st, day).writes[0].data), false);
  assert.equal(nightMissing({ sleepH: 7 }), false);
});
