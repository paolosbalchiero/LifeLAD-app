import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planDay, walkMinutes, distanceKm, comboXp } from '../core/index.js';

const DAY = '2026-12-21';
const home = { lat: 45.45, lon: 9.17 };
const places = {
  studio: { lat: 45.462, lon: 9.17 },
  shop: { lat: 45.4655, lon: 9.17 },
  far: { lat: 45.53, lon: 9.17 }
};
const mk = list => Object.fromEntries(list.map(m => [m.id, { status: 'open', energy: 2, ...m }]));
const plan = (list, extra = {}) => planDay({ missions: mk(list), day: DAY, nowMin: 580, nowMs: Date.parse(`${DAY}T09:40:00+01:00`), places, home, ...extra });
const of = (items, kind, parent) => items.filter(i => i.kind === kind && (!parent || i.parent === parent));

test('walk minutes from distance', () => {
  assert.equal(walkMinutes(distanceKm(home, places.studio)), 25);
  assert.equal(walkMinutes(distanceKm(places.studio, places.shop)), 10);
});

test('walk only for sessions outside home', () => {
  const placed = plan([{ id: 's1', type: 'storia', contact: 'studio', energy: 3, mins: 60, placeId: 'studio' }]);
  const main = placed.find(i => i.id === 's1');
  assert.deepEqual(of(placed, 'walk', 's1').map(w => [w.start, w.end]), [[main.start - 25, main.start]]);
  const fuori = plan([{ id: 's2', type: 'storia', contact: 'palco', energy: 3, mins: 60, ctx: ['fuori'] }]);
  assert.equal(of(fuori, 'walk', 's2')[0].end - of(fuori, 'walk', 's2')[0].start, 20);
  const atHome = plan([{ id: 's3', type: 'storia', contact: 'studio', energy: 3, mins: 60 }]);
  assert.equal(of(atHome, 'walk').length, 0);
  const tooFar = plan([{ id: 's4', type: 'storia', contact: 'studio', energy: 3, mins: 60, placeId: 'far' }]);
  assert.equal(of(tooFar, 'walk').length, 0);
});

test('up to two quick session missions during a long session, else the content hint', () => {
  const long = plan([
    { id: 's1', type: 'storia', contact: 'studio', energy: 3, mins: 60 },
    { id: 'q1', type: 'free', ctx: ['session'], mins: 10 },
    { id: 'q2', type: 'free', ctx: ['session'], mins: 5 },
    { id: 'q3', type: 'free', ctx: ['session'], mins: 5 }
  ]);
  const s1 = long.find(i => i.id === 's1');
  assert.deepEqual(of(long, 'during', 's1').map(i => [i.id, i.start - s1.start, i.end - s1.start]), [['q1', 15, 25], ['q2', 25, 30]]);
  const short = plan([{ id: 's2', type: 'secondaria', contact: 'studio', energy: 3, mins: 45 }, { id: 'q1', type: 'free', ctx: ['session'], mins: 10 }]);
  assert.equal(of(short, 'during', 's2').length, 1);
  const none = plan([{ id: 's3', type: 'storia', contact: 'live', energy: 3, mins: 60 }]);
  assert.equal(of(none, 'during', 's3')[0].hint, 'contenuto');
});

test('a pause after every long mission, XP only once a day', () => {
  const items = plan([
    { id: 'a', type: 'secondaria', contact: 'banca', energy: 3, mins: 45 },
    { id: 'b', type: 'secondaria', contact: 'agenzia', energy: 3, mins: 60 },
    { id: 'c', type: 'secondaria', contact: 'crew', energy: 3, mins: 30 }
  ]);
  const pauses = of(items, 'pause');
  assert.deepEqual(pauses.map(p => p.parent).sort(), ['a', 'b']);
  assert.deepEqual(pauses.map(p => p.xp).sort(), [false, true]);
  const done = plan([{ id: 'a', type: 'secondaria', contact: 'banca', energy: 3, mins: 45 }], { hintsDone: ['pausa'] });
  assert.equal(of(done, 'pause')[0].xp, false);
});

test('chains: same person up to three, up to 45 minutes each, with combo positions', () => {
  const items = plan([
    { id: 'm', type: 'storia', contact: 'crew', energy: 3, mins: 30, people: 'Mario' },
    { id: 'x1', type: 'secondaria', contact: 'safehouse', energy: 1, mins: 40, people: 'Mario' },
    { id: 'x2', type: 'secondaria', contact: 'safehouse', energy: 1, mins: 30, people: 'Mario e Toad' },
    { id: 'x3', type: 'secondaria', contact: 'safehouse', energy: 1, mins: 50, people: 'Mario' },
    { id: 'x4', type: 'secondaria', contact: 'safehouse', energy: 1, mins: 20, people: 'Mario' },
    { id: 'x5', type: 'secondaria', contact: 'safehouse', energy: 1, mins: 10, people: 'Mario' }
  ]);
  const chain = of(items, 'chain', 'm');
  assert.deepEqual(chain.map(c => [c.id, c.link.kind, c.link.value, c.combo]), [['x1', 'people', 'Mario', 2], ['x2', 'people', 'Mario', 3], ['x4', 'people', 'Mario', 4]]);
  const m = items.find(i => i.id === 'm');
  assert.equal(chain[0].start, m.end);
});

test('chains: person beats place beats context; weak links stop at two and 25 minutes', () => {
  const items = plan([
    { id: 'm', type: 'storia', contact: 'banca', energy: 3, mins: 30, placeId: 'studio', ctx: ['pc'], people: 'Daisy' },
    { id: 'ctx1', type: 'free', contact: 'officina', energy: 1, mins: 15, ctx: ['pc'] },
    { id: 'near', type: 'free', contact: 'palestra', energy: 1, mins: 20, placeId: 'shop' },
    { id: 'who', type: 'free', contact: 'agenzia', energy: 1, mins: 15, people: 'Daisy' },
    { id: 'ctx2', type: 'free', contact: 'officina', energy: 1, mins: 15, ctx: ['pc'] },
    { id: 'ctx3', type: 'free', contact: 'officina', energy: 1, mins: 15, ctx: ['pc'] },
    { id: 'ctxLong', type: 'secondaria', contact: 'officina', energy: 1, mins: 30, ctx: ['pc'] }
  ]);
  const chain = of(items, 'chain', 'm');
  assert.deepEqual(chain.map(c => [c.id, c.link.kind]), [['who', 'people'], ['near', 'place']]);
  assert.equal(chain[1].link.value, 10);
  const weak = plan([
    { id: 'm', type: 'storia', contact: 'banca', energy: 3, mins: 30, ctx: ['pc'] },
    { id: 'c1', type: 'free', contact: 'officina', energy: 1, mins: 15, ctx: ['pc'] },
    { id: 'c2', type: 'free', contact: 'officina', energy: 1, mins: 15, ctx: ['pc'] },
    { id: 'c3', type: 'free', contact: 'officina', energy: 1, mins: 15, ctx: ['pc'] },
    { id: 'cl', type: 'secondaria', contact: 'officina', energy: 1, mins: 30, ctx: ['pc'] }
  ]);
  assert.deepEqual(of(weak, 'chain', 'm').map(c => c.id), ['c1', 'c2']);
});

test('combo XP grows with the position in the chain', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(comboXp), [0, 10, 20, 30, 30]);
});

test('the day is capped by minutes, chains included, not by the number of blocks', () => {
  const list = [{ id: 'm', type: 'storia', contact: 'crew', energy: 3, mins: 30, people: 'Mario' }];
  for (let i = 0; i < 30; i++) list.push({ id: `r${i}`, type: 'secondaria', contact: 'safehouse', energy: i % 3 + 1, mins: 20, people: i % 2 ? 'Mario' : 'Koopa' });
  const items = plan(list).filter(i => i.kind === 'main' || i.kind === 'chain');
  const minutes = items.reduce((s, i) => s + (i.end - i.start), 0);
  assert.ok(items.length > 9, `blocchi ${items.length}`);
  assert.ok(minutes <= 330, `minuti ${minutes}`);
});
