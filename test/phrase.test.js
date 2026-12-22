import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePhrase, parseMinutes, parsePast, parseFuture, cleanTitle, matchMissions, romeMs, calendarDay, minuteOfDay } from '../core/index.js';

const NOW = Date.parse('2026-12-22T16:40:00+01:00'); // martedì
const missions = {
  lav: { id: 'lav', title: 'Lavatrice dei bianchi e stenderli', contact: 'safehouse', createdAt: 1 },
  sp: { id: 'sp', title: 'Fare la spesa della settimana dentro il budget', contact: 'safehouse', createdAt: 2 },
  mt1: { id: 'mt1', title: 'Allenamento musicale: almeno un\'ora a suonare (1 di 3)', contact: 'palco', createdAt: 3 },
  mt2: { id: 'mt2', title: 'Allenamento musicale: almeno un\'ora a suonare (2 di 3)', contact: 'palco', createdAt: 4 },
  gym: { id: 'gym', title: 'Allenamento (palestra o corsa)', contact: 'palestra', createdAt: 5 },
  dia: { id: 'dia', title: 'Dialoghi: topline della seconda strofa', contact: 'studio', createdAt: 6, steps: [{ t: 'Scrivere le topline', done: false }, { t: 'Registrare la voce guida', done: false }] },
  old: { id: 'old', title: 'Lavatrice colorati', contact: 'safehouse', status: 'done' }
};
const network = { al: { id: 'al', name: 'Bowser', contacts: ['studio'] }, pa: { id: 'pa', name: 'Boo', contacts: ['agenzia'] } };
const P = text => parsePhrase(text, { missions, network, nowMs: NOW });
const rome = ms => { const d = calendarDay(ms), m = minuteOfDay(ms); return `${+d.slice(8)}/${+d.slice(5, 7)}, ${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

test('rome time to ms', () => {
  assert.equal(rome(romeMs('2026-12-22', 11 * 60)), '22/12, 11:00');
  assert.equal(rome(romeMs('2026-07-01', 9 * 60 + 30)), '1/7, 09:30');
});

test('minutes in many forms', () => {
  assert.equal(parseMinutes('40 min chitarra').mins, 40);
  assert.equal(parseMinutes("un'ora di canto").mins, 60);
  assert.equal(parseMinutes('1h30 di mix').mins, 90);
  assert.equal(parseMinutes('2 ore e mezza').mins, 150);
  assert.equal(parseMinutes("mezz'ora di stretching").mins, 30);
  assert.equal(parseMinutes("un'ora fa"), null);
});

test('past and future times', () => {
  assert.equal(rome(parsePast('alle 11', NOW)), '22/12, 11:00');
  assert.equal(rome(parsePast('ieri sera alle 19', NOW)), '21/12, 19:00');
  assert.equal(rome(parsePast("un'ora fa", NOW)), '22/12, 15:40');
  assert.equal(rome(parsePast('stamattina', NOW)), '22/12, 10:00');
  assert.equal(parsePast('chitarra', NOW), null);
  assert.deepEqual(parseFuture('venerdì', NOW), { day: '2026-12-25', time: null, due: true });
  assert.deepEqual(parseFuture('dentista il 29 alle 15:30', NOW), { day: '2026-12-29', time: '15:30', due: false });
  assert.equal(parseFuture('entro il 3', NOW).day, '2027-01-03');
  assert.equal(parseFuture('il 28/12', NOW).day, '2026-12-28');
  assert.equal(parseFuture('5 gennaio', NOW).day, '2027-01-05');
  assert.equal(parseFuture('domani', NOW).day, '2026-12-23');
});

test('titles lose verbs, times and links', () => {
  assert.equal(cleanTitle('ho chiamato la banca', { infinitive: true }), 'Chiamare la banca');
  assert.equal(cleanTitle('ho scritto le topline', { infinitive: true }), 'Scrivere le topline');
  assert.equal(cleanTitle('fatto la spesa ieri sera alle 19'), 'Spesa');
  assert.equal(cleanTitle('dentista il 29 alle 15:30'), 'Dentista');
  assert.equal(cleanTitle('mandare il reel entro domani https://x.it/a'), 'Mandare il reel');
  assert.equal(cleanTitle('sono andato in palestra'), 'Palestra');
});

test('done: matches an open mission at the right time', () => {
  const r = P('ho fatto la lavatrice dei bianchi alle 11');
  assert.equal(r.kind, 'done');
  assert.equal(r.match.id, 'lav');
  assert.equal(rome(r.at), '22/12, 11:00');
  assert.equal(P('sono andato in palestra').match.id, 'gym');
  const s = P('ho scritto le topline');
  assert.equal(s.match.id, 'dia');
  assert.equal(s.match.step, 0);
});

test('done without a mission: new closed mission with words contact', () => {
  const r = P('ho chiamato la banca');
  assert.equal(r.kind, 'done');
  assert.equal(r.match, null);
  assert.equal(r.title, 'Chiamare la banca');
  assert.equal(r.contact, 'banca');
  assert.equal(r.at, NOW);
  const q = P('ho preparato le slide per Boo');
  assert.deepEqual(q.people, ['Boo']);
  assert.equal(q.contact, 'agenzia');
});

test('time and timer', () => {
  const r = P('40 min chitarra');
  assert.equal(r.kind, 'time');
  assert.equal(r.mins, 40);
  assert.equal(r.match.id, 'mt1');
  const c = P("un'ora di chitarra stamattina");
  assert.equal(c.kind, 'time');
  assert.equal(rome(c.at), '22/12, 10:00');
  const t = P('chitarra adesso');
  assert.equal(t.kind, 'timer');
  assert.equal(t.match.id, 'mt1');
});

test('new: due date, event, link, context', () => {
  const r = P('chiamare il commercialista venerdì');
  assert.equal(r.kind, 'new');
  assert.equal(r.day, '2026-12-25');
  assert.equal(r.due, true);
  assert.equal(r.contact, 'banca');
  const e = P('dentista il 29 alle 15:30');
  assert.equal(e.event, true);
  assert.equal(e.time, '15:30');
  const l = P('mandare il reel entro domani https://mail.google.com/mail/u/0/#inbox/abc');
  assert.deepEqual(l.links.map(x => x.t), ['Mail']);
  assert.equal(l.day, '2026-12-23');
  const k = parsePhrase('provare il nuovo pezzo', { missions, network, nowMs: NOW, context: { contact: 'studio', story: 'EP 2' } });
  assert.equal(k.contact, 'studio');
  assert.equal(k.story, 'EP 2');
});

test('matching ignores closed missions and weak overlaps', () => {
  assert.deepEqual(matchMissions('lavatrice', missions, '2026-12-22').map(x => x.id), ['lav']);
  assert.deepEqual(matchMissions('lavatrice colorati', missions, '2026-12-22'), []);
  assert.deepEqual(matchMissions('chiamare qualcuno', missions, '2026-12-22'), []);
});
