// "Cosa mangio adesso" (Pol, 28/12/2026): quando compare, cosa propone, e la dispensa che scende e torna su. Dati inventati.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cookView, chooseDish, closeMission, undoWrites, reopenMission, removeEntry, applyW, reminders, rankNext, runsOut } from '../core/index.js';
import { planWrites, situation } from '../tools/mattina.mjs';
globalThis.localStorage ??= { getItem: () => null, setItem() {} };
globalThis.document ??= { documentElement: {} };
const { qtyText, cookCard } = await import('../ui/cook.js');

const D = '2027-01-12', at = (hm, d = D) => Date.parse(`${d}T${hm}:00+01:00`);
const P = (id, qty, x = {}) => ({ id, name: id, qty, unit: 'g', where: 'dispensa', ...x });
const dish = (id, ing, x = {}) => ({ id, t: `Piatto ${id}`, ico: 'pot', mins: 25, ing, steps: ['Acqua sul fuoco', 'Condire'], ...x });
const state = (over = {}) => ({
  log: {}, days: { [D]: { id: D, steps: 10, meals: [{ t: '09:00', what: 'Latte' }] } }, places: {}, weeks: {}, missions: {},
  pantry: { riso: P('riso', 500, { size: 1000 }), burro: P('burro', 15, { size: 200, where: 'frigo' }), funghi: P('funghi', 3, { unit: 'pezzi' }), uova: P('uova', 0) },
  game: { cook: { on: true }, menu: { day: D, dishes: [dish('zuppa', [{ p: 'funghi', q: 2 }]), dish('frittata', [{ p: 'uova', q: 2 }]), dish('risotto', [{ p: 'riso', q: 90 }, { p: 'burro', q: 15 }]), dish('panino', [{ p: 'riso', q: 50 }], { for: 'lunch' })] } }, ...over
});
const ids = v => v?.dishes.map(d => d.id);

test('only before lunch and dinner, only what the pantry allows, leftovers first', () => {
  const s = state();
  assert.deepEqual(ids(cookView(s, at('19:00'))), ['risotto', 'zuppa']);
  assert.deepEqual(ids(cookView(s, at('12:30'))), ['risotto', 'zuppa', 'panino']);
  for (const h of ['11:59', '14:30', '18:59', '22:00']) assert.equal(cookView(s, at(h)), null, h);
  assert.equal(cookView(s, at('19:30')).dishes[0].soon, 1);
});
test('off, another day, skipped, or eating out: nothing', () => {
  const s = state(), t = at('19:30');
  assert.equal(cookView({ ...s, game: { menu: s.game.menu } }, t), null);
  assert.equal(cookView(s, at('19:30', '2027-01-13')), null);
  assert.equal(cookView(s, t, ['dinner']), null);
  const ev = (when, mins) => ({ ...s, missions: { e: { id: 'e', title: 'Cena da Peach', type: 'evento', status: 'open', when: `${D}T${when}`, mins } } });
  assert.equal(cookView(ev('20:00', 120), t), null);
  assert.ok(cookView(ev('18:00', 90), t));
  assert.ok(cookView(ev('13:00', 60), t));
});
test('a broken menu does not throw', () => {
  for (const menu of [{ day: D }, { day: D, dishes: [{}] }, { day: D, dishes: [{ id: 'x', t: 'X' }] }]) assert.equal(cookView(state({ game: { cook: { on: true }, menu } }), at('19:30')), null);
});
const run = (s, r) => applyW(s, r.writes);
test('dish → mission → done: pantry goes down, meal is logged, Undo and Reopen put it back', () => {
  const s0 = state(), t = at('19:30'), c = chooseDish(s0, 'risotto', t), s1 = run(s0, c), id = c.summary.id;
  assert.deepEqual([s1.missions[id].contact, s1.missions[id].steps.length, s1.missions[id].cook.ing[1].soon], ['salute', 2, true]);
  assert.equal(cookView(s1, t), null, 'scelto: la scheda sparisce');
  assert.equal(s1.pantry.riso.qty, 500, 'finché non è fatta la dispensa non cambia');
  const r = closeMission(s1, id, at('20:10')), s2 = run(s1, r);
  assert.deepEqual([s2.pantry.riso.qty, s2.pantry.burro.qty, r.summary.close], [410, 0, 10]);
  assert.deepEqual(s2.days[D].meals.at(-1), { t: '20:10', what: 'Piatto risotto', missionId: id });
  const same = s => assert.deepEqual([s.pantry, s.days, s.missions[id].status, s.missions[id].cook.used], [s1.pantry, s1.days, 'open', undefined]);
  same(run(s2, { writes: undoWrites(s2, r.undo) }));
  const o = reopenMission(s2, id, at('20:20')), s3 = run(s2, o);
  same(s3);
  assert.equal(run(s3, { writes: undoWrites(s3, o.undo) }).pantry.riso.qty, 410);
  same(run(s2, removeEntry(s2, D, s2.log[D].entries.find(e => e.kind === 'mission').id)));
  assert.deepEqual(run(s1, { writes: undoWrites(s1, c.undo) }).missions, {});
});
test('the pantry never goes below zero, and reopening gives back only what was taken', () => {
  const c = chooseDish(state(), 'risotto', at('19:30')), s1 = run(state(), c), id = c.summary.id;
  s1.pantry = { ...s1.pantry, burro: { ...s1.pantry.burro, qty: 5 } };
  const s2 = run(s1, closeMission(s1, id, at('20:10')));
  assert.equal(s2.pantry.burro.qty, 0);
  assert.equal(run(s2, reopenMission(s2, id, at('20:20'))).pantry.burro.qty, 5);
});
test('no day yet: the day is created and Undo removes it', () => {
  const c = chooseDish(state({ days: {} }), 'zuppa', at('19:30')), s1 = run(state({ days: {} }), c), r = closeMission(s1, c.summary.id, at('20:00')), s2 = run(s1, r);
  assert.equal(s2.days[D].meals.length, 1);
  assert.deepEqual(run(s2, { writes: undoWrites(s2, r.undo) }).days, {});
});
test('a dish not cooked is not suggested the day after', () => {
  const s = run(state(), chooseDish(state(), 'zuppa', at('19:30')));
  const rank = d => rankNext({ missions: s.missions, day: d, nowMs: at('12:00', d), nowMin: 720 }).length;
  assert.deepEqual([rank(D), rank('2027-01-13')], [1, 0]);
});
test('reminders when the card appears', () => {
  const r = reminders(state(), at('08:00')).filter(x => x.kind === 'meal');
  assert.deepEqual(r.map(x => [x.id, x.at]), [['meal-lunch', at('12:00')], ['meal-dinner', at('19:00')]]);
});
test('morning script: writes the menu only if on and possible', () => {
  const s = state(), now = at('08:15'), good = dish('zuppa', [{ p: 'funghi', q: 2 }]);
  const errs = (dishes, st = s) => planWrites(st, { checked: { calendar: 0, mail: 0 }, dishes }, now).errors.join(' ');
  assert.equal(planWrites(s, { checked: { calendar: 0, mail: 0 }, dishes: [good] }, now).writes.find(w => w.id === 'menu').data.dishes[0].t, 'Piatto zuppa');
  assert.match(errs([dish('x', [{ p: 'drago', q: 1 }])]), /drago non è in dispensa/);
  assert.match(errs([dish('x', [{ p: 'funghi', q: 9 }])]), /non si può fare/);
  assert.match(errs([{ ...good, ico: 'zz', steps: [] }]), /icona.*passi/);
  assert.match(errs([good, good]), /stesso id/);
  const off = { ...s, game: {} };
  assert.match(errs([good], off), /spento/);
  assert.ok(!planWrites(off, { checked: { calendar: 0, mail: 0 } }, now).writes.some(w => w.id === 'menu'));
  assert.equal(situation(off, now).cook, undefined);
  assert.deepEqual(situation(s, now).cook.pantry.map(p => [p.id, p.soon]), [['riso', false], ['burro', true], ['funghi', false]]);
});
test('quantities and text', () => {
  assert.deepEqual([qtyText(90, 'g'), qtyText(2, 'pezzi'), qtyText(0.5, 'barattolo'), qtyText(1.5, 'pz'), qtyText(0.3, 'l')], ['90 g', '2', '½', '1½', '0,3 l']);
  assert.ok(runsOut({ qty: 1, expiry: '2027-01-14' }, D) && !runsOut({ qty: 1, expiry: '2027-02-14' }, D) && !runsOut({ qty: 0, expiry: D }, D));
  assert.ok(!cookCard({ ...cookView(state(), at('19:30')), dishes: [{ id: '"><i>', t: '<img>', mins: 5, soon: 0 }] }).includes('<img>'));
});
