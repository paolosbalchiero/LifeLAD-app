import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, parseJsonl, serializeJsonl, applyOp } from '../store/index.js';
import { fakeGitHub, memoryStorage } from '../test-support/fake-github.js';

const M = 'dati/collezioni/missions.jsonl';
const L = 'dati/collezioni/log.jsonl';
const line = (id, data, version = 1, updatedAt = '2026-12-20T10:00:00Z') => JSON.stringify({ id, data, version, updatedAt });
const seed = () => ({
  [M]: [line('a', { title: 'Uno', km: 18.0 }), line('b', { title: 'Due' })].join('\n').replace('"km":18', '"km":18.0') + '\n',
  [L]: line('2026-12-20', { entries: [] }) + '\n'
});
let clock = 0;
const now = () => `2026-12-21T10:00:${String(clock++).padStart(2, '0')}Z`;
const make = (gh, storage = memoryStorage()) => createStore({ github: gh, storage, collections: ['missions', 'log'], now });

test('jsonl keeps untouched lines byte for byte', () => {
  const text = seed()[M];
  const file = parseJsonl(text);
  assert.equal(serializeJsonl(file), text);
  const next = applyOp(file, { op: 'set', id: 'b', data: { title: 'Due bis' } }, 'T');
  const out = serializeJsonl(next).split('\n');
  assert.equal(out[0], text.split('\n')[0]);
  assert.deepEqual(JSON.parse(out[1]), { id: 'b', data: { title: 'Due bis' }, version: 2, updatedAt: 'T' });
});

test('load reads every collection and exposes documents', async () => {
  const gh = fakeGitHub(seed());
  const s = make(gh);
  await s.load();
  assert.equal(s.status.state, 'ready');
  assert.deepEqual(Object.keys(s.all('missions')), ['a', 'b']);
  assert.equal(s.doc('missions/a').title, 'Uno');
});

test('set writes to GitHub and is visible at once', async () => {
  const gh = fakeGitHub(seed());
  const s = make(gh);
  await s.load();
  const p = s.set('missions', 'c', { title: 'Tre' }, 'Nuova: Tre');
  assert.equal(s.doc('missions/c').title, 'Tre');
  await p;
  assert.equal(s.status.pending, 0);
  assert.match(gh.state.files[M], /"id":"c"/);
  assert.equal(gh.state.files[M].split('\n')[0], seed()[M].split('\n')[0]);
  assert.equal(gh.state.commits.at(-1).message, 'Nuova: Tre');
});

test('a remote change to another document is kept on conflict', async () => {
  const gh = fakeGitHub(seed());
  const s = make(gh);
  await s.load();
  gh.remoteWrite(M, gh.state.files[M].replace('"Uno"', '"Uno da Claude"'), 'Claude');
  await s.set('missions', 'b', { title: 'Due dall\'app' }, 'app');
  const remote = parseJsonl(gh.state.files[M]);
  assert.equal(remote.docs.get('a').data.title, 'Uno da Claude');
  assert.equal(remote.docs.get('b').data.title, 'Due dall\'app');
  assert.ok(gh.state.calls.filter(c => c === 'putFile').length >= 2);
});

test('offline writes wait in the queue, survive a restart and go out later', async () => {
  const gh = fakeGitHub(seed());
  const storage = memoryStorage();
  const s1 = make(gh, storage);
  await s1.load();
  gh.state.offline = true;
  await s1.set('log', '2026-12-21', { entries: [{ id: 'e1', xp: 10 }] }, 'Voce');
  await s1.remove('missions', 'a', 'Tolta: Uno');
  assert.equal(s1.status.state, 'offline');
  assert.equal(s1.status.pending, 2);
  const s2 = make(gh, storage);
  await s2.load();
  assert.equal(s2.status.state, 'offline');
  assert.equal(s2.doc('missions/a'), null);
  assert.equal(s2.doc('log/2026-12-21').entries[0].xp, 10);
  gh.state.offline = false;
  await s2.sync();
  assert.equal(s2.status.pending, 0);
  assert.doesNotMatch(gh.state.files[M], /"id":"a"/);
  assert.match(gh.state.files[L], /"2026-12-21"/);
});

test('sync fetches only the files that changed', async () => {
  const gh = fakeGitHub(seed());
  const s = make(gh);
  await s.load();
  gh.state.calls.length = 0;
  await s.sync();
  assert.deepEqual(gh.state.calls, ['head']);
  gh.remoteWrite(L, line('2026-12-21', { entries: [{ id: 'x' }] }) + '\n', 'Claude');
  gh.state.calls.length = 0;
  await s.sync();
  assert.deepEqual(gh.state.calls, ['head', 'changedFiles', 'getFile']);
  assert.ok(s.doc('log/2026-12-21'));
});

test('a bad token stops writes and keeps them queued', async () => {
  const gh = fakeGitHub(seed());
  const s = make(gh);
  await s.load();
  gh.state.authFail = true;
  await s.set('missions', 'z', { title: 'Z' }, 'z');
  assert.equal(s.status.state, 'auth');
  assert.equal(s.status.pending, 1);
  gh.state.authFail = false;
  await s.flush();
  assert.equal(s.status.pending, 0);
});

test('subscribers hear every change', async () => {
  const gh = fakeGitHub(seed());
  const s = make(gh);
  const seen = [];
  s.subscribe(st => seen.push(st.state));
  await s.load();
  await s.set('missions', 'q', { title: 'Q' }, 'q');
  assert.ok(seen.length >= 3);
  assert.equal(seen.at(-1), 'ready');
});

test('ogni commit dice da quale versione dell\'app arriva', async () => {
  const gh = fakeGitHub(seed());
  const s = createStore({ github: gh, storage: memoryStorage(), collections: ['missions', 'log'], now, version: 'lifelad-v99' });
  await s.load();
  await s.set('missions', 'v', { title: 'V' }, 'Nuova: V');
  assert.equal(gh.state.commits.at(-1).message, 'Nuova: V\n\nApp: lifelad-v99');
});

test('una scrittura partita mentre la sincronizzazione scarica non sparisce dallo schermo', async () => {
  const gh = fakeGitHub(seed());
  const s = make(gh);
  await s.load();
  gh.remoteWrite(L, gh.state.files[L].replace('"entries":[]', '"entries":[1]'), 'Claude');
  gh.remoteWrite(M, gh.state.files[M].replace('"Uno"', '"Uno bis"'), 'Claude');
  // GitHub risponde con la copia di prima, ma la risposta arriva dopo la scrittura.
  const real = gh.getFile, gate = {};
  gate.wait = new Promise(k => { gate.open = k; });
  let slow = true;
  gh.changedFiles = async () => [M];
  gh.getFile = async p => { const r = await real(p); if (slow && p === M) { slow = false; await gate.wait; } return r; };
  const syncing = s.sync();
  await new Promise(k => setTimeout(k));
  await s.set('missions', 'c', { title: 'Tre' }, 'Nuova: Tre');
  gate.open();
  await syncing;
  assert.equal(s.doc('missions/c').title, 'Tre');
  assert.equal(s.doc('missions/a').title, 'Uno bis');
  assert.equal(s.status.pending, 0);
});
