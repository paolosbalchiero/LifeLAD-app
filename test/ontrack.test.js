import { test } from 'node:test';
import assert from 'node:assert/strict';
import { offTrack, buildToday } from '../core/index.js';

const DAY = '2026-12-22';
const at = hm => Date.parse(`${DAY}T${hm}:00+01:00`);
const ms = () => ({
  ev1: { id: 'ev1', title: 'Call', type: 'evento', when: `${DAY}T10:00`, mins: 60, status: 'open' },
  ev2: { id: 'ev2', title: 'Dentista', type: 'evento', when: `${DAY}T15:00`, status: 'open' },
  od: { id: 'od', title: 'Scaduta', status: 'open', due: '2026-12-18' },
  old: { id: 'old', title: 'Evento passato', type: 'evento', when: '2026-12-20T10:00', status: 'open' },
  rep: { id: 'rep', title: 'Ripetibile', repeat: 'daily', due: '2026-12-01', status: 'open' },
  td: { id: 'td', title: 'Scade oggi', due: DAY, status: 'open' }
});

test('skipped appointments 30 minutes after the end, overdue without a new date', () => {
  const s = { missions: ms(), log: {}, game: {} };
  assert.deepEqual(offTrack(s, DAY, at('11:20')).missions, ['od', 'old']);
  const r = offTrack(s, DAY, at('11:31'));
  assert.deepEqual(r.missions, ['ev1', 'od', 'old']);
  assert.equal(r.items[0].why, 'skipped');
  assert.equal(offTrack(s, DAY, at('16:31')).stars, 4);
});

test('closing, moving, 15 minutes, running or dropping remove a star', () => {
  const m = ms();
  m.ev1.status = 'done';
  m.od.due = '2026-12-24';
  m.old.dropped = true; m.old.status = 'done';
  const log = { [DAY]: { entries: [{ kind: 'time', missionId: 'ev2', mins: 15 }] } };
  assert.deepEqual(offTrack({ missions: m, log, game: {} }, DAY, at('21:00')).missions, []);
  const m2 = ms();
  assert.ok(!offTrack({ missions: m2, log: {}, game: { timer: { active: true, missionId: 'od' } } }, DAY, at('09:00')).missions.includes('od'));
});

test('buildToday: then has 3 rows without times, line has appointments and deadlines', () => {
  const missions = {
    a: { id: 'a', title: 'A', contact: 'studio', type: 'secondaria', mins: 30, status: 'open' },
    b: { id: 'b', title: 'B', contact: 'crew', type: 'secondaria', mins: 30, status: 'open' },
    c: { id: 'c', title: 'C', contact: 'banca', type: 'secondaria', mins: 30, status: 'open', due: '2026-12-23' },
    d: { id: 'd', title: 'D', contact: 'safehouse', type: 'free', mins: 15, status: 'open' },
    e: { id: 'e', title: 'E', contact: 'officina', type: 'secondaria', mins: 30, status: 'open' },
    ev: { id: 'ev', title: 'Treno', contact: 'crew', type: 'evento', when: `${DAY}T19:34`, mins: 60, status: 'open' }
  };
  const t = buildToday({ missions, log: {}, game: {}, nowMs: at('10:00') });
  assert.ok(t.now);
  assert.equal(t.then.length, 3);
  assert.ok(!t.then.some(x => x.id === t.now.id));
  assert.deepEqual(t.line.events.map(e => e.id), ['ev']);
  assert.deepEqual(t.line.dues.map(x => x.id), ['c']);
  assert.equal(t.wanted.stars, 0);
});
