// Storyline seguite e missione della giornata (grill-me con Pol del 25/12/2026, core/follow.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { storyAsk, toggleFollow, followed, buildToday, togglePick } from '../core/index.js';

const DAY = '2026-01-21', at = hm => Date.parse(`${DAY}T${hm}:00+01:00`);
const M = (id, x = {}) => ({ id, title: id, contact: 'studio', type: 'secondaria', mins: 30, energy: 2, status: 'open', createdAt: 1, ...x });
const base = (x = {}) => ({ missions: { a: M('a', { story: 'Disco' }), b: M('b', { story: 'Disco', prereqId: 'a' }), c: M('c', { story: 'Regno', contact: 'lavoro' }), n: M('n', { story: 'Regno', need: { when: '18:00-23:00' } }), d: M('d', { story: 'Pista' }), e: M('e', { story: 'Torta' }), z: M('z') }, log: {}, places: {}, days: {}, ...x, game: { follow: { stories: ['Disco', 'Regno'] }, ...x.game } });

test('Missione di oggi: le prime 3 storyline per data, solo con quello che oggi si può fare (seguite tolte, 26/12)', () => {
  const ask = storyAsk(base(), at('09:00'));
  assert.deepEqual(ask.map(s => [s.name, s.ids]), [['Disco', ['a']], ['Pista', ['d']], ['Regno', ['c', 'n']]]);
  const s = base(); s.missions.e.due = '2026-01-25';
  assert.deepEqual(storyAsk(s, at('09:00')).map(x => x.name), ['Torta', 'Disco', 'Pista'], 'prima la data più vicina');
  assert.deepEqual(storyAsk({ ...base(), game: {} }, at('09:00')).map(x => x.name), ['Disco', 'Pista', 'Regno'], 'le seguite non contano');
});
test('a posto se scelta, pescata o lavorata; una pescata di altro non basta', () => {
  const now = at('10:00');
  assert.equal(storyAsk(base({ game: { picks: { day: DAY, ids: ['z', 'c'] } } }), now), null);
  assert.ok(storyAsk(base({ game: { picks: { day: DAY, ids: ['z'] } } }), now));
  assert.ok(storyAsk(base({ game: { picks: { day: '2026-01-20', ids: ['c'] } } }), now), 'ieri non vale');
  assert.equal(storyAsk(base({ log: { [DAY]: { entries: [{ id: 'x', t: now, kind: 'time', missionId: 'a' }] } } }), now), null);
  assert.equal(storyAsk(base({ game: { timer: { active: true, missionId: 'a', start: now } } }), now), null);
  const s = base(); s.missions.a.steps = [{ t: 'uno', done: true, doneAt: now }, { t: 'due' }];
  assert.equal(storyAsk(s, now), null, 'passo spuntato');
});
test('Segui: al massimo tre, si toglie toccando di nuovo, le finite escono da sole', () => {
  const s = base(), now = at('10:00');
  assert.deepEqual(toggleFollow(s, 'Pista', now).writes[0].data, { stories: ['Disco', 'Regno', 'Pista'] });
  assert.deepEqual(toggleFollow(s, 'Disco', now).writes[0].data, { stories: ['Regno'] });
  assert.equal(toggleFollow(base({ game: { follow: { stories: ['Disco', 'Regno', 'Pista'] } } }), 'Torta', now).full, true);
  const t = base({ game: { follow: { stories: ['Disco', 'Regno', 'Pista'] } } }); t.missions.d.status = 'done';
  assert.deepEqual(followed(t, now).map(x => x.name), ['Disco', 'Regno']);
  assert.equal(toggleFollow(t, 'Torta', now).followed, true, 'finita una, si libera il posto');
});
test('in Oggi: niente entra da solo tra il dovuto; la scelta sta in cima alle pescate, dopo le scadenze', () => {
  const now = at('10:00'), s = base({ game: { picks: { day: DAY, ids: ['z'] } } });
  assert.deepEqual(buildToday({ ...s, nowMs: now }).must, []);
  const w = togglePick(s, 'c', now).writes[0];
  const t = buildToday({ ...s, game: { ...s.game, picks: w.data }, nowMs: now });
  assert.deepEqual([t.star, t.picks, t.now.id, t.now.why.kind], ['c', ['c', 'z'], 'c', 'follow']);
  s.missions.y = M('y', { due: DAY });
  assert.equal(buildToday({ ...s, game: { ...s.game, picks: w.data }, nowMs: now }).now.id, 'y', 'le scadenze restano davanti');
});
