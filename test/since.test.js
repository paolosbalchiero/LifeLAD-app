import { test } from 'node:test';
import assert from 'node:assert/strict';
import { begunAt, startTimer, closeMission, doneOf, undoWrites, applyW } from '../core/index.js';

// Un impegno già in corso si avvia dal suo inizio (Pol, 27/12/2026).
const at = (hm, d = '2026-12-20') => Date.parse(`${d}T${hm}:00+01:00`);
const cena = { id: 'cena', title: 'Cena da Bowser', contact: 'persone', type: 'evento', when: '2026-12-20T18:45', mins: 240, status: 'open' };
const mix = { id: 'mix', title: 'Mix', contact: 'studio', type: 'secondaria', mins: 60, status: 'open', plan: '2026-12-20', planAt: '15:00' };
const base = timer => ({ missions: { cena, mix }, log: {}, game: timer ? { timer } : {}, places: {} });

test('begunAt: only once begun, also past the expected end and after midnight, never twice', () => {
  assert.equal(begunAt(cena, at('18:30')), null);
  assert.equal(begunAt(cena, at('20:10') + 25000), at('18:45'));
  assert.equal(begunAt(cena, at('00:30', '2026-12-21')), at('18:45'));
  assert.equal(begunAt(cena, at('12:00', '2026-12-21')), null, 'yesterday');
  assert.equal(begunAt({ ...cena, status: 'done' }, at('20:10')), null);
  assert.equal(begunAt(cena, at('20:10'), { active: true, missionId: 'cena', start: at('18:45') }), null);
  assert.equal(begunAt(cena, at('20:10'), { active: true, missionId: 'cena', start: at('19:30') }), at('18:45'), 'started late: can go back');
  assert.equal(begunAt(mix, at('15:20')), at('15:00'));
  assert.equal(begunAt(mix, at('16:20')), null, 'a missed plan is a normal mission again');
});

test('the timer starts from the beginning and the real length replaces the expected one', () => {
  const s = base(), r = startTimer(s, 'cena', at('20:10'), undefined, at('18:45'));
  const s2 = applyW(s, r.writes);
  assert.equal(s2.game.timer.start, at('18:45'));
  const c = closeMission(s2, 'cena', at('23:40')), s3 = applyW(s2, c.writes);
  assert.equal(s3.missions.cena.mins, 295);
  assert.deepEqual(s3.log['2026-12-20'].entries.map(e => [e.kind, e.mins, e.xp]), [['time', 295, 95], ['mission', undefined, 80]]);
  assert.deepEqual(doneOf(s3, '2026-12-20'), { blocks: [], pins: [] }, 'it is all in the appointment');
  assert.equal(applyW(s3, undoWrites(s3, c.undo)).missions.cena.mins, 240);
});

test('another timer stops where the appointment began; the same one moves back without an entry', () => {
  const s = base({ active: true, missionId: 'mix', contact: 'studio', start: at('18:00') });
  const s2 = applyW(s, startTimer(s, 'cena', at('20:10'), undefined, at('18:45')).writes);
  assert.deepEqual(s2.log['2026-12-20'].entries.map(e => [e.missionId, e.mins, e.t]), [['mix', 45, at('18:45')]]);
  const l = base({ active: true, missionId: 'cena', contact: 'persone', start: at('19:30') });
  const l2 = applyW(l, startTimer(l, 'cena', at('20:10'), undefined, at('18:45')).writes);
  assert.equal(l2.game.timer.start, at('18:45'));
  assert.deepEqual(l2.log, {});
  assert.equal(startTimer(l, 'cena', at('20:10')), null, 'a plain start does nothing');
});

test('closing with the timer running counts the whole timer, not the expected end (30/12)', () => {
  const shut = (start, end) => { const s = base({ active: true, missionId: 'cena', contact: 'persone', start }); return applyW(s, closeMission(s, 'cena', end).writes); };
  const ev = s => [s.missions.cena.when, s.missions.cena.mins];
  assert.deepEqual(ev(shut(at('18:44') + 40000, at('23:40'))), ['2026-12-20T18:44', 296], 'a minute early, past the end');
  assert.deepEqual(ev(shut(at('19:30'), at('23:40'))), ['2026-12-20T19:30', 250], 'started late');
  assert.deepEqual(ev(shut(at('19:30'), at('01:10', '2026-12-21'))), ['2026-12-20T19:30', 340], 'after midnight');
  assert.deepEqual(ev(shut(at('16:00'), at('17:00'))), ['2026-12-20T18:45', 240], 'closed before it begins: as it was');
  assert.equal(shut(at('19:30'), at('23:40')).log['2026-12-20'].entries[0].mins, 250);
  const off = base(); assert.deepEqual(ev(applyW(off, closeMission(off, 'cena', at('22:00')).writes)), ['2026-12-20T18:45', 240], 'no timer: the expected length');
});
