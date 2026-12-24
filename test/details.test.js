import test from 'node:test';
import assert from 'node:assert/strict';
import { trophyView, monthView, dayLog, dailyStories, buildToday, quarterMission, quarterDone, newQuarterMission, togglePick, undoWrites, combRows } from '../core/index.js';

const at = (d, h = '12:00') => Date.parse(`${d}T${h}:00+01:00`);
const D = '2026-01-20', NOW = at(D);
const close = (d, id, xp = 20) => ({ id: `e${d}${id}`, t: at(d), kind: 'mission', missionId: id, contact: 'studio', xp, label: id });
const day = n => `2026-01-${String(n).padStart(2, '0')}`;
const logOf = list => { const o = {}; for (const [d, id, xp] of list) (o[d] ??= { id: d, entries: [] }).entries.push(close(d, id, xp)); return o; };
const M = (id, x = {}) => ({ id, title: id, status: 'open', type: 'storia', contact: 'studio', createdAt: 1, ...x });

test('esagoni: le righe fanno sempre il totale', () => { for (const n of [1, 2, 5, 7, 8, 10, 12, 23, 30, 50]) assert.equal(combRows(n).reduce((a, b) => a + b), n); });

test('serie: pieni quelli di adesso, contorno fino al record, tocco sul giorno', () => {
  const log = logOf([...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => [day(n), 'a']), [day(18), 'a'], [day(19), 'a'], [day(20), 'a']]);
  const v = trophyView({ log, missions: {} }, D, 'streak30');
  assert.deepEqual([v.n, v.of, v.record, v.done], [3, 30, 9, false]);
  assert.deepEqual(v.fills.map(f => f.day), [day(18), day(19), day(20)]);
  const w = trophyView({ log, missions: {} }, D, 'streak7');
  assert.deepEqual([w.done, w.n, w.day, w.fills[0].day], [true, 7, day(7), day(1)]);
});
test('sì o no: un esagono solo, vuoto porta alla missione', () => {
  const missions = { e3: M('e3', { story: 'EP', prereqId: 'x' }), x: M('x', { story: 'EP' }) };
  const v = trophyView({ log: {}, missions }, D, 'ep');
  assert.deepEqual([v.of, v.n, v.next], [1, 0, 'x'], 'bloccata: la prossima della storyline');
});
test('mese: quanto hai fatto, giorni uniti, futuro', () => {
  const m = monthView(logOf([[day(5), 'a', 20], [day(6), 'a', 100], [day(8), 'a', 300]]), D);
  const c = n => m.cells[n - 1];
  assert.deepEqual([c(5).lv, c(6).lv, c(8).lv, c(7).lv], [1, 2, 3, 0]);
  assert.deepEqual([c(5).rk, c(6).lk, c(6).rk, c(8).lk], [true, true, false, false]);
  assert.equal(m.pad, 3, '1 gennaio 2026 è giovedì');
  assert.ok(c(21).future && !m.next && !m.prev);
  assert.equal(dayLog(logOf([[day(5), 'a', 20], [day(5), 'b', 5]]), day(5)).xp, 25);
});
test('una missione al giorno per la storyline con una fine; toccata, per oggi basta', () => {
  const seasons = { s: { id: 's', start: '2026-01-01', end: '2026-01-31', goals: [{ title: 'EP chiuso', missionId: 'fine' }, { title: 'Sonno stabile', story: 'Sonno' }] } };
  const missions = { fine: M('fine', { story: 'EP', prereqId: 'a' }), a: M('a', { story: 'EP', type: 'free' }), b: M('b', { story: 'EP', type: 'free' }), z: M('z') };
  assert.deepEqual(dailyStories({ seasons, missions, log: {} }, D), ['EP']);
  const t1 = buildToday({ missions, log: {}, seasons, nowMs: NOW });
  assert.equal(missions[t1.now.id].story, 'EP');
  assert.equal(t1.now.why.kind, 'daily');
  assert.equal(t1.ranked.filter(r => r.why?.kind === 'daily').length, 1);
  const log = logOf([[D, 'a']]);
  assert.deepEqual(dailyStories({ seasons, missions, log }, D), []);
});
test('pescate: il dovuto resta visibile e davanti, le altre sono quelle scelte da Pol', () => {
  const missions = { due: M('due', { due: D }), presto: M('presto', { due: day(22) }), p: M('p', { type: 'free' }), z: M('z'), q: M('q', { type: 'free' }) };
  const t1 = buildToday({ missions, log: {}, game: { picks: { day: D, ids: ['p', 'q'] } }, nowMs: NOW });
  assert.equal(t1.now.id, 'due');
  assert.deepEqual(t1.must.map(x => x.id), ['presto']);
  assert.deepEqual(t1.picks, ['p', 'q']);
  const t2 = buildToday({ missions: { p: missions.p, z: missions.z }, log: {}, game: { picks: { day: D, ids: ['p'] } }, nowMs: NOW });
  assert.equal(t2.now.id, 'p', 'senza dovuto comincia da quella pescata');
  assert.deepEqual(buildToday({ missions, log: {}, game: { picks: { day: day(19), ids: ['p'] } }, nowMs: NOW }).picks, [], 'ieri non vale');
});
test('pescare una missione rinviata la riporta a oggi, annulla rimette il rinvio', () => {
  const st = { missions: { p: M('p', { plan: day(25), planAt: 'cena' }) }, game: {}, log: {}, days: {} };
  const r = togglePick(st, 'p', NOW);
  assert.equal(r.writes.find(w => w.coll === 'missions').data.plan, undefined);
  const back = undoWrites(st, r.undo);
  assert.equal(back.find(w => w.coll === 'missions').data.plan, day(25));
  assert.equal(back.find(w => w.id === 'picks').op, 'delete');
});
test('quartiere: missione nuova, poi vale come visto quando è chiusa', () => {
  const n = newQuarterMission('LAGO BLU', 'Andare a Lago Blu', 12, NOW), missions = { [n.id]: { id: n.id, ...n.data } };
  assert.equal(quarterMission(missions, 'LAGO BLU').id, n.id);
  assert.deepEqual(quarterDone(missions), []);
  missions[n.id].status = 'done';
  assert.deepEqual(quarterDone(missions), ['LAGO BLU']);
});
