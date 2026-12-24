import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { progress } from '../core/index.js';

// Sul Mac i dati privati stanno accanto al codice; dove non ci sono (solo repository pubblico) questi test si saltano.
const beside = new URL('../../dati', import.meta.url).pathname;
const dir = process.env.LIFELAD_DATI ?? (existsSync(beside) ? beside : undefined);
const docs = name => Object.fromEntries(
  readFileSync(join(dir, 'collezioni', `${name}.jsonl`), 'utf8').split('\n').filter(Boolean)
    .map(line => JSON.parse(line)).map(d => [d.id, d.data])
);

test('matches stato.json from the private data', { skip: !dir || !existsSync(join(dir ?? '', 'stato.json')) }, () => {
  const s = JSON.parse(readFileSync(join(dir, 'stato.json'), 'utf8'));
  const p = progress(docs('log'), s.riferimento_oggi, docs('spend'));
  assert.equal(p.total, s.xp_totali);
  assert.equal(p.credits, s.crediti);
  assert.equal(p.spent, s.xp_spesi);
  assert.equal(p.today, s.xp_oggi);
  assert.equal(p.streak, s.streak_attuale);
  assert.equal(p.bestStreak, s.streak_migliore);
  assert.deepEqual(p.activeDays, s.giorni_attivi);
  assert.equal(p.week.start, s.xp_settimana_corrente.dal);
  assert.equal(p.week.total, s.xp_settimana_corrente.totale);
  // Dal passaggio (22/12) i contatti hanno i nomi nuovi e i livelli la curva nuova (regole §1 e §6): si confrontano col nucleo nuovo.
  const entries = Object.values(docs('log')).flatMap(d => d.entries || []);
  const lv = contactLevels(entries);
  for (const [c, x] of Object.entries(s.contatti)) {
    assert.deepEqual([lv[c].xp, lv[c].level, lv[c].inLevel, lv[c].toNext], [x.xp, x.livello, x.xp_nel_livello, x.xp_per_il_prossimo], c);
  }
});

import { contactLevels, buildToday } from '../core/index.js';

test('buildToday runs on the real data', { skip: !dir || !existsSync(join(dir ?? '', 'stato.json')) }, () => {
  const withId = o => Object.fromEntries(Object.entries(o).map(([id, d]) => [id, { ...d, id }]));
  const t = buildToday({ missions: withId(docs('missions')), log: docs('log'), game: docs('game'), weeks: docs('weeks'), places: docs('places'), nowMs: Date.parse('2026-12-21T10:30:00+01:00') });
  assert.ok(t.now && t.items.every(i => i.id || i.hint), 'there is something to do now, every row has an id');
  assert.ok(t.items.length > 0);
  assert.equal(t.contacts.length, 8);
});
