import { test } from 'node:test';
import assert from 'node:assert/strict';
import { doneOf, placeEnd, giveDuration, durationAsk, commitmentsOf, moveEntries, dayLineOf, closeMission, undoWrites, editEntry, applyW } from '../core/index.js';

// Missioni e impegni (grill-me del 27/12/2026): blocchi dove il tempo è certo, spilli dove non lo è.
const at = (hm, d = '2026-12-20') => Date.parse(`${d}T${hm}:00+01:00`);
const DAY = '2026-12-20', NOW = at('23:00');
const base = () => ({
  missions: {
    spesa: { id: 'spesa', title: 'Spesa con Mario', contact: 'casa', type: 'secondaria', mins: 30, status: 'done', doneAt: at('17:45') },
    cena: { id: 'cena', title: 'Cena da Bowser', contact: 'persone', type: 'evento', when: `${DAY}T18:45`, mins: 120, status: 'done', doneAt: at('20:45') },
    msg: { id: 'msg', title: 'Scrivere a Wario', contact: 'persone', type: 'free', mins: 10, status: 'done', doneAt: at('12:00') },
    mix: { id: 'mix', title: 'Mix del brano', contact: 'studio', type: 'secondaria', mins: 60, status: 'open', steps: [
      { t: 'Batteria', done: true, doneAt: at('10:20') }, { t: 'Voce', done: true, doneAt: at('15:30', '2026-12-21') }, { t: 'Titolo', done: true, doneAt: at('12:30') }, { t: 'Esportare', done: false }] }
  },
  log: { [DAY]: { entries: [
    { id: 'm1', t: at('10:30'), kind: 'time', contact: 'studio', xp: 20, mins: 60, missionId: 'mix', label: 'Mix del brano · 60 min' },
    { id: 'w1', t: at('12:00'), kind: 'mission', contact: 'persone', xp: 5, missionId: 'msg', label: 'Scrivere a Wario' },
    { id: 's1', t: at('17:45'), kind: 'mission', contact: 'casa', xp: 20, missionId: 'spesa', label: 'Spesa con Mario' },
    { id: 'c1', t: at('20:45'), kind: 'mission', contact: 'persone', xp: 40, missionId: 'cena', label: 'Cena da Bowser' }
  ] } },
  days: {}, game: {}, places: {}
});
const run = (s, r) => applyW(s, r.writes);

test('without a duration a closure is a pin; an appointment holds its own closure', () => {
  const d = doneOf(base(), DAY);
  assert.deepEqual(d.pins.map(p => `${p.id}@${p.min}`), ['msg@720', 'spesa@1065']);
  assert.deepEqual(d.blocks.map(b => `${b.id}:${b.s}-${b.e}`), ['mix:570-630']);
});

test('giving the duration turns the pin into a block that holds the closure', () => {
  const s = base();
  assert.deepEqual(durationAsk(s, DAY, 's1'), { entry: 's1', mins: 30, sure: false, short: false });
  assert.equal(durationAsk(s, DAY, 'w1').short, true, 'ten minutes: not asked');
  assert.equal(durationAsk(s, DAY, 'c1'), null, 'an appointment has its own time');
  const r = giveDuration(s, DAY, 's1', 85), s2 = run(s, r), d = doneOf(s2, DAY);
  assert.equal(r.summary.xp, 25);
  assert.deepEqual(d.blocks.map(b => `${b.id}:${b.s}-${b.e}:${b.close?.entry || ''}`), ['mix:570-630:', 'spesa:980-1065:s1']);
  assert.deepEqual(d.pins.map(p => p.id), ['msg']);
  assert.equal(durationAsk(s2, DAY, 's1').sure, true);
  assert.deepEqual(run(s2, { writes: undoWrites(s2, r.undo) }).log[DAY].entries, s.log[DAY].entries, 'undo puts everything back');
});

test('fifteen minutes or less stay a pin even when certain', () => {
  const d = doneOf(run(base(), giveDuration(base(), DAY, 's1', 15)), DAY);
  assert.deepEqual(d.pins.map(p => `${p.id}:${p.mins || ''}`), ['msg:', 'spesa:15']);
});

test('automatic order: certain things stay, the new block goes in the nearest gap before', () => {
  assert.equal(placeEnd([], 600, 30), 600);
  assert.equal(placeEnd([{ s: 580, e: 640 }], 600, 30), 580);
  assert.equal(placeEnd([{ s: 580, e: 640 }, { s: 540, e: 570 }], 600, 30), 540, 'a gap too short is skipped');
  assert.equal(placeEnd([{ s: 300, e: 640 }], 600, 30), 600, 'no room before: it stays');
  // Chiusa durante la cena: il blocco va prima della cena e tiene la sua chiusura.
  const s = base();
  s.log[DAY].entries[2].t = at('19:30');
  const s2 = run(s, giveDuration(s, DAY, 's1', 40)), b = doneOf(s2, DAY).blocks.find(x => x.id === 'spesa');
  assert.deepEqual([b.s, b.e, b.close?.entry], [1085, 1125, 's1']);
  assert.equal(doneOf(s2, DAY).pins.some(p => p.id === 'spesa'), false);
});

test('closures ticked together line up backwards', () => {
  const s = base();
  s.missions.pulire = { id: 'pulire', title: 'Pulire', contact: 'casa', type: 'free', mins: 30, status: 'done', doneAt: at('17:45') };
  s.log[DAY].entries.push({ id: 'p1', t: at('17:45'), kind: 'mission', contact: 'casa', xp: 10, missionId: 'pulire', label: 'Pulire' });
  let s2 = run(s, giveDuration(s, DAY, 's1', 30));
  s2 = run(s2, giveDuration(s2, DAY, 'p1', 30));
  assert.deepEqual(doneOf(s2, DAY).blocks.map(b => `${b.id}:${b.s}-${b.e}:${b.close?.entry || ''}`), ['mix:570-630:', 'pulire:1005-1035:p1', 'spesa:1035-1065:s1']);
});

test('timer: closing gives a block at once and correcting it keeps end, closure and combo', () => {
  const s = base();
  s.missions.spesa = { ...s.missions.spesa, status: 'open', doneAt: null };
  s.log[DAY].entries = s.log[DAY].entries.filter(e => e.id !== 's1');
  s.game = { timer: { active: true, missionId: 'spesa', contact: 'casa', start: at('15:38') } };
  const r = closeMission(s, 'spesa', at('17:45')), s2 = run(s, r);
  const close = s2.log[DAY].entries.find(e => e.kind === 'mission' && e.missionId === 'spesa');
  const ask = durationAsk(s2, DAY, close.id);
  assert.deepEqual([ask.mins, ask.sure], [127, true]);
  const s3 = run(s2, editEntry(s2, DAY, ask.entry, { mins: 85 })), b = doneOf(s3, DAY).blocks.at(-1);
  assert.deepEqual([b.s, b.e, b.xp, b.close.entry], [980, 1065, 25, close.id]);
  assert.equal(run(s3, { writes: undoWrites(s3, r.undo) }).log[DAY].entries.some(e => e.missionId === 'spesa'), false, 'the undo of the closure removes the corrected time too');
});

test('moving a block moves its closure', () => {
  const s = run(base(), giveDuration(base(), DAY, 's1', 45)), b = doneOf(s, DAY).blocks.find(x => x.id === 'spesa');
  const r = moveEntries(s, DAY, [b.entry, 's1'], at('16:45')), s2 = run(s, r), n = doneOf(s2, DAY).blocks.find(x => x.id === 'spesa');
  assert.deepEqual([n.s, n.e, n.close.entry], [960, 1005, 's1']);
  assert.equal(s2.missions.spesa.doneAt, at('16:45'));
  assert.deepEqual(doneOf(run(s2, { writes: undoWrites(s2, r.undo) }), DAY), doneOf(s, DAY));
});

test('the day line has blocks, pins and dashed plans with an hour, gone once missed', () => {
  const s = base();
  s.missions.mix = { ...s.missions.mix, plan: '2026-12-21', planAt: '15:00' };
  assert.deepEqual(dayLineOf(s, '2026-12-21', NOW).plans, [{ id: 'mix', start: 900, end: 960 }]);
  assert.deepEqual(dayLineOf(s, '2026-12-21', at('16:30', '2026-12-21')).plans, []);
  assert.equal(dayLineOf(s, DAY, NOW).work.length, 1);
});

test('steps sit in the commitment where they were done', () => {
  const s = base();
  s.log['2026-12-21'] = { entries: [{ id: 'm2', t: at('16:00', '2026-12-21'), kind: 'time', contact: 'studio', xp: 30, mins: 90, missionId: 'mix', label: 'Mix' }] };
  s.missions.mix.plan = '2026-12-22'; s.missions.mix.planAt = '18:00';
  const c = commitmentsOf(s, 'mix');
  assert.deepEqual(c.list.map(x => `${x.k} ${x.day} ${x.s}-${x.e} [${x.steps}]`), ['time 2026-12-20 570-630 [0]', 'time 2026-12-21 870-960 [1]', 'plan 2026-12-22 1080-1140 []']);
  assert.deepEqual([c.loose, c.left], [[2], [3]]);
});

test('the day bar knows which appointments are not certain: unanswered invites and blocked ones', () => {
  const ev = (id, hm, x = {}) => ({ id, title: id, contact: 'persone', type: 'evento', when: `${DAY}T${hm}`, mins: 60, status: 'open', ...x });
  const s = { ...base(), missions: Object.fromEntries([ev('kart', '10:00', { unsure: true }), ev('gara', '12:00', { prereqId: 'casco' }), ev('te', '15:00'), ev('pizza', '19:00', { unsure: true, status: 'done', doneAt: at('20:00') }),
    { id: 'casco', title: 'Casco', contact: 'casa', type: 'free', status: 'open' }].map(m => [m.id, m])) };
  const maybe = (st, now = at('09:00')) => { const l = dayLineOf(st, DAY, now); return Object.fromEntries([...l.passedEvents, ...l.events].map(e => [e.id, e.maybe || ''])); };
  assert.deepEqual(maybe(s), { pizza: '', kart: 'unsure', gara: 'blocked', te: '' });
  assert.equal(maybe({ ...s, game: { timer: { active: true, missionId: 'kart', start: at('10:00') } } }, at('10:20')).kart, '', 'with the timer on it is happening');
  s.missions.casco.status = 'done';
  assert.equal(maybe(s).gara, '');
});
