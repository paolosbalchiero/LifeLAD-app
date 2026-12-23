import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, parseJsonl } from '../store/index.js';
import { merge3 } from '../store/merge.js';
import { fakeGitHub, memoryStorage } from '../test-support/fake-github.js';

// Due dispositivi finti (A = Mac, B = iPhone) sullo stesso GitHub finto, ciascuno con la sua memoria.
const M = 'dati/collezioni/missions.jsonl';
const L = 'dati/collezioni/log.jsonl';
const G = 'dati/collezioni/game.jsonl';
const line = (id, data, version = 1, updatedAt = '2026-12-22T10:00:00.000Z') => JSON.stringify({ id, data, version, updatedAt });
const e = (id, xp, label = id) => ({ id, t: 1, kind: 'mission', contact: 'casa', xp, label });
const step = t => ({ t, done: false, doneAt: null });

const seed = () => ({
  [M]: line('m1', { title: 'Uno', status: 'open', steps: [step('a'), step('b'), step('c')] }) + '\n',
  [L]: line('2026-12-22', { entries: [e('x', 25), e('y', 25), e('z', 0)] }, 3) + '\n',
  [G]: line('queue', { day: '2026-12-22', ids: ['m1', 'm2'] }) + '\n'
});

let tick = 0;
const clock = () => new Date(Date.UTC(2026, 11, 22, 20, 0, tick++)).toISOString();
const device = (gh, storage = memoryStorage()) => createStore({ github: gh, storage, collections: ['missions', 'log', 'game'], now: clock });
const remote = (gh, path) => parseJsonl(gh.state.files[path] ?? '');
const labels = (gh, day) => remote(gh, L).docs.get(day)?.data.entries.map(x => x.id) ?? null;

const pair = async (files = seed()) => {
  const gh = fakeGitHub(files);
  const a = device(gh), b = device(gh);
  await a.load();
  await b.load();
  return { gh, a, b };
};

// Il caso del 23/12 alle 00:52: il treno scritto da A, poi su B (fermo a prima del treno) Kit della sera e Annulla.
const incident = async b => {
  const before = b.doc('log/2026-12-22');
  b.set('log', '2026-12-22', { entries: [...before.entries, e('kit', 6)] }, 'Kit della sera +6 XP');
  b.set('log', '2026-12-22', { entries: before.entries }, 'Annullato nel registro');
};

test('23/12, strada del conflitto: il treno resta', async () => {
  const { gh, a, b } = await pair();
  await a.set('log', '2026-12-22', { entries: [...a.doc('log/2026-12-22').entries, e('treno', 40)] }, 'Chiusa: Treno');
  gh.state.offline = true;
  await incident(b);
  await b.flush();
  gh.state.offline = false;
  const put = gh.putFile;
  const answers = [];
  gh.putFile = (...args) => put(...args).catch(err => { answers.push(err.status); throw err; });
  await b.flush(); // sha vecchio: GitHub risponde 409, lo store rilegge e unisce
  assert.deepEqual(answers, [409]);
  assert.deepEqual(labels(gh, '2026-12-22'), ['x', 'y', 'z', 'treno']);
  assert.equal(b.status.pending, 0);
});

test('23/12, strada della coda offline: il treno resta', async () => {
  const { gh, a, b } = await pair();
  await a.set('log', '2026-12-22', { entries: [...a.doc('log/2026-12-22').entries, e('treno', 40)] }, 'Chiusa: Treno');
  gh.state.offline = true;
  await incident(b);
  gh.state.offline = false;
  await b.sync(); // scarica il file nuovo e poi svuota la coda, senza nessun 409
  assert.deepEqual(labels(gh, '2026-12-22'), ['x', 'y', 'z', 'treno']);
});

test('mentre la coda aspetta, lo schermo mostra anche quello che arriva dagli altri', async () => {
  const { gh, a, b } = await pair();
  gh.state.offline = true;
  b.set('log', '2026-12-22', { entries: [...b.doc('log/2026-12-22').entries, e('kit', 6)] }, 'Kit');
  await b.flush();
  gh.state.offline = false;
  await a.set('log', '2026-12-22', { entries: [...a.doc('log/2026-12-22').entries, e('treno', 40)] }, 'Treno');
  const put = gh.putFile; // B legge ma non riesce a scrivere: la sua voce resta in coda
  gh.putFile = async () => { throw Object.assign(new Error('offline'), { status: 0 }); };
  await b.sync();
  assert.deepEqual(b.doc('log/2026-12-22').entries.map(x => x.id), ['x', 'y', 'z', 'treno', 'kit']);
  gh.putFile = put;
  await b.flush();
  assert.deepEqual(labels(gh, '2026-12-22'), ['x', 'y', 'z', 'treno', 'kit']);
});

test('voci nello stesso giorno da due dispositivi: restano tutte e due', async () => {
  const { gh, a, b } = await pair();
  await a.set('log', '2026-12-22', { entries: [...a.doc('log/2026-12-22').entries, e('da-a', 10)] }, 'A');
  await b.set('log', '2026-12-22', { entries: [...b.doc('log/2026-12-22').entries, e('da-b', 20)] }, 'B');
  assert.deepEqual(labels(gh, '2026-12-22'), ['x', 'y', 'z', 'da-a', 'da-b']);
  await a.sync();
  assert.deepEqual(a.doc('log/2026-12-22').entries.map(x => x.id), ['x', 'y', 'z', 'da-a', 'da-b']);
});

test('giorno nuovo creato da tutti e due: restano tutte e due le voci', async () => {
  const { gh, a, b } = await pair();
  await a.set('log', '2026-12-23', { entries: [e('da-a', 10)] }, 'A');
  await b.set('log', '2026-12-23', { entries: [e('da-b', 20)] }, 'B');
  assert.deepEqual(labels(gh, '2026-12-23'), ['da-a', 'da-b']);
});

test("annullare l'unica voce del giorno non cancella quella scritta dall'altro", async () => {
  const { gh, a, b } = await pair();
  gh.state.offline = true;
  b.set('log', '2026-12-23', { entries: [e('kit', 6)] }, 'Kit');
  b.remove('log', '2026-12-23', 'Annullato nel registro');
  await b.flush();
  gh.state.offline = false;
  await a.set('log', '2026-12-23', { entries: [e('treno', 40)] }, 'Treno');
  await b.flush();
  assert.deepEqual(labels(gh, '2026-12-23'), ['treno']);
});

test("annullare l'unica voce cancella il giorno se nessun altro ci ha scritto", async () => {
  const { gh, b } = await pair();
  await b.set('log', '2026-12-23', { entries: [e('kit', 6)] }, 'Kit');
  await b.remove('log', '2026-12-23', 'Annullato');
  assert.equal(labels(gh, '2026-12-23'), null);
});

test('passi diversi spuntati su due dispositivi: restano spuntati tutti e due', async () => {
  const { gh, a, b } = await pair();
  const tickStep = (s, i) => {
    const m = s.doc('missions/m1');
    return s.set('missions', 'm1', { ...m, steps: m.steps.map((x, j) => (j === i ? { ...x, done: true, doneAt: 5 } : x)) }, 'passo');
  };
  await tickStep(a, 0);
  await tickStep(b, 2);
  assert.deepEqual(remote(gh, M).docs.get('m1').data.steps.map(x => x.done), [true, false, true]);
});

test('campi diversi della stessa missione: restano tutti e due', async () => {
  const { gh, a, b } = await pair();
  await a.set('missions', 'm1', { ...a.doc('missions/m1'), title: 'Uno da A' }, 'titolo');
  await b.set('missions', 'm1', { ...b.doc('missions/m1'), due: '2026-12-30' }, 'scadenza');
  const m = remote(gh, M).docs.get('m1').data;
  assert.equal(m.title, 'Uno da A');
  assert.equal(m.due, '2026-12-30');
});

test('stesso campo cambiato su tutti e due: vince la modifica più recente', async () => {
  // B (iPhone senza rete) cambia il titolo prima; A (Mac) lo cambia dopo e salva subito.
  const { gh, a, b } = await pair();
  gh.state.offline = true;
  b.set('missions', 'm1', { ...b.doc('missions/m1'), title: 'Prima, da B' }, 'B');
  await b.flush();
  gh.state.offline = false;
  await a.set('missions', 'm1', { ...a.doc('missions/m1'), title: 'Dopo, da A' }, 'A');
  await b.flush();
  assert.equal(remote(gh, M).docs.get('m1').data.title, 'Dopo, da A');
  assert.match(gh.state.commits.at(-1).message, /conflitti: missions\/m1\.title \(tenuta quella dell'altro dispositivo\)/);

  // E al contrario: la modifica in coda è più recente di quella sul server, quindi vince lei.
  gh.state.offline = true;
  await a.sync();
  const later = { ...a.doc('missions/m1') };
  gh.state.offline = false;
  await b.sync();
  await b.set('missions', 'm1', { ...b.doc('missions/m1'), title: 'Prima di A' }, 'B');
  gh.state.offline = true;
  a.set('missions', 'm1', { ...later, title: 'Ultima, da A' }, 'A');
  await a.flush();
  gh.state.offline = false;
  await a.flush();
  assert.equal(remote(gh, M).docs.get('m1').data.title, 'Ultima, da A');
  assert.match(gh.state.commits.at(-1).message, /tenuta questa modifica/);
});

test('una missione cambiata altrove non sparisce per un Annulla vecchio', async () => {
  const { gh, a, b } = await pair();
  gh.state.offline = true;
  b.set('missions', 'm9', { title: 'Nuova', status: 'open' }, 'Nuova');
  b.remove('missions', 'm9', 'Annullata missione nuova');
  await b.flush();
  gh.state.offline = false;
  await a.set('missions', 'm9', { title: 'Nuova da A', status: 'open' }, 'A');
  await b.flush();
  assert.equal(remote(gh, M).docs.get('m9').data.title, 'Nuova da A');
});

test('coda: aggiunte e tolte dai due lati si sommano', async () => {
  const { gh, a, b } = await pair();
  await a.set('game', 'queue', { day: '2026-12-22', ids: ['m1', 'm2', 'm3'] }, 'A aggiunge m3');
  await b.set('game', 'queue', { day: '2026-12-22', ids: ['m2'] }, 'B toglie m1');
  assert.deepEqual(remote(gh, G).docs.get('queue').data.ids, ['m2', 'm3']);
});

test('modifiche vecchie già in coda, salvate senza prev, non cancellano il treno', async () => {
  const gh = fakeGitHub(seed());
  const storage = memoryStorage();
  const b = device(gh, storage);
  await b.load();
  // come le salvava la versione di prima: senza `prev`
  const saved = JSON.parse(storage.getItem('lifelad.store'));
  saved.pending = [{ coll: 'log', id: '2026-12-22', op: 'set', data: { entries: [e('x', 25), e('y', 25), e('z', 0), e('kit', 6)] }, message: 'Kit', at: clock() }];
  storage.setItem('lifelad.store', JSON.stringify(saved));
  const a = device(gh);
  await a.load();
  await a.set('log', '2026-12-22', { entries: [...a.doc('log/2026-12-22').entries, e('treno', 40)] }, 'Treno');
  const b2 = device(gh, storage);
  await b2.load();
  assert.deepEqual(labels(gh, '2026-12-22'), ['x', 'y', 'z', 'treno', 'kit']);
});

test('merge3: un campo cambiato da una parte sola, mai conflitto', () => {
  const ctx = { win: 'mine', conflicts: [] };
  const out = merge3({ a: 1, b: { c: 1, d: 1 } }, { a: 2, b: { c: 1, d: 1 } }, { a: 1, b: { c: 1, d: 3 }, e: 4 }, '', ctx);
  assert.deepEqual(out, { a: 2, b: { c: 1, d: 3 }, e: 4 });
  assert.deepEqual(ctx.conflicts, []);
});

test('merge3: una voce tolta da me e cambiata da loro segue la modifica più recente', () => {
  const base = { entries: [e('x', 1), e('y', 1)] };
  const mine = { entries: [e('x', 1)] };
  const theirs = { entries: [e('x', 1), e('y', 9)] };
  assert.deepEqual(merge3(base, mine, theirs, '', { win: 'mine', conflicts: [] }).entries.map(x => x.id), ['x']);
  assert.deepEqual(merge3(base, mine, theirs, '', { win: 'theirs', conflicts: [] }).entries.map(x => x.xp), [1, 9]);
});
