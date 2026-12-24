// Gerarchia di Adesso e Poi (grill-me con Pol del 24/12/2026, core/next.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rankNext, pickThen, energyCap, nextStep, buildToday, LEVEL } from '../core/index.js';

const DAY = '2026-12-24';
const at = hm => Date.parse(`${DAY}T${hm}:00+01:00`);
const min = hm => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
const M = (id, extra = {}) => ({ id, title: id.toUpperCase(), contact: 'studio', type: 'secondaria', mins: 30, energy: 2, status: 'open', ...extra });
const rank = (missions, hm = '11:00', o = {}) => rankNext({ missions, day: DAY, nowMs: at(hm), nowMin: min(hm), ...o });
const ids = r => r.map(x => x.id);

test('prima il tempo: impegno, oggi, fuori posto, domani, principale, settimana, peso', () => {
  const missions = {
    big: M('big', { type: 'storia' }),
    small: M('small', { type: 'free', mins: 15, energy: 1 }),
    week: M('week', { story: 'EP' }),
    wk: M('wk', { story: 'EP' }),
    main: M('main'),
    tom: M('tom', { type: 'free', due: '2026-12-25' }),
    late: M('late', { type: 'free', due: '2026-12-20' }),
    today: M('today', { type: 'free', due: DAY }),
    prep: M('prep', { type: 'free' }),
    ev: M('ev', { type: 'evento', when: `${DAY}T15:00`, prereqId: 'prep' })
  };
  const r = rank(missions, '11:00', { offIds: ['late'], mainId: 'main', weekStoryId: 'wk' });
  assert.deepEqual(ids(r).slice(0, 6), ['prep', 'today', 'late', 'tom', 'main', 'wk']);
  assert.deepEqual(r.slice(0, 7).map(x => x.level), [1, 2, 3, 4, 5, 6, 6]);
  assert.equal(r.find(x => x.id === 'week').level, LEVEL.week, 'tutta la storyline della settimana');
  assert.deepEqual(ids(r).slice(-2), ['big', 'small'], 'il peso decide solo alla fine');
  assert.equal(r[0].why.event, 'ev');
});

test("l'impegno già iniziato non fa più passare avanti il suo prerequisito", () => {
  const missions = { prep: M('prep'), ev: M('ev', { type: 'evento', when: `${DAY}T10:00`, prereqId: 'prep' }) };
  assert.equal(rank(missions, '11:00')[0].level, LEVEL.rest);
});

test('fuori: chiuse, bloccate, in attesa, eventi, emergenze, non serve più', () => {
  const missions = {
    ok: M('ok'),
    done: M('done', { status: 'done', doneAt: at('09:00') }),
    blocked: M('blocked', { prereqId: 'ok' }),
    wait: M('wait', { steps: [{ t: 'Aspettare la risposta di Bowser', done: false }] }),
    sos: M('sos', { sos: true }),
    gone: M('gone', { dropped: true }),
    ev: M('ev', { type: 'evento', when: `${DAY}T20:00` })
  };
  assert.deepEqual(ids(rank(missions)), ['ok']);
});

test('energia: le urgenze restano, il resto deve stare nella tua energia', () => {
  const missions = {
    heavy: M('heavy', { type: 'storia', energy: 3 }),
    mid: M('mid', { energy: 2 }),
    light: M('light', { type: 'free', energy: 1 }),
    heavyDue: M('heavyDue', { energy: 3, due: DAY })
  };
  assert.deepEqual(ids(rank(missions, '11:00')), ['heavyDue', 'heavy', 'mid', 'light']);
  assert.deepEqual(ids(rank(missions, '11:00', { energy: 2 })), ['heavyDue', 'mid', 'light'], 'energia bassa: niente energia 3');
  assert.deepEqual(ids(rank(missions, '22:30')), ['heavyDue', 'light'], 'dopo le 22 solo leggere');
  assert.deepEqual(ids(rank(missions, '01:30')), ['heavyDue', 'light'], 'prima delle 5 è ancora sera');
  assert.equal(energyCap({ energy: 4, nowMin: min('11:00') }), 3);
});

test('la principale della sera non esce per energia', () => {
  const missions = { main: M('main', { energy: 3 }) };
  assert.deepEqual(ids(rank(missions, '22:30', { mainId: 'main' })), ['main']);
});

test('Poi: agganciate ad Adesso solo per spareggiare dentro lo stesso livello', () => {
  const missions = {
    now: M('now', { people: 'Peach', ctx: ['pc'] }),
    due: M('due', { due: DAY }),
    manu: M('manu', { people: 'Peach' }),
    other: M('other')
  };
  const ranked = rank(missions);
  const then = pickThen({ ranked, missions, now: { id: 'now' } });
  assert.deepEqual(ids(then), ['due', 'manu', 'other'], 'la scadenza resta prima anche senza aggancio');
  assert.deepEqual(then[1].link, { kind: 'people', value: 'Peach' });
  assert.equal(then[1].combo, 2);
  assert.equal(then[0].link, null);
});

test('Poi: fuori dalle urgenze al massimo una per storyline, Adesso non conta', () => {
  const missions = {
    now: M('now', { story: 'EP', type: 'storia' }),
    ep1: M('ep1', { story: 'EP', type: 'storia' }),
    ep2: M('ep2', { story: 'EP', type: 'storia' }),
    epDue: M('epDue', { story: 'EP', due: DAY }),
    live: M('live', { story: 'Live' }),
    casa: M('casa', { type: 'free' })
  };
  const then = pickThen({ ranked: rank(missions), missions, now: { id: 'now' } });
  assert.deepEqual(ids(then), ['epDue', 'live', 'casa'], "dopo la scadenza dell'EP niente altro EP non urgente");
});

test('Poi: la coda di Claude viene prima e ha il suo motivo', () => {
  const missions = { a: M('a', { due: DAY }), b: M('b'), q: M('q') };
  const then = pickThen({ ranked: rank(missions), missions, now: { id: 'a' }, queue: ['q'] });
  assert.deepEqual(ids(then), ['q', 'b']);
  assert.equal(then[0].why.kind, 'queue');
});

test('il prossimo passo: il primo non fatto, ma non se è una attesa', () => {
  assert.deepEqual(nextStep({ steps: [{ t: 'A', done: true }, { t: 'B', done: false, min: 5 }] }), { i: 1, t: 'B', min: 5 });
  assert.equal(nextStep({ steps: [{ t: 'Aspettare la risposta', done: false }] }), null);
  assert.equal(nextStep({}), null);
});

test('buildToday: Adesso dalla gerarchia, poi coda e scelte di Pol sopra', () => {
  const missions = {
    big: M('big', { type: 'storia' }),
    today: M('today', { type: 'free', due: DAY }),
    late: M('late', { due: '2026-12-22' }),
    q: M('q')
  };
  const t = buildToday({ missions, log: {}, game: {}, nowMs: at('11:00') });
  assert.equal(t.now.id, 'today');
  assert.equal(t.now.why.kind, 'today');
  assert.deepEqual(ids(t.then).slice(0, 2), ['late', 'big']);
  const q = buildToday({ missions, log: {}, game: { queue: { day: DAY, ids: ['q'] } }, nowMs: at('11:00') });
  assert.equal(q.now.id, 'q', 'la coda detta a Claude vince sulle scadenze');
  assert.equal(q.then[0].id, 'today');
  const low = buildToday({ missions: { ...missions, today: { ...missions.today, status: 'done', doneAt: at('10:00') }, late: { ...missions.late, status: 'done', doneAt: at('10:00') }, q: { ...missions.q, energy: 1 }, big: { ...missions.big, energy: 3 } }, log: {}, game: {}, days: { [DAY]: { energy: 1 } }, nowMs: at('11:00') });
  assert.equal(low.now.id, 'q', "con poca energia dal check-in la missione pesante non è Adesso");
});
