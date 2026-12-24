import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePhrase, draftFromPhrase, draftFromMission, applyDraft, updateMission, undoWrites, draftXp, emptyDraft } from '../core/index.js';

const NOW = Date.parse('2026-12-22T16:40:00+01:00');
const rand = () => 0.5;
const base = () => ({
  missions: {
    lav: { id: 'lav', title: 'Lavatrice dei bianchi e stenderli', contact: 'safehouse', type: 'secondaria', mins: 10, status: 'open', steps: [{ t: 'Caricare', done: false }, { t: 'Stendere', done: false }], createdAt: 1 },
    mt1: { id: 'mt1', title: 'Allenamento musicale: almeno un\'ora a suonare', contact: 'palco', type: 'secondaria', mins: 60, status: 'open', createdAt: 2 },
    blk: { id: 'blk', title: 'Spedire il pacco', contact: 'safehouse', type: 'free', status: 'open', prereqText: 'Quando arriva la scatola', createdAt: 3 }
  },
  log: {}, game: {}, places: {}, network: {}
});
const apply = (state, writes) => {
  const s = structuredClone(state);
  for (const w of writes) { s[w.coll] ??= {}; if (w.op === 'delete') delete s[w.coll][w.id]; else s[w.coll][w.id] = { ...w.data, id: w.id }; }
  return s;
};
const draft = (state, text, ctx) => draftFromPhrase(parsePhrase(text, { missions: state.missions, nowMs: NOW, context: ctx }), ctx);

test('done on a matching mission closes it at the said time, undo restores', () => {
  const s = base();
  const d = draft(s, 'ho fatto la lavatrice dei bianchi alle 11');
  assert.equal(d.missionId, 'lav');
  const r = applyDraft(s, d, NOW, rand);
  const s2 = apply(s, r.writes);
  assert.equal(s2.missions.lav.status, 'done');
  assert.equal(s2.missions.lav.doneAt, Date.parse('2026-12-22T11:00:00+01:00'));
  assert.equal(s2.log['2026-12-22'].entries[0].kind, 'mission');
  assert.equal(r.summary.closedId, 'lav');
  const s3 = apply(s2, undoWrites(s2, r.undo));
  assert.equal(s3.missions.lav.status, 'open');
  assert.equal(s3.log['2026-12-22'], undefined);
});

test('done without a mission creates it closed; undo deletes it', () => {
  const s = base();
  const d = draft(s, 'ho chiamato la banca');
  assert.equal(d.missionId, null);
  assert.equal(d.weight, 1);
  const r = applyDraft(s, d, NOW, rand);
  const s2 = apply(s, r.writes);
  const id = r.summary.closedId;
  assert.equal(s2.missions[id].title, 'Chiamare la banca');
  assert.equal(s2.missions[id].status, 'done');
  assert.equal(s2.missions[id].contact, 'soldi');
  assert.equal(s2.log['2026-12-22'].entries.length, 1);
  assert.equal(draftXp(s, d, NOW), s2.log['2026-12-22'].entries[0].xp);
  const s3 = apply(s2, undoWrites(s2, r.undo));
  assert.equal(s3.missions[id], undefined);
});

test('done on a blocked mission still closes (you did it)', () => {
  const s = base();
  const r = applyDraft(s, { ...emptyDraft(), kind: 'done', missionId: 'blk', title: '' }, NOW, rand);
  assert.equal(apply(s, r.writes).missions.blk.status, 'done');
});

test('time on a mission, optionally closing it too, in one log write', () => {
  const s = base();
  const d = draft(s, '40 min chitarra');
  assert.equal(d.kind, 'time');
  const r = applyDraft(s, d, NOW, rand);
  const s2 = apply(s, r.writes);
  assert.deepEqual(s2.log['2026-12-22'].entries.map(e => [e.kind, e.mins, e.xp]), [['time', 40, 10]]);
  assert.equal(s2.missions.mt1.status, 'open');
  const r2 = applyDraft(s, { ...d, closeToo: true }, NOW, rand);
  const s3 = apply(s, r2.writes);
  assert.equal(r2.writes.filter(w => w.coll === 'log').length, 1);
  assert.deepEqual(s3.log['2026-12-22'].entries.map(e => e.kind), ['time', 'mission']);
  assert.equal(s3.missions.mt1.status, 'done');
  assert.equal(draftXp(s, { ...d, closeToo: true }, NOW), 10 + s3.log['2026-12-22'].entries[1].xp);
  const s4 = apply(s3, undoWrites(s3, r2.undo));
  assert.equal(s4.missions.mt1.status, 'open');
  assert.equal(s4.log['2026-12-22'], undefined);
});

test('time without a mission goes on the contact', () => {
  const s = base();
  const r = applyDraft(s, draft(s, 'pulizia del bagno 30 min'), NOW, rand);
  const e = apply(s, r.writes).log['2026-12-22'].entries[0];
  assert.equal(e.missionId, undefined);
  assert.equal(e.contact, 'casa');
  assert.equal(e.label, 'Pulizia del bagno · 30 min');
});

test('timer starts on the mission, or on a new one', () => {
  const s = base();
  const r = applyDraft(s, draft(s, 'chitarra adesso'), NOW, rand);
  assert.equal(apply(s, r.writes).game.timer.missionId, 'mt1');
  const r2 = applyDraft(s, draft(s, 'adesso riordino la scrivania'), NOW, rand);
  const s2 = apply(s, r2.writes);
  assert.equal(s2.missions[s2.game.timer.missionId].title, 'Riordino la scrivania');
});

test('new mission: due date, event with time, context', () => {
  const s = base();
  const r = applyDraft(s, draft(s, 'chiamare il commercialista venerdì'), NOW, rand);
  const m = Object.values(apply(s, r.writes).missions).find(x => x.title === 'Chiamare il commercialista');
  assert.equal(m.due, '2026-12-25');
  assert.equal(m.contact, 'soldi');
  assert.equal(m.type, 'secondaria');
  const e = applyDraft(s, draft(s, 'dentista il 29 alle 15:30'), NOW, rand);
  const ev = Object.values(apply(s, e.writes).missions).find(x => x.title === 'Dentista');
  assert.equal(ev.type, 'evento');
  assert.equal(ev.when, '2026-12-29T15:30');
  const c = applyDraft(s, draft(s, 'provare il nuovo pezzo', { contact: 'studio', story: 'EP 2' }), NOW, rand);
  const cm = Object.values(apply(s, c.writes).missions).find(x => x.title === 'Provare il nuovo pezzo');
  assert.equal(cm.story, 'EP 2');
  assert.equal(cm.contact, 'studio');
  assert.equal(applyDraft(s, { ...emptyDraft(), title: '  ' }, NOW, rand), null);
});

test('edit a mission: fields and steps, undo restores', () => {
  const s = base();
  const d = draftFromMission(s.missions.lav);
  assert.equal(d.kind, 'edit');
  const next = { ...d, title: 'Lavatrice dei bianchi', weight: 1, day: '2026-12-23', steps: [d.steps[1], d.steps[0], { t: 'Piegare', done: false }, { t: ' ', done: false }] };
  const r = updateMission(s, 'lav', next);
  const m = apply(s, r.writes).missions.lav;
  assert.equal(m.title, 'Lavatrice dei bianchi');
  assert.equal(m.type, 'free');
  assert.equal(m.due, '2026-12-23');
  assert.deepEqual(m.steps.map(x => x.t), ['Stendere', 'Caricare', 'Piegare']);
  const ev = updateMission(s, 'lav', { ...d, event: true, day: '2026-12-24', time: '10:00' });
  assert.equal(apply(s, ev.writes).missions.lav.when, '2026-12-24T10:00');
  const s3 = apply(apply(s, r.writes), undoWrites(s, r.undo));
  assert.equal(s3.missions.lav.title, 'Lavatrice dei bianchi e stenderli');
});

test('where: a mission gets its place, changes it, loses it; untouched documents stay the same', () => {
  const s = base();
  const id = Object.keys(s.missions)[0], d = draftFromMission(s.missions[id]);
  assert.ok(!('placeId' in updateMission(s, id, d).writes[0].data));
  const a = updateMission(s, id, { ...d, placeId: 'castello' }).writes[0].data;
  assert.equal(a.placeId, 'castello');
  const s2 = { ...s, missions: { ...s.missions, [id]: { ...a, id } } };
  assert.equal(draftFromMission(s2.missions[id]).placeId, 'castello');
  assert.equal(updateMission(s2, id, { ...draftFromMission(s2.missions[id]), placeId: '' }).writes[0].data.placeId, '');
  const n = applyDraft(s, { ...emptyDraft(), title: 'Salvare Peach', placeId: 'castello' }, NOW, rand);
  assert.equal(n.writes[0].data.placeId, 'castello');
});
