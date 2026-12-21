// La schermata Agenda (docs/design.md, tavola 7, A con la settimana di B): impegni, scadenze, giorni.
import { gameDay, addDays, weekStart, minuteOfDay, calendarDay } from './dates.js';
import { isDone } from './missions.js';
import { flattenLog } from './progress.js';
import { entryContact } from './rules.js';

export const TIMELINE_DAYS = 14;
const XP_STEPS = [60, 150, 300];
export const xpLevel = xp => !xp ? 0 : xp < XP_STEPS[0] ? 1 : xp < XP_STEPS[1] ? 2 : xp < XP_STEPS[2] ? 3 : 4;

const strip = ({ id, ...data }) => data;
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);

const parts = (state, nowMs) => {
  const day = gameDay(nowMs);
  const missions = Object.values(state.missions);
  const events = missions.filter(m => m.type === 'evento' && m.when)
    .map(m => ({ id: m.id, day: m.when.slice(0, 10), time: m.when.slice(11, 16), mins: Number(m.mins) || 60, done: isDone(m, day) }))
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
  const dues = missions.filter(m => m.due && m.type !== 'evento' && !isDone(m, day));
  const entries = flattenLog(state.log || {});
  const xpByDay = {};
  for (const e of entries) xpByDay[e.day] = (xpByDay[e.day] || 0) + (e.xp || 0);
  return { day, events, dues, entries, xpByDay };
};

const cell = (p, d) => ({
  day: d,
  xp: p.xpByDay[d] || 0,
  level: xpLevel(p.xpByDay[d] || 0),
  events: p.events.filter(e => e.day === d && !e.done).map(e => e.time),
  dues: p.dues.filter(m => m.due === d).length
});

export const agendaBoard = (state, nowMs, { week = 0, month = 0 } = {}) => {
  const p = parts(state, nowMs);
  const today = calendarDay(nowMs);
  const nowTime = `${String(Math.floor(minuteOfDay(nowMs) / 60)).padStart(2, '0')}:${String(minuteOfDay(nowMs) % 60).padStart(2, '0')}`;
  const upcoming = p.events.filter(e => !e.done && (e.day > today || (e.day === today && e.time >= nowTime)));
  const nextEv = upcoming[0];
  const next = nextEv ? {
    ...nextEv,
    inDays: dayDiff(today, nextEv.day),
    before: p.dues.filter(m => m.due <= nextEv.day).sort((a, b) => a.due.localeCompare(b.due) || (a.createdAt || 0) - (b.createdAt || 0)).map(m => m.id),
    late: p.dues.filter(m => m.due < p.day).length
  } : null;
  const timeline = Array.from({ length: TIMELINE_DAYS }, (_, i) => addDays(today, i)).map(d => ({
    day: d,
    events: upcoming.filter(e => e.day === d).map(e => e.id),
    dues: p.dues.filter(m => m.due === d).map(m => m.id)
  })).filter(x => x.day === today || x.events.length || x.dues.length);
  const ws = addDays(weekStart(p.day), 7 * week);
  const base = new Date(`${p.day.slice(0, 7)}-01T12:00:00Z`);
  base.setUTCMonth(base.getUTCMonth() + month);
  const first = `${base.getUTCFullYear()}-${String(base.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const cells = [];
  for (let d = weekStart(first); ; d = addDays(d, 1)) {
    if (d.slice(0, 7) > first.slice(0, 7) && cells.length % 7 === 0) break;
    cells.push({ ...cell(p, d), out: d.slice(0, 7) !== first.slice(0, 7) });
  }
  return {
    day: p.day, today, next,
    counts: { upcoming: upcoming.length, dues: p.dues.length },
    timeline,
    week: { start: ws, days: Array.from({ length: 7 }, (_, i) => cell(p, addDays(ws, i))) },
    month: { first, cells }
  };
};

export const dayDetail = (state, d, nowMs) => {
  const p = parts(state, nowMs);
  const entries = p.entries.filter(e => e.day === d).sort((a, b) => a.t - b.t);
  const mins = {};
  for (const e of entries) if (e.kind === 'time') { const c = entryContact(e.contact); if (c) mins[c] = (mins[c] || 0) + (e.mins || 0); }
  const closed = entries.filter(e => e.kind === 'mission' && e.missionId && state.missions[e.missionId]).map(e => ({ id: e.missionId, t: e.t }));
  return {
    day: d,
    past: d < p.day,
    isToday: d === p.day,
    xp: p.xpByDay[d] || 0,
    events: p.events.filter(e => e.day === d).map(e => ({ id: e.id, time: e.time, mins: e.mins, done: e.done })),
    dues: p.dues.filter(m => m.due === d).map(m => m.id),
    mins,
    closed,
    entries
  };
};

// Annulla una voce del registro, come in dashbored: se è una chiusura, la missione si riapre.
export const removeEntry = (state, d, entryId) => {
  const doc = state.log?.[d];
  const e = doc?.entries?.find(x => x.id === entryId);
  if (!e) return null;
  const writes = [];
  const prevMissions = {};
  const m = e.kind === 'mission' && e.missionId && state.missions[e.missionId];
  if (m) {
    prevMissions[m.id] = strip(m);
    writes.push({ coll: 'missions', id: m.id, data: m.repeat ? { ...strip(m), lastDone: '' } : { ...strip(m), status: 'open', doneAt: null }, message: `Riaperta: ${m.title}` });
  }
  const entries = doc.entries.filter(x => x.id !== entryId);
  writes.push(entries.length
    ? { coll: 'log', id: d, data: { ...strip(doc), entries }, message: `Voce annullata: ${e.label}` }
    : { coll: 'log', id: d, op: 'delete', message: `Voce annullata: ${e.label}` });
  return { writes, summary: { kind: 'remove', xp: -(e.xp || 0) }, undo: { missions: prevMissions, restore: { day: d, entries: [e] } } };
};
