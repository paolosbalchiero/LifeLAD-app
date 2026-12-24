// Agenda nuova (review del 24/12): giorni che scorrono e "per il giorno". Missioni inventate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { agendaDays, moveMission, unplanMission, rankNext } from '../core/index.js';

const DAY = '2026-12-24';
const NOW = Date.parse(`${DAY}T11:00:00+01:00`);
const M = (id, extra = {}) => ({ id, title: id.toUpperCase(), contact: 'studio', type: 'secondaria', mins: 30, energy: 2, status: 'open', ...extra });
const missions = {
  ev: M('ev', { type: 'evento', when: `${DAY}T15:00`, mins: 60 }),
  due: M('due', { due: '2026-12-26' }),
  plan: M('plan', { plan: '2026-12-25' }),
  carried: M('carried', { plan: '2026-12-22' }),
  late: M('late', { due: '2026-12-21' }),
  done: M('done', { status: 'done', doneAt: Date.parse('2026-12-23T18:00:00+01:00') })
};
const log = { '2026-12-23': { entries: [{ id: 'e1', t: Date.parse('2026-12-23T18:00:00+01:00'), kind: 'mission', missionId: 'done', contact: 'studio', xp: 20 }, { id: 'e2', t: Date.parse('2026-12-23T17:00:00+01:00'), kind: 'time', contact: 'studio', mins: 45, xp: 15 }] } };

test('i giorni: impegni, scadenze, messe nel giorno, passato con quello che hai fatto', () => {
  const a = agendaDays({ missions, log }, NOW, { back: 3, ahead: 3 });
  const by = Object.fromEntries(a.days.map(d => [d.day, d]));
  assert.equal(a.today, DAY);
  assert.deepEqual(by[DAY].events.map(e => e.id), ['ev']);
  assert.deepEqual(by[DAY].planned, [{ id: 'carried', from: '2026-12-22', at: '' }], 'non fatta: torna oggi');
  assert.deepEqual(by['2026-12-25'].planned, [{ id: 'plan', from: null, at: '' }]);
  assert.deepEqual(by['2026-12-26'].dues, ['due']);
  assert.deepEqual(by['2026-12-21'].late, ['late']);
  assert.deepEqual(by['2026-12-23'].closed.map(c => c.id), ['done']);
  assert.deepEqual(by['2026-12-23'].mins, { studio: 45 });
  assert.equal(by['2026-12-23'].xp, 35);
  assert.equal(by['2026-12-27'].empty, true);
});

test('mettere e togliere una missione da un giorno', () => {
  const r = moveMission({ missions }, 'plan', { day: '2026-12-28' });
  assert.equal(r.writes[0].data.plan, '2026-12-28');
  assert.equal(unplanMission({ missions }, 'plan').writes[0].data.plan, '');
  assert.equal(moveMission({ missions }, 'due', { day: 'non una data' }), null);
});

test('messa in oggi o non fatta ieri: sale come le scadenze di oggi', () => {
  const r = rankNext({ missions, day: DAY, nowMs: NOW, nowMin: 660 });
  const c = r.find(x => x.id === 'carried');
  assert.equal(c.level, 2);
  assert.deepEqual(c.why, { kind: 'plan', from: '2026-12-22' });
  assert.equal(r.find(x => x.id === 'plan'), undefined, 'messa domani: oggi non si propone');
});
