// Guasti del salvataggio trovati nella review del 31/12/2026: niente di quello che si segna deve perdersi in silenzio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createStore, createGitHub, GitHubError } from '../store/index.js';
import { fakeGitHub, memoryStorage } from '../test-support/fake-github.js';

const M = 'dati/collezioni/missions.jsonl', L = 'dati/collezioni/log.jsonl', KEY = 'lifelad.store';
const line = (id, data) => JSON.stringify({ id, data, version: 1, updatedAt: '2026-12-20T10:00:00Z' }) + '\n';
const seed = () => ({ [M]: line('a', { title: 'Uno' }), [L]: line('2026-12-20', { entries: [] }) });
const make = (gh, storage = memoryStorage()) => createStore({ github: gh, storage, collections: ['missions', 'log'] });
const rejecting = (gh, path, err) => {
  const put = gh.putFile;
  gh.putFile = async (p, ...r) => { if (gh.reject && p === path) throw err; return put(p, ...r); };
  gh.reject = true;
};

test('una collezione rifiutata non ferma le altre, e riparte quando il rifiuto finisce', async () => {
  const gh = fakeGitHub(seed());
  rejecting(gh, M, new GitHubError(413, 'troppo grande'));
  const s = make(gh);
  await s.load();
  await s.set('missions', 'b', { title: 'Due' }, 'm');
  await s.set('log', '2026-12-21', { entries: [] }, 'l');
  assert.match(gh.state.files[L], /2026-12-21/);
  assert.equal(s.status.state, 'error');
  assert.equal(s.status.pending, 1);
  gh.reject = false;
  await s.sync();
  assert.match(gh.state.files[M], /Due/);
  assert.equal(s.status.state, 'ready');
  assert.equal(s.status.pending, 0);
});

test('senza rete ci si ferma al primo tentativo e resta tutto in coda, in ordine', async () => {
  const gh = fakeGitHub(seed());
  const s = make(gh);
  await s.load();
  gh.state.offline = true;
  await s.set('missions', 'b', { title: 'Due' }, 'm');
  await s.set('log', '2026-12-21', { entries: [] }, 'l');
  assert.equal(s.status.state, 'offline');
  assert.equal(s.status.pending, 2);
  assert.equal(gh.state.calls.filter(c => c === 'putFile').length, 2);
});

test('memoria piena: la modifica si vede, parte, e se non parte lo si dice', async () => {
  const gh = fakeGitHub(seed()), storage = memoryStorage();
  const s = make(gh, storage);
  await s.load();
  const set = storage.setItem;
  storage.setItem = () => { throw new Error('QuotaExceededError'); };
  gh.state.offline = true;
  await s.set('missions', 'b', { title: 'Due' }, 'm');
  assert.equal(s.doc('missions/b').title, 'Due');
  assert.equal(s.status.unsaved, true);
  gh.state.offline = false;
  await s.sync();
  assert.match(gh.state.files[M], /Due/);
  assert.equal(s.status.unsaved, false);
  storage.setItem = set;
});

test('memoria quasi piena: si tiene solo la coda, che alla riapertura parte dopo aver riscaricato i dati', async () => {
  const gh = fakeGitHub(seed()), storage = memoryStorage();
  const s = make(gh, storage);
  await s.load();
  const set = storage.setItem;
  storage.setItem = (k, v) => { if (Object.keys(JSON.parse(v).files).length) throw new Error('QuotaExceededError'); set(k, v); };
  gh.state.offline = true;
  await s.set('missions', 'b', { title: 'Due' }, 'm');
  assert.equal(s.status.unsaved, false);
  const again = make(gh, storage);
  await again.load(); // ancora senza rete: le sole modifiche in coda non si spacciano per tutti i dati
  assert.deepEqual(again.all('missions'), {});
  assert.equal(again.status.pending, 1);
  gh.state.offline = false;
  await again.sync();
  assert.deepEqual(Object.keys(again.all('missions')), ['a', 'b']);
  assert.match(gh.state.files[M], /Uno[\s\S]*Due/);
});

test('copia locale illeggibile: si riscarica dal server e il testo rovinato resta da parte', async () => {
  const storage = memoryStorage();
  storage.setItem(KEY, '{"files":{');
  const s = make(fakeGitHub(seed()), storage);
  await s.load();
  assert.equal(s.status.state, 'ready');
  assert.equal(s.doc('missions/a').title, 'Uno');
  assert.equal(storage.getItem(`${KEY}.rotta`), '{"files":{');
});

test('una sola collezione rovinata: la coda si salva e i dati si riscaricano', async () => {
  const gh = fakeGitHub(seed()), storage = memoryStorage();
  const s = make(gh, storage);
  await s.load();
  gh.state.offline = true;
  await s.set('missions', 'b', { title: 'Due' }, 'm');
  const saved = JSON.parse(storage.getItem(KEY));
  saved.files.log.text = '{"id":';
  storage.setItem(KEY, JSON.stringify(saved));
  gh.state.offline = false;
  const again = make(gh, storage);
  await again.load();
  assert.equal(again.status.state, 'ready');
  assert.match(gh.state.files[M], /Due/);
  assert.ok(again.doc('log/2026-12-20'));
});

test('troppe richieste non è una chiave rotta', async () => {
  const answer = (status, message, headers) => createGitHub({ owner: 'o', repo: 'r', token: 't', fetch: async () => new Response(JSON.stringify({ message }), { status, headers }) });
  const state = async gh => { const s = make(gh); await s.load(); return s.status.state; };
  assert.equal(await state(answer(403, 'API rate limit exceeded', { 'x-ratelimit-remaining': '0' })), 'limit');
  assert.equal(await state(answer(403, 'You have exceeded a secondary rate limit', { 'retry-after': '60' })), 'limit');
  assert.equal(await state(answer(429, '', {})), 'limit');
  assert.equal(await state(answer(403, 'Resource not accessible by personal access token', { 'x-ratelimit-remaining': '4000' })), 'auth');
  assert.equal(await state(answer(401, 'Bad credentials', {})), 'auth');
});

test('dopo l\'uscita un invio in ritardo non rimette i dati sul dispositivo', async () => {
  const gh = fakeGitHub(seed()), storage = memoryStorage();
  const s = make(gh, storage);
  await s.load();
  const late = s.set('missions', 'b', { title: 'Due' }, 'm');
  s.close();
  storage.map.clear();
  await late;
  assert.equal(storage.getItem(KEY), null);
});
