import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGitHub } from '../store/github.js';

const b64 = s => Buffer.from(s, 'utf8').toString('base64');
const res = (status, json, headers = {}) => new Response(json == null ? null : JSON.stringify(json), { status, headers });

test('getFile decodes UTF-8, falls back to blobs for big files, and treats 404 as empty', async () => {
  const calls = [];
  const f = async (url, o) => {
    calls.push([o.method, url.replace('https://api.github.com/repos/o/r', '')]);
    if (url.includes('missing')) return res(404, { message: 'Not Found' });
    if (url.includes('big')) return res(200, { sha: 'S2', size: 2000000, content: '', encoding: 'none' });
    if (url.includes('/git/blobs/S2')) return res(200, { content: b64('grande è') });
    return res(200, { sha: 'S1', size: 5, content: b64('perché\n').replace(/(.{4})/g, '$1\n') }, { 'x-ratelimit-remaining': '4999', 'github-authentication-token-expiration': '2027-01-20 10:00:00 UTC' });
  };
  const gh = createGitHub({ owner: 'o', repo: 'r', token: 't', fetch: f });
  assert.deepEqual(await gh.getFile('a.jsonl'), { text: 'perché\n', sha: 'S1' });
  assert.equal(gh.info.rateRemaining, '4999');
  assert.equal(gh.info.tokenExpires, '2027-01-20 10:00:00 UTC');
  assert.deepEqual(await gh.getFile('big.jsonl'), { text: 'grande è', sha: 'S2' });
  assert.deepEqual(await gh.getFile('missing.jsonl'), { text: '', sha: null });
  assert.deepEqual(calls[2], ['GET', '/git/blobs/S2']);
});

test('putFile sends base64 and the sha, head understands 304, errors carry the status', async () => {
  let sent;
  const f = async (url, o) => {
    if (o.method === 'PUT') {
      sent = JSON.parse(o.body);
      return sent.sha === 'old' ? res(409, { message: 'conflict' }) : res(200, { content: { sha: 'N' }, commit: { sha: 'C' } });
    }
    if (url.endsWith('/commits/main')) return o.headers['If-None-Match'] === '"H"' ? res(304, null) : res(200, { sha: 'H' }, { etag: '"H"' });
    throw new TypeError('network');
  };
  const gh = createGitHub({ owner: 'o', repo: 'r', token: 't', fetch: f });
  assert.deepEqual(await gh.putFile('p', 'città', 'cur', 'm'), { sha: 'N', commit: 'C' });
  assert.equal(Buffer.from(sent.content, 'base64').toString('utf8'), 'città');
  assert.equal(sent.sha, 'cur');
  await assert.rejects(gh.putFile('p', 'x', 'old', 'm'), e => e.status === 409);
  assert.deepEqual(await gh.head(), { changed: true, sha: 'H', etag: '"H"' });
  assert.deepEqual(await gh.head('"H"'), { changed: false, etag: '"H"' });
  await assert.rejects(gh.changedFiles('a', 'b'), e => e.status === 0);
});
