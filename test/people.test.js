// Persone (review del 24/12/2026, core/people.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { peopleIndex, personCard, peopleList, autoKey } from '../core/index.js';

const DAY = '2026-12-24';
const NOW = Date.parse(`${DAY}T11:00:00+01:00`);
const network = {
  mamma: { name: 'Mamma', aka: ['Ma', 'Maria'], closeness: 1, role: 'Maria', contacts: ['lavoro'] },
  teo: { name: 'Teo', aka: ['Te', 'Teodoro Verdi'], closeness: 1 },
  lia: { name: 'Lia', fullName: 'Lia Neri', closeness: 2, links: [{ who: 'Bo', how: 'suona con lui' }] },
  bo: { name: 'Bo', closeness: 2 },
  gym: { name: 'Palestra', kind: 'luogo', closeness: 3 }
};
const M = (id, extra) => ({ id, title: id, contact: 'studio', type: 'secondaria', status: 'open', ...extra });
const missions = {
  a: M('a', { people: 'Te, Zed' }),
  b: M('b', { people: 'Teo', status: 'done', doneAt: Date.parse('2026-12-20T18:00:00+01:00') }),
  c: M('c', { people: 'Ma', contact: 'lavoro', story: 'Casa', due: '2026-12-26' }),
  d: M('d', { people: 'Bo, Lia Neri', story: 'EP' }),
  e: M('e', { people: 'Lia e Bo', story: 'EP' }),
  ev: M('ev', { type: 'evento', when: '2026-12-28T15:00', people: 'Bo' }),
  f: M('f', { people: 'Ugo' })
};

test('alias e nome completo portano alla stessa scheda', () => {
  const idx = peopleIndex(network, missions);
  assert.equal(idx.find('ma'), 'mamma');
  assert.equal(idx.find('Te'), 'teo');
  assert.equal(idx.find('Teodoro Verdi'), 'teo');
  assert.deepEqual(idx.byMission.d, ['bo', 'lia']);
  assert.deepEqual(idx.byMission.a, ['teo', autoKey('Zed')]);
});

test('chi non ha una scheda ne ha una automatica', () => {
  const c = personCard(autoKey('Ugo'), { missions, network }, NOW, DAY);
  assert.equal(c.name, 'Ugo');
  assert.equal(c.card, false);
  assert.deepEqual(c.open, ['f']);
});

test('la scheda: aperte, impegni, storyline, ultima volta, spesso con, legami', () => {
  const a = personCard('bo', { missions, network, log: {} }, NOW, DAY);
  assert.deepEqual(a.open, ['d', 'e']);
  assert.deepEqual(a.events, ['ev']);
  assert.deepEqual(a.stories, ['EP']);
  assert.deepEqual(a.often, [], 'due missioni ancora da fare non sono "spesso"');
  const j = personCard('lia', { missions, network }, NOW, DAY);
  assert.deepEqual(j.links, [{ key: 'bo', name: 'Bo', how: 'suona con lui' }]);
  const r = personCard('teo', { missions, network }, NOW, DAY);
  assert.equal(r.last.missionId, 'b');
  assert.deepEqual(r.open, ['a']);
  assert.equal(r.past[0].id, 'b');
  const p = personCard('mamma', { missions, network }, NOW, DAY);
  assert.deepEqual(p.areas, ['lavoro']);
});

test("l'elenco: per vicinanza, senza i luoghi, con le cose aperte", () => {
  const list = peopleList({ missions, network }, DAY);
  assert.ok(!list.some(p => p.key === 'gym'));
  assert.deepEqual(list.slice(0, 2).map(p => p.key).sort(), ['mamma', 'teo'], 'prima la cerchia stretta');
  assert.equal(list.find(p => p.key === 'bo').open, 2);
  assert.equal(list.find(p => p.name === 'Ugo').closeness, null);
});

test('posti: chi ci vedi, cosa ci hai fatto, posti in comune nella scheda della persona', async () => {
  const { placeStory } = await import('../core/index.js');
  const places = { bar: { id: 'bar', name: 'Bar Centrale', people: 'Te' }, sala: { id: 'sala', name: 'Sala prove' } };
  const ms = {
    ...missions,
    p1: M('p1', { placeId: 'sala', people: 'Bo', status: 'done', doneAt: Date.parse('2026-12-21T20:00:00+01:00') }),
    p2: M('p2', { placeId: 'sala', people: 'Lia' })
  };
  const st = placeStory(places.sala, { missions: ms, network }, NOW);
  assert.deepEqual(st.people.map(p => p.name).sort(), ['Bo', 'Lia']);
  assert.deepEqual(st.done, ['p1']);
  assert.equal(st.last.missionId, 'p1');
  assert.deepEqual(placeStory(places.bar, { missions: ms, network }, NOW).people.map(p => p.key), ['teo']);
  const teo = personCard('teo', { missions: ms, network, places }, NOW, DAY);
  assert.deepEqual(teo.places, [{ id: 'bar', name: 'Bar Centrale' }]);
  const bo = personCard('bo', { missions: ms, network, places }, NOW, DAY);
  assert.deepEqual(bo.places, [{ id: 'sala', name: 'Sala prove' }]);
});

test('gruppi: uno solo a testa, il più personale; famiglia per nuclei, prima il più vicino', async () => {
  const { peopleGroups } = await import('../core/index.js');
  const L = (...x) => x.map(([who, how]) => ({ who, how }));
  const net = {
    pa: { name: 'Pa', closeness: 1, contacts: ['lavoro', 'persone'], links: L(['Lea', 'figlia'], ['Ivo', 'fratello']) },
    lea: { name: 'Lea', closeness: 1, group: 'famiglia' },
    ivo: { name: 'Ivo', links: L(['Pa', 'fratello'], ['Eva', 'moglie']) }, eva: { name: 'Eva', links: L(['Ivo', 'marito']) },
    max: { name: 'Max', links: L(['Pa', 'fratello']) },
    dj: { name: 'Dj', contacts: ['studio'] }, amica: { name: 'Mia', contacts: ['persone', 'studio'] }, ditta: { name: 'Ditta', kind: 'org', contacts: ['soldi'] }, gym: { name: 'Palestra', kind: 'luogo' }
  };
  const g = Object.fromEntries(peopleGroups({ network: net, missions: {} }, DAY).map(x => [x.id, x.rows.map(r => r.map(p => p.name))]));
  assert.deepEqual(g.famiglia, [['Pa', 'Lea'], ['Eva', 'Ivo'], ['Max']]);
  assert.deepEqual([g.amici, g.musica, g.lavoro], [[['Mia']], [['Dj']], [['Ditta']]]);
});

test('spesso con: solo un trend vero, a giorni e non a missioni', () => {
  const at = d => Date.parse(`2026-12-${d}T18:00:00+01:00`);
  const done = (id, d, people) => [id, M(id, { people, status: 'done', doneAt: at(d) })];
  const often = (rows, net = {}) => personCard('io', { missions: Object.fromEntries(rows), network: { io: { name: 'Io', ...net }, bo: { name: 'Bo' } } }, NOW, DAY).often.map(x => [x.name, x.n]);
  const three = [done('1', '02', 'Io, Bo'), done('2', '05', 'Io, Bo'), done('3', '09', 'Io, Bo, Ugo')];
  assert.deepEqual(often(three), [['Bo', 3]], 'Ugo una volta sola: fuori');
  assert.deepEqual(often([done('1', '02', 'Io, Bo'), done('2', '02', 'Io, Bo'), done('3', '02', 'Io, Bo')]), [], 'tre cose lo stesso giorno sono un giorno');
  assert.deepEqual(often(three.map(([id, m]) => [id, { ...m, dropped: true }])), [], 'quelle tolte non contano');
  assert.deepEqual(often(three, { links: [{ who: 'Bo', how: 'fratello' }] }), [], 'già nei legami');
  const crowd = 'Io, A, B, C, D, E';
  assert.deepEqual(often([done('1', '02', crowd), done('2', '05', crowd), done('3', '09', crowd)]), [], 'tutti uguali: non spicca nessuno');
});

test('fatte insieme: solo chiuse, la più recente prima, gli impegni nel loro giorno', () => {
  const at = x => Date.parse(`${x}+01:00`);
  const ms = {
    v: M('v', { people: 'Te', status: 'done', doneAt: at('2026-12-02T12:00:00') }),
    n: M('n', { people: 'Te', status: 'done', doneAt: at('2026-12-20T01:00:00') }),
    e: M('e', { people: 'Te', type: 'evento', when: '2026-11-30T20:00', status: 'done', doneAt: at('2026-12-21T10:00:00') }),
    x: M('x', { people: 'Te', status: 'done', dropped: true, doneAt: at('2026-12-21T10:00:00') }),
    o: M('o', { people: 'Te' }), z: M('z', { people: 'Bo', status: 'done', doneAt: at('2026-12-20T12:00:00') })
  };
  assert.deepEqual(personCard('teo', { missions: ms, network }, NOW, DAY).past, [{ id: 'n', day: '2026-12-19' }, { id: 'v', day: '2026-12-02' }, { id: 'e', day: '2026-11-30' }]);
});
