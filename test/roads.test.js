// Missioni rifatta (core/roads.js): strade, altre, sciolte, novità dall'ultima visita.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { roadsBoard, roadsNews, roadsSeen, shadowAt, toggleFollow, branchStrips, hotDate, looseHive } from '../core/index.js';

const DAY = 864e5, at = d => Date.parse(`${d}T10:00:00+01:00`), NOW = at('2026-01-21'); // mercoledì
const M = (id, x = {}) => ({ id, title: id, contact: 'studio', type: 'secondaria', mins: 30, status: 'open', createdAt: at('2026-01-01'), ...x });
const D = (id, day, x = {}) => M(id, { status: 'done', doneAt: at(day), ...x });
const mk = (list, x = {}) => ({ missions: Object.fromEntries(list.map(m => [m.id, m])), log: {}, ...x });

test('strade: le seguite, col punto a cui sei, le mosse fattibili e i lucchetti', () => {
  const s = mk([D('a1', '2026-01-19', { story: 'Regno' }), M('a2', { story: 'Regno' }), M('a3', { story: 'Regno', prereqId: 'a2' }), M('b1', { story: 'Pista' })], { game: { follow: { stories: ['Regno'] } } });
  const b = roadsBoard(s, NOW, ['b1', 'a2']);
  assert.deepEqual(b.roads.map(r => [r.name, r.at, r.done, r.total, r.moves, r.locked, r.idle, r.shadow]), [['Regno', 1, 1, 3, ['a2'], ['a3'], 2, -1]]);
  assert.deepEqual([b.others.length, b.later.map(x => x.name)], [0, ['Pista']], 'mai partita e senza scadenza vicina: dietro il +');
});

test('le tolte non contano come lavoro; il registro sì', () => {
  const list = [D('a1', '2026-01-05', { story: 'Regno' }), D('a2', '2026-01-20', { story: 'Regno', dropped: true }), M('a3', { story: 'Regno' })];
  const s = mk(list, { game: { follow: { stories: ['Regno'] } } });
  assert.equal(roadsBoard(s, NOW).roads[0].idle, 7);
  s.log = { '2026-01-20': { entries: [{ id: 'x', t: NOW - DAY, kind: 'time', missionId: 'a3', contact: 'studio', xp: 5 }] } };
  assert.equal(roadsBoard(s, NOW).roads[0].idle, 1);
});

test('dove dovresti essere: a passo costante fino alla missione che scade, mai oltre', () => {
  const l = [M('a'), M('b'), M('c'), M('d'), M('e', { due: '2026-01-31' }), M('f')];
  assert.equal(shadowAt(l, at('2026-01-01')), 0);
  assert.equal(shadowAt(l, at('2026-01-16')), 2);
  assert.equal(shadowAt(l, at('2026-03-01')), 4, 'scaduta: resta sulla missione che scade');
  assert.equal(shadowAt([M('a'), M('b')], NOW), -1, 'senza scadenza non c\'è');
});

test('solo un appuntamento rimasto: sparisce, e torna se nasce altro da fare', () => {
  const s = mk([D('a1', '2026-01-10', { story: 'Festa' }), M('a2', { story: 'Festa', type: 'evento', when: '2026-01-25T21:00' })]);
  let b = roadsBoard(s, NOW);
  assert.deepEqual([...b.others, ...b.later], []);
  s.missions.a3 = M('a3', { story: 'Festa' });
  b = roadsBoard(s, NOW);
  assert.deepEqual(b.others.map(x => x.name), ['Festa']);
});

test('le altre: partite o in scadenza entro 7 giorni; le mai partite dietro il +', () => {
  const s = mk([M('a', { story: 'Vicina', due: '2026-01-28' }), M('b', { story: 'Lontana', due: '2026-01-29' }), D('c1', '2026-01-02', { story: 'Partita' }), M('c2', { story: 'Partita' }), M('d', { story: 'Tardi', due: '2026-01-10' })]);
  const b = roadsBoard(s, NOW);
  assert.deepEqual([b.others.map(x => x.name), b.later.map(x => x.name)], [['Partita', 'Tardi', 'Vicina'], ['Lontana']]);
});

test('finita: la strada piena resta fino a domenica, con tre proposte; scelta la prossima si libera il posto', () => {
  const s = mk([D('a', '2026-01-20', { story: 'Regno' }), D('v', '2026-01-18', { story: 'Vecchia' }), M('b', { story: 'Uno' }), M('c', { story: 'Due' }), M('d', { story: 'Tre' }), M('e', { story: 'Quattro' })], { game: { follow: { stories: ['Regno', 'Vecchia'] } } });
  const b = roadsBoard(s, NOW);
  assert.deepEqual([b.roads.map(r => [r.name, r.finished]), b.next.length], [[['Regno', true]], 3], 'la settimana scorsa è già in archivio');
  assert.equal(roadsBoard(s, at('2026-01-26')).roads.length, 0, 'da lunedì non c\'è più');
  s.game.follow = toggleFollow(s, 'Uno', NOW).writes[0].data;
  s.missions.n = M('n', { story: 'Regno' });
  const c = roadsBoard(s, NOW);
  assert.deepEqual([c.roads.map(r => r.name), c.others.map(r => r.name)], [['Uno'], ['Regno']], 'una missione nuova la riapre tra le altre');
});

test('sciolte: per durata, solo quelle senza storyline e fattibili adesso', () => {
  const s = mk([M('a', { mins: 10 }), M('b', { mins: 30 }), M('c', { mins: 60 }), M('d', { mins: 5, story: 'X' }), M('e', { mins: 5 })]);
  assert.deepEqual(roadsBoard(s, NOW, ['c', 'a', 'b', 'd']).loose, [['a'], ['b'], ['c']]);
});

test('novità: la chiusa scivola tra le fatte, il Lad salta, il lucchetto salta una volta sola', () => {
  const s = mk([M('a1', { story: 'Regno' }), M('a2', { story: 'Regno', prereqId: 'a1' }), M('a3', { story: 'Regno', prereqId: 'a2' })], { game: { follow: { stories: ['Regno'] } } });
  const before = roadsBoard(s, NOW).roads, seen = roadsSeen(before, s.missions);
  assert.deepEqual(roadsNews(before, null, s.missions), {}, 'la prima volta fermo');
  Object.assign(s.missions.a1, { status: 'done', doneAt: NOW });
  const now = roadsBoard(s, NOW).roads;
  assert.deepEqual(roadsNews(now, seen, s.missions), { Regno: { walk: 1, closed: ['a1'], freed: ['a2'] } });
  assert.deepEqual(roadsNews(now, roadsSeen(now, s.missions), s.missions), {});
});

test('archivio: rami a strisce, fatte nel loro ramo, impellenti solo per data, sciolte per contatto', () => {
  const s = mk([
    M('mq', { story: 'Regno', main: true, boss: true }),
    M('t1', { story: 'Regno', to: 'mq', tappa: true }),
    M('b1', { story: 'Regno', to: 't1', status: 'done', doneAt: NOW - 5e6 }),
    M('b2', { story: 'Regno', to: 't1', due: '2026-12-27' }),
    M('c1', { story: 'Regno', to: 'mq' }),
    M('old', { story: 'Regno', status: 'done', doneAt: NOW - 9e6 }),
    M('l1', { contact: 'casa' }), M('l2', { contact: 'studio', due: '2027-03-01' })
  ]);
  const b = branchStrips(s.missions, 'Regno', '2026-12-26');
  assert.equal(b.main, 'mq');
  assert.deepEqual(b.done, ['old'], 'senza ramo sta davanti alla main quest');
  assert.deepEqual(b.strips.find(x => x.head === 't1'), { head: 't1', done: ['b1'], open: ['b2', 't1'] });
  assert.ok(b.strips.some(x => x.head === 'c1'));
  assert.equal(hotDate(s.missions.b2, '2026-12-26'), '2026-12-27');
  assert.equal(hotDate(s.missions.l2, '2026-12-26'), null);
  assert.deepEqual(looseHive(s.missions).map(g => g.c), ['studio', 'casa']);
});
