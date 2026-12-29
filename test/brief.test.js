// Il resoconto del mattino (Pol, 29/12/2026): cosa mostra, fino a quando, e la presa visione. Dati inventati.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { briefView, seeBrief, applyW } from '../core/index.js';

const at = (hm, d = '2027-01-12') => Date.parse(`${d}T${hm}:00+01:00`);
const state = (x = {}) => ({ missions: { ev: { id: 'ev', title: 'Kart' }, gone: { id: 'gone', dropped: true } }, game: { brief: { day: '2027-01-12', savedAt: 1,
  calendar: { n: 4, changes: [{ id: 'ev', k: 'new' }, { id: 'gone', k: 'new' }, { id: 'zz', k: 'moved' }] },
  mail: { n: 8, list: [{ t: 'Conferma', who: 'Wario', missionId: 'ev', u: 'https://mail.google.com/x' }, { t: 'Altro', missionId: 'zz', u: 'javascript:alert(1)' }] }, notes: ['Una nota'], ...x } } });

test('what was checked and found, only what still exists, only safe links', () => {
  const b = briefView(state(), at('08:20'));
  assert.deepEqual([b.calendar.n, b.calendar.changes.map(c => c.id), b.mail.n, b.notes], [4, ['ev'], 8, ['Una nota']]);
  assert.deepEqual(b.mail.list.map(x => [x.id, x.u]), [['ev', 'https://mail.google.com/x'], [null, null]]);
  assert.equal(briefView(state({ mail: { n: null, list: [] } }), at('08:20')).mail.n, null, 'non riuscito');
});
test('until the evening or until seen, never the day after, never the old format', () => {
  const s = state();
  assert.ok(briefView(s, at('21:29')));
  assert.equal(briefView(s, at('21:30')), null, 'poi tocca alla sera');
  assert.equal(briefView(s, at('08:00', '2027-01-13')), null);
  assert.equal(briefView(state({ calendar: undefined }), at('09:00')), null);
  assert.equal(briefView({ missions: {}, game: {} }, at('09:00')), null);
  const r = seeBrief(s, at('09:00')), s1 = applyW(s, r.writes);
  assert.equal(briefView(s1, at('09:01')), null);
  assert.equal(s1.game.brief.mail.n, 8, 'il contenuto resta');
  assert.equal(seeBrief(s1, at('09:02')), null);
});
