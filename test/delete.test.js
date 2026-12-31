// Elimina (31/12/2026): una missione inserita per sbaglio sparisce con le sue voci, e Annulla rimette tutto. Missioni inventate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deleteMission, canDelete, undoWrites, removeEntry, applyW } from '../core/index.js';

const T0 = Date.parse('2026-12-26T11:00:00+01:00'), DAY = '2026-12-26';
const M = (id, o = {}) => ({ id, title: id, contact: 'studio', story: 'Disco di Mario', type: 'secondaria', mins: 30, status: 'open', steps: [], createdAt: 1, ...o });
const S = (list, log = {}, game = {}) => ({ missions: Object.fromEntries(list.map(m => [m.id, m])), log, game, places: {}, days: {}, pantry: {} });
const E = (id, missionId, o = {}) => ({ id, t: T0, kind: 'time', contact: 'studio', xp: 5, mins: 15, label: id, missionId, ...o });
const back = (s, r) => applyW(applyW(s, r.writes), undoWrites(applyW(s, r.writes), r.undo));

test('la missione sparisce con le sue voci di tutti i giorni; le altre restano; Annulla rimette tutto', () => {
  const s = S([M('a', { status: 'done', doneAt: T0 }), M('b')], {
    '2026-12-25': { id: '2026-12-25', entries: [E('e0', 'a')] },
    [DAY]: { id: DAY, entries: [E('e1', 'a', { kind: 'mission', xp: 20, t: T0 - 1000 }), E('e2', 'b')] }
  });
  const r = deleteMission(s, 'a', T0), out = applyW(s, r.writes);
  assert.equal(out.missions.a, undefined);
  assert.equal(out.log['2026-12-25'], undefined);
  assert.deepEqual(out.log[DAY].entries.map(e => e.id), ['e2']);
  assert.equal(r.summary.xp, -25);
  assert.deepEqual(back(s, r), s);
});

test('chi portava a lei porta dove portava lei, e il timer si ferma', () => {
  const s = S([M('pub', { main: true }), M('mix', { to: 'pub' }), M('take', { to: 'mix' }), M('x', { prereqId: 'mix' })], {}, { timer: { id: 'timer', active: true, missionId: 'mix', start: T0 } });
  const r = deleteMission(s, 'mix', T0), out = applyW(s, r.writes);
  assert.equal(out.missions.take.to, 'pub');
  assert.equal(out.missions.x.prereqId, '');
  assert.equal(out.game.timer.active, false);
  assert.deepEqual(back(s, r).missions, s.missions);
  assert.equal(back(s, r).game.timer.active, true);
});

test('ultimo ramo aperto di una tappa: si chiude; ramo unico: no', () => {
  const list = [M('pub', { main: true }), M('t', { to: 'pub', tappa: true }), M('k1', { to: 't', status: 'done', doneAt: T0 }), M('k2', { to: 't' })];
  const s = S(list, { [DAY]: { id: DAY, entries: [E('e1', 'k2'), E('e2', 'k1')] } });
  const r = deleteMission(s, 'k2', T0), out = applyW(s, r.writes);
  assert.equal(out.missions.t.status, 'done');
  assert.deepEqual(out.log[DAY].entries.map(e => e.tag || e.id), ['e2', 'branch']);
  const b = back(s, r);
  assert.deepEqual(b.missions, s.missions);
  assert.deepEqual(b.log[DAY].entries.map(e => e.id).sort(), ['e1', 'e2']);
  const one = S([list[0], list[1], list[3]]);
  assert.equal(applyW(one, deleteMission(one, 'k2', T0).writes).missions.t.status, 'open');
});

test('da Google Calendar o da un promemoria non si elimina: tornerebbe da sola', () => {
  assert.equal(canDelete(M('a', { gcal: 'g1' })), false);
  assert.equal(canDelete(M('a', { reminder: 'r1' })), false);
  assert.equal(canDelete(M('a')), true);
});

test('un blocco di tempo si toglie da solo, la missione non cambia', () => {
  const s = S([M('a', { status: 'done', doneAt: T0 })], { [DAY]: { id: DAY, entries: [E('e1', 'a'), E('e2', 'a', { kind: 'mission' })] } });
  const r = removeEntry(s, DAY, 'e1'), out = applyW(s, r.writes);
  assert.deepEqual(out.log[DAY].entries.map(e => e.id), ['e2']);
  assert.equal(out.missions.a.status, 'done');
  assert.deepEqual(back(s, r).log[DAY].entries.map(e => e.id).sort(), ['e1', 'e2']);
});
