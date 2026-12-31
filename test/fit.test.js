import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { planMove, fitOptions, applyFit, applyW, slotOf, slotClock } from '../core/index.js';

const network = { peach: { name: 'Peach', closeness: 1 }, mario: { name: 'Mario', closeness: 2 }, bowser: { name: 'Bowser', closeness: 3 } };
// [id, e = impegno | w = lavoro con un'ora, giorno, ora, minuti, persone]
const build = rows => ({ network, log: {}, game: {}, missions: Object.fromEntries(rows.map(([id, k, day, at, mins, people = '']) => [id, {
  id, title: id, contact: 'casa', status: 'open', steps: [], links: [], mins, people,
  ...(k === 'e' ? { type: 'evento', when: `${day}T${at}` } : { type: 'secondaria', plan: day, planAt: at })
}])) });
const span = m => { const s = slotOf(m); return s && `${slotClock(s.start)}-${slotClock(s.end)}`; };

for (const c of JSON.parse(readFileSync(new URL('../core/cases/fit.json', import.meta.url), 'utf8'))) test(`spostare: ${c.name}`, () => {
  const state = build(c.missions), [id, day, at] = c.move;
  const p = planMove(state, id, { day, at });
  assert.equal(!!p.ask, c.ask);
  if (c.ends) assert.deepEqual(p.ends.map(e => `${e.k} ${slotClock(e.end)}`), c.ends);
  if (c.a) assert.equal(span(p.state.missions[id]), c.a);
  if (c.ask) return;
  const f = fitOptions(p.state, id, p.before);
  assert.equal(f?.options[0].k ?? null, c.best);
  if (c.options) assert.deepEqual(f.options.map(o => o.k), c.options);
  if (!c.after) return;
  const r = applyFit(state, p.base, f.options[0]), done = applyW(state, r.writes);
  for (const [k, v] of Object.entries(c.after)) assert.equal(span(done.missions[k]), v, k);
  for (const [k, v] of Object.entries(c.plan || {})) assert.equal(done.missions[k].plan, v, k);
  // un solo Annulla rimette tutto com'era
  for (const [k, was] of Object.entries(r.undo.missions)) { const { id: _, ...m } = state.missions[k]; assert.deepEqual(was, m); }
  assert.deepEqual(Object.keys(r.undo.missions).sort(), [...new Set(r.writes.map(w => w.id))].sort());
});

test("togliere l'ora: la cosa resta da fare quel giorno", () => {
  const state = build([['a', 'w', '2026-05-03', '10:00', 60], ['b', 'e', '2026-05-04', '18:30', 30]]);
  const p = planMove(state, 'a', { day: '2026-05-04', at: '18:00' }), f = fitOptions(p.state, 'a', p.before);
  const m = applyW(state, applyFit(state, p.base, f.options.find(o => o.k === 'drop')).writes).missions.b;
  assert.deepEqual([m.status, m.type, m.when, m.plan, m.planAt, m.mins], ['open', 'secondaria', '', '2026-05-04', '', 30]);
});

test('la fine scelta a mano vale', () => {
  const state = build([['a', 'e', '2026-05-04', '11:00', 240]]);
  const p = planMove(state, 'a', { day: '2026-05-04', at: '16:00', mins: 45 });
  assert.equal(p.ask, false);
  assert.equal(span(p.state.missions.a), '16:00-16:45');
});
