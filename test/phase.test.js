// Fasi della giornata e Sposta rapido (Pol, 24/12/2026). Missioni inventate.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PHASES, phaseAt, nextPhase, atMinute, isLater, quickMoves, moveMission, rankNext, pickNow, markRepeat, agendaDays, gameMinute, updateMission, draftFromMission, reachesOut, offHours, offHoursList } from '../core/index.js';

const DAY = '2026-01-14', NEXT = '2026-01-15';
const at = (hm, day = DAY) => Date.parse(`${day}T${hm}:00+01:00`);
const M = (id, x = {}) => ({ id, title: id, contact: 'studio', type: 'secondaria', mins: 30, status: 'open', ...x });
const after = (m, move) => ({ id: m.id, ...moveMission({ missions: { [m.id]: m } }, m.id, move).writes[0].data });
const rank = (m, ms) => rankNext({ missions: { [m.id]: m }, day: DAY, nowMs: ms, nowMin: gameMinute(ms) }).map(x => x.id);

test('le fasi coprono la giornata dalle 5 alle 5, in ordine', () => {
  assert.equal(PHASES[0].start, 300);
  assert.ok(PHASES.every((p, i) => !i || p.start > PHASES[i - 1].start));
  assert.equal(phaseAt(gameMinute(at('12:59'))).id, 'tarda-mattinata');
  assert.equal(phaseAt(gameMinute(at('13:00'))).id, 'pranzo');
  assert.equal(phaseAt(gameMinute(at('02:00', NEXT))).id, 'notte');
  assert.equal(nextPhase(gameMinute(at('02:00', NEXT))), null);
  assert.equal(atMinute('01:30'), 1530);
  assert.equal(atMinute('boh'), null);
});
test('più tardi: sparisce fino alla fase dopo, poi torna in alto', () => {
  const q = quickMoves(M('a'), at('15:00'));
  assert.deepEqual(q.later, { phase: 'tardo-pomeriggio', day: DAY, at: 'tardo-pomeriggio' });
  const m = after(M('a'), q.later);
  assert.equal(m.due, undefined, 'niente scadenza finta');
  assert.deepEqual(rank(m, at('16:29')), []);
  assert.deepEqual(rank(m, at('16:30')), ['a']);
  assert.equal(quickMoves(m, at('15:01')).later.phase, 'prima-di-cena', 'ancora più tardi');
});
test('più tardi vale anche contro la coda e la missione appena toccata', () => {
  const m = after(M('a'), { day: DAY, at: 'cena' });
  const x = { missions: { a: m }, game: { queue: { day: DAY, ids: ['a'] } }, day: DAY, pin: { day: DAY, id: 'a' }, ranked: [] };
  assert.equal(pickNow({ ...x, nowMs: at('15:00') }), null);
  assert.equal(pickNow({ ...x, nowMs: at('20:30') }).id, 'a');
});
test('di notte non c\'è un più tardi; la serata rimanda alla notte', () => {
  assert.equal(quickMoves(M('a'), at('02:00', NEXT)).later, null);
  assert.equal(quickMoves(M('a'), at('23:30')).later.phase, 'notte');
  const m = after(M('a'), { day: DAY, at: 'notte' });
  assert.equal(isLater(m, at('00:30', NEXT)), true);
  assert.equal(isLater(m, at('01:00', NEXT)), false);
});
test('domani: senza scadenza resta senza; scaduta si sposta; una scadenza lontana non si tocca', () => {
  const go = m => after(m, quickMoves(m, at('15:00')).tomorrow);
  assert.deepEqual([go(M('a')).due, go(M('a')).plan], [undefined, NEXT]);
  assert.equal(go(M('a', { due: '2026-01-10' })).due, NEXT);
  assert.equal(go(M('a', { due: '2026-01-30' })).due, '2026-01-30');
  assert.deepEqual(rank(go(M('a', { due: DAY })), at('15:00')), []);
  assert.equal(quickMoves(go(M('a')), at('15:00')).tomorrow, null, 'è già domani');
});
test('una scadenza arrivata vince su un giorno più avanti', () =>
  assert.deepEqual(rank(M('a', { due: DAY, plan: '2026-01-20' }), at('15:00')), ['a']));
test('impegno: più tardi cambia l\'ora, domani la tiene, a un altro giorno niente più tardi', () => {
  const ev = M('e', { type: 'evento', when: `${DAY}T18:00` });
  const q = quickMoves(ev, at('15:00'));
  assert.equal(after(ev, q.later).when, `${DAY}T18:30`);
  assert.equal(after(ev, q.tomorrow).when, `${NEXT}T18:00`);
  assert.equal(after(M('e', { type: 'evento', when: `${DAY}T23:30` }), quickMoves(M('e', { type: 'evento', when: `${DAY}T23:30` }), at('15:00')).later).when, `${NEXT}T01:00`);
  assert.equal(quickMoves(M('e', { type: 'evento', when: '2026-01-20T18:00' }), at('15:00')).later, null);
});
test('una che si ripete, chiusa, non si porta dietro il giorno', () => {
  const m = markRepeat(M('r', { repeat: 'daily', plan: DAY, planAt: 'cena' }), at('21:00'));
  assert.deepEqual([m.plan, m.planAt], ['', '']);
});
test('scadenza cambiata a mano: il giorno messo prima non vale più, il resto sì', () => {
  const m = M('a', { due: DAY, plan: NEXT, planAt: 'cena' }), s = { missions: { a: m } };
  assert.equal(updateMission(s, 'a', { ...draftFromMission(m), day: '2026-01-30' }).writes[0].data.plan, '');
  assert.equal(updateMission(s, 'a', { ...draftFromMission(m), title: 'B' }).writes[0].data.plan, NEXT);
});
test('Agenda: la fase accanto alla missione, in ordine', () => {
  const missions = { a: M('a', { plan: DAY, planAt: 'cena' }), b: M('b', { plan: DAY, planAt: '15:30' }) };
  const d = agendaDays({ missions, log: {} }, at('12:00'), { back: 0, ahead: 1 }).days[0];
  assert.deepEqual(d.planned.map(x => [x.id, x.at]), [['b', '15:30'], ['a', 'cena']]);
});

test('parlare con qualcuno: mai di sera tardi, di notte o all\'alba, e "più tardi" non lo offre', () => {
  const call = M('c', { title: 'Chiamare Wario', energy: 1 });
  assert.deepEqual(rank(call, at('22:30')), ['c']);
  for (const ms of [at('23:00'), at('02:00', NEXT), at('07:30')]) assert.deepEqual(rank(call, ms), []);
  assert.equal(quickMoves(call, at('20:45')).later.phase, 'dopo-cena');
  assert.equal(quickMoves(call, at('21:45')).later, null);
  assert.equal(pickNow({ missions: { c: call }, game: { queue: { day: DAY, ids: ['c'] } }, day: DAY, nowMs: at('01:30', NEXT), ranked: [] }), null);
});
test('conta il passo da fare: preparare sì, mandare no', () => {
  const m = done => M('m', { title: 'Contattare il locale', energy: 1, steps: [{ t: 'Scrivere la proposta con Claude', done }, { t: 'Mandarla' }] });
  assert.deepEqual(rank(m(false), at('23:30')), ['m']);
  assert.deepEqual(rank(m(true), at('23:30')), []);
});
test('dal testo: a chi si parla', () => {
  for (const x of ['Chiedere a Bowser quando torna', 'Kart: mandare a Bowser l\'anteprima', 'Mandarla', 'Fare follow-up con Wario']) assert.equal(reachesOut(x), true, x);
  for (const x of ['Chiedere a Claude cosa sono', 'Dire a Claude chi ha risposto', 'Scrivere tre righe', 'Con Claude: preparare il messaggio', 'Live: definire l\'offerta', 'Direzione artistica']) assert.equal(reachesOut(x), false, x);
});

test('invii di lavoro: solo 8-19, poi passano in Fuori orario', () => {
  const j = M('j', { title: 'Mandare il preventivo a Bowser', contact: 'lavoro', energy: 1 });
  const off = (m, h) => offHoursList({ [m.id]: m }, DAY, at(h));
  for (const [h, open] of [['07:59', false], ['08:00', true], ['18:59', true], ['19:00', false]]) {
    assert.deepEqual(rank(j, at(h)), open ? ['j'] : [], h);
    assert.deepEqual(off(j, h), open ? [] : ['j'], h);
  }
  assert.equal(pickNow({ missions: { j }, game: { queue: { day: DAY, ids: ['j'] } }, pin: { day: DAY, id: 'j' }, day: DAY, nowMs: at('20:00'), ranked: [] }), null, 'nemmeno in coda');
  assert.equal(quickMoves(j, at('18:45')).later, null);
  assert.equal(offHours({ ...j, contact: 'persone' }, at('20:00')), false, 'a un amico si può');
  assert.equal(offHours({ ...j, steps: [{ t: 'Preparare il testo con Claude' }, { t: 'Mandarlo' }] }, at('20:00')), false, 'prima si prepara');
  assert.equal(offHours({ ...j, steps: [{ t: 'Metterli in una pagina e mandarla', need: { when: 'people' } }] }, at('20:00')), true);
  assert.deepEqual(off({ ...j, prereqText: 'x' }, '20:00'), [], 'bloccata: non è questione di orario');
});
