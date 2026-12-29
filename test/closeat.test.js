import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closeAt, retimeDone, undoWrites } from '../core/index.js';

const at = (d, hm) => Date.parse(`${d}T${hm}:00+01:00`);
const D = '2026-12-29';
const apply = (state, writes) => { const s = structuredClone(state); for (const w of writes) { s[w.coll] ??= {}; if (w.op === 'delete') delete s[w.coll][w.id]; else s[w.coll][w.id] = { ...w.data, id: w.id }; } return s; };
const base = {
  chips: { id: 'chips', title: 'Prendere le carte da Wario', type: 'free', mins: 5, status: 'open' },
  game: { id: 'game', title: 'Serata a carte da Bowser', type: 'evento', when: `${D}T21:30`, mins: 240, prereqId: 'chips', status: 'open' },
  road: { id: 'road', title: 'Comprare il vino', type: 'free', mins: 10, status: 'open', to: 'game2' },
  game2: { id: 'game2', title: 'Cena da Mario', type: 'evento', when: `${D}T20:00`, mins: 120, status: 'open' },
  solo: { id: 'solo', title: 'Lavatrice', type: 'free', mins: 15, status: 'open' }
};

test('una cosa che serve a un impegno già iniziato si chiude prima del suo inizio', () => {
  const now = at('2026-12-30', '01:10');
  assert.equal(closeAt(base, 'chips', now), at(D, '21:29'));
  assert.equal(closeAt(base, 'road', now), at(D, '19:59'), 'anche col "porta a"');
  assert.equal(closeAt(base, 'chips', at(D, '18:00')), at(D, '18:00'), 'prima dell\'impegno vale adesso');
  assert.equal(closeAt(base, 'chips', now, { live: true }), now, 'col timer acceso vale adesso');
  assert.equal(closeAt(base, 'solo', now), now);
  assert.equal(closeAt(base, 'chips', at('2027-01-02', '12:00')), at('2027-01-02', '12:00'), 'impegno di giorni fa: adesso');
  assert.equal(closeAt({ ...base, game: { ...base.game, dropped: true } }, 'chips', now), now, 'impegno saltato: adesso');
});

test('un impegno chiuso dopo la fine si segna alla fine', () => {
  assert.equal(closeAt(base, 'game2', at(D, '23:00')), at(D, '22:00'));
  assert.equal(closeAt(base, 'game2', at(D, '21:00')), at(D, '21:00'));
});

test('l\'ora di una missione chiusa si cambia dalla scheda, col suo blocco, e Annulla la rimette', () => {
  const close = at(D, '22:02');
  const s = {
    missions: { ...base, chips: { ...base.chips, status: 'done', doneAt: close }, solo: { ...base.solo, status: 'done', doneAt: at(D, '10:00') } },
    log: { [D]: { entries: [
      { id: 'tb', t: close, kind: 'time', contact: 'persone', xp: 5, mins: 15, missionId: 'chips', label: 'Prendere le carte da Wario · 15 min' },
      { id: 'mc', t: close + 1, kind: 'mission', contact: 'persone', xp: 5, missionId: 'chips', label: 'Prendere le carte da Wario' }
    ] } }
  };
  const r = retimeDone(s, 'chips', at(D, '20:45'));
  const s2 = apply(s, r.writes);
  assert.equal(s2.missions.chips.doneAt, at(D, '20:45'));
  const es = Object.fromEntries(s2.log[D].entries.map(e => [e.id, e.t]));
  assert.equal(es.mc, at(D, '20:45'));
  assert.equal(es.tb, at(D, '20:45') - 1, 'il blocco si sposta insieme');
  const s3 = apply(s2, undoWrites(s2, r.undo));
  assert.equal(s3.missions.chips.doneAt, close);
  assert.equal(s3.log[D].entries.find(e => e.id === 'mc').t, close + 1);
  assert.equal(retimeDone(s2, 'chips', at(D, '20:45')), null, 'stessa ora: niente da scrivere');
  const r2 = retimeDone(s, 'solo', at(D, '09:00'));
  assert.equal(apply(s, r2.writes).missions.solo.doneAt, at(D, '09:00'), 'senza voce cambia solo doneAt');
  assert.equal(retimeDone(s, 'road', at(D, '09:00')), null, 'aperta: niente');
});
