// La schermata Agenda rifatta (docs/design.md, grill-me del 21/12, tavola 9): selettore Agenda | Calendario.
// Agenda: il prossimo impegno (che si espande), Saltati e scaduti, le prossime due settimane. Calendario: il mese.
import { uncooked } from './cook.js';
import { bodyDay } from './trend.js';
import { gameDay, addDays, weekStart, minuteOfDay, calendarDay, normalizeDay } from './dates.js';
import { isDone, unmarkRepeat } from './missions.js';
import { atMinute, clock, gameMinute, nextPhase } from './phase.js';
import { phaseFits } from './next.js';
import { flattenLog } from './progress.js';
import { entryContact, estimate } from './rules.js';
import { wanted } from './wanted.js';
import { distanceKm, walkMinutes } from './planner.js';
import { dayLineOf } from './today.js';

export const TIMELINE_DAYS = 14;
const XP_STEPS = [60, 150, 300];
export const xpLevel = xp => !xp ? 0 : xp < XP_STEPS[0] ? 1 : xp < XP_STEPS[1] ? 2 : xp < XP_STEPS[2] ? 3 : 4;
// Tempo libero per recuperare: al massimo 330 minuti di missioni al giorno (come il planner), dalle 9 alle 23:30,
// con un'ora libera prima dell'impegno.
export const DAY_CAP_MIN = 330;
const DAY_FROM = 9 * 60, DAY_TO = 23 * 60 + 30, BEFORE_EVENT = 60;

const strip = ({ id, ...data }) => data;
const dayDiff = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
const hm = min => `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const toMin = t => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const live = m => m.status !== 'done' && !m.repeat && !m.again;

const parts = (state, nowMs) => {
  const day = gameDay(nowMs);
  const today = calendarDay(nowMs);
  const nowTime = hm(minuteOfDay(nowMs));
  const missions = Object.values(state.missions);
  const events = missions.filter(m => m.type === 'evento' && m.when)
    .map(m => ({ id: m.id, day: m.when.slice(0, 10), time: m.when.slice(11, 16), mins: Number(m.mins) || 0, done: isDone(m, day) }))
    .sort((a, b) => (a.day + a.time).localeCompare(b.day + b.time));
  const passed = e => e.day < today || (e.day === today && e.time < nowTime);
  const dues = missions.filter(m => m.due && m.type !== 'evento' && !isDone(m, day));
  const entries = flattenLog(state.log || {});
  const xpByDay = {};
  for (const e of entries) xpByDay[e.day] = (xpByDay[e.day] || 0) + (e.xp || 0);
  // Saltati: impegni passati non chiusi. Scaduti: scadenze superate di missioni aperte, non ripetibili.
  // Col timer acceso non è saltato: si sta facendo (Pol, 30/12).
  const running = state.game?.timer?.active ? state.game.timer.missionId : null;
  const missed = events.filter(e => !e.done && passed(e) && e.id !== running).map(e => state.missions[e.id]);
  const overdue = dues.filter(m => live(m) && m.due < day);
  return { day, today, nowTime, events, passed, dues, entries, xpByDay, missed, overdue };
};

const cell = (p, d) => ({
  day: d,
  xp: p.xpByDay[d] || 0,
  level: xpLevel(p.xpByDay[d] || 0),
  events: p.events.filter(e => e.day === d && !e.done && !p.passed(e)).map(e => e.time),
  dues: d >= p.day ? p.dues.filter(m => m.due === d).length : 0,
  late: p.overdue.filter(m => m.due === d).length + p.missed.filter(m => m.when.slice(0, 10) === d).length
});

const freeBefore = (p, nowMs, ev) => {
  let tot = 0;
  for (let d = p.today; d <= ev.day; d = addDays(d, 1)) {
    const from = Math.max(DAY_FROM, d === p.today ? minuteOfDay(nowMs) : DAY_FROM);
    const to = Math.min(DAY_TO, d === ev.day ? toMin(ev.time) - BEFORE_EVENT : DAY_TO);
    tot += Math.min(DAY_CAP_MIN, Math.max(0, to - from));
  }
  return tot;
};

export const agendaBoard = (state, nowMs, { month = 0 } = {}) => {
  const p = parts(state, nowMs);
  const upcoming = p.events.filter(e => !e.done && !p.passed(e));
  const nextEv = upcoming[0];
  let next = null;
  if (nextEv) {
    const m = state.missions[nextEv.id];
    const places = state.places || {};
    const place = m.placeId && places[m.placeId];
    const home = Object.values(places).find(x => x.home);
    next = {
      ...nextEv,
      inDays: dayDiff(p.today, nextEv.day),
      where: place?.name || m.place || '',
      walk: (() => {
        const to = place?.lat != null ? place : m.lat != null ? m : null;
        return home?.lat != null && to ? walkMinutes(distanceKm({ lat: Number(home.lat), lon: Number(home.lon) }, { lat: Number(to.lat), lon: Number(to.lon) })) : null;
      })(),
      ready: (m.steps || []).map((s, i) => ({ i, t: s.t, min: Number(s.min) || 0, done: !!s.done })).filter(s => !s.done),
      // Da chiudere prima: il prerequisito aperto e le missioni aperte della sua storyline.
      before: Object.values(state.missions)
        .filter(x => x.id !== m.id && x.type !== 'evento' && live(x) && (x.id === m.prereqId || x.to === m.id || (m.story && x.story === m.story)))
        .sort((a, b) => (a.due || '9').localeCompare(b.due || '9') || (a.createdAt || 0) - (b.createdAt || 0))
        .map(x => x.id),
      links: [...(m.links || []), ...(m.link ? [{ u: m.link }] : [])].map(l => l.u).filter(u => /^https?:\/\//.test(u || ''))
    };
  }
  const w = new Set(wanted(state.missions, p.entries, p.day).missions);
  const dateOf = m => m.type === 'evento' ? m.when.slice(0, 10) : m.due;
  const lateList = [...p.missed, ...p.overdue]
    .sort((a, b) => (w.has(b.id) - w.has(a.id)) || dateOf(b).localeCompare(dateOf(a)) || (a.createdAt || 0) - (b.createdAt || 0));
  const timeline = Array.from({ length: TIMELINE_DAYS }, (_, i) => addDays(p.today, i)).map(d => ({
    day: d,
    events: upcoming.filter(e => e.day === d).map(e => e.id),
    dues: p.dues.filter(m => m.due === d).map(m => m.id)
  })).filter(x => x.day === p.today || x.events.length || x.dues.length);
  const base = new Date(`${p.day.slice(0, 7)}-01T12:00:00Z`);
  base.setUTCMonth(base.getUTCMonth() + month);
  const first = `${base.getUTCFullYear()}-${String(base.getUTCMonth() + 1).padStart(2, '0')}-01`;
  const cells = [];
  for (let d = weekStart(first); ; d = addDays(d, 1)) {
    if (d.slice(0, 7) > first.slice(0, 7) && cells.length % 7 === 0) break;
    cells.push({ ...cell(p, d), out: d.slice(0, 7) !== first.slice(0, 7) });
  }
  return {
    day: p.day, today: p.today, next,
    late: {
      ids: lateList.map(m => m.id),
      mins: lateList.reduce((s, m) => s + estimate(m), 0),
      free: nextEv ? freeBefore(p, nowMs, nextEv) : null,
      need: next ? lateList.filter(m => next.before.includes(m.id)).map(m => m.id) : []
    },
    counts: { upcoming: upcoming.length, late: lateList.length },
    timeline,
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
    events: p.events.filter(e => e.day === d && (e.done || !p.passed(e))).map(e => ({ id: e.id, time: e.time, mins: e.mins, done: e.done })),
    dues: d >= p.day ? p.dues.filter(m => m.due === d).map(m => m.id) : [],
    late: [...p.missed.filter(m => m.when.slice(0, 10) === d), ...p.overdue.filter(m => m.due === d)].map(m => m.id),
    mins,
    closed,
    entries
  };
};

// ---------- Agenda nuova (review del 24/12): giorni che scorrono ----------
// Ogni giorno: impegni, scadenze, missioni messe in quel giorno (campo `plan`, senza ora), saltate e scadute,
// e per i giorni passati e oggi quello che hai fatto (chiuse, minuti per contatto, voci del registro, XP).
// Una missione messa in un giorno e non fatta torna oggi ("da ieri"), senza stelle.
export const agendaDays = (state, nowMs, { back = 7, ahead = 21 } = {}) => {
  const p = parts(state, nowMs);
  const plans = Object.values(state.missions).filter(m => m.plan && m.status !== 'done' && m.type !== 'evento' && (!m.repeat || (m.plan >= p.day && !isDone(m, p.day))));
  const days = [];
  for (let i = -back; i <= ahead; i++) {
    const d = addDays(p.day, i);
    const isToday = d === p.day, past = d < p.day;
    const events = p.events.filter(e => e.day === d).map(e => ({ id: e.id, time: e.time, mins: e.mins, done: e.done, passed: p.passed(e) }));
    const dues = past ? [] : p.dues.filter(m => m.due === d && live(m)).map(m => m.id);
    const planned = past ? [] : plans.filter(m => (isToday ? m.plan <= d : m.plan === d) && !dues.includes(m.id)).map(m => ({ id: m.id, from: m.plan < d ? m.plan : null, at: m.plan === d ? m.planAt || '' : '' }))
      .sort((a, b) => (atMinute(a.at) ?? 0) - (atMinute(b.at) ?? 0));
    const late = past ? [...p.missed.filter(m => m.when.slice(0, 10) === d), ...p.overdue.filter(m => m.due === d)].map(m => m.id) : [];
    const entries = p.entries.filter(e => e.day === d).sort((a, b) => a.t - b.t);
    // Un impegno chiuso è una riga sola (24/12): la chiusura va sull'impegno, non in una seconda riga.
    const evIds = new Map(events.map(e => [e.id, e]));
    const closed = entries.filter(e => e.kind === 'mission' && e.missionId && state.missions[e.missionId]).map(e => ({ id: e.missionId, t: e.t, xp: e.xp || 0 }))
      .filter(x => { const ev = evIds.get(x.id); if (ev && ev.xp == null) { ev.xp = x.xp; return false; } return true; });
    const mins = {};
    for (const e of entries) if (e.kind === 'time') { const c = entryContact(e.contact); if (c) mins[c] = (mins[c] || 0) + (e.mins || 0); }
    const body = past || isToday ? bodyDay(state.days, d) : null;
    // L'allenamento che ha chiuso la missione è già tra le fatte.
    const workouts = (body?.workouts || []).filter(w => !(w.m && closed.some(x => x.id === w.m)));
    const felt = !!body && (body.sleepH != null || body.energy != null || body.mood != null || body.steps != null || body.ask);
    days.push({ day: d, isToday, body: felt ? body : null, workouts, past, events, dues, planned, late, closed, mins, entries, xp: p.xpByDay[d] || 0,
      empty: !events.length && !dues.length && !planned.length && !late.length && !entries.length && !felt && !workouts.length });
  }
  return { today: p.day, days };
};

// Un giorno visto da Oggi, scorrendo la barra (Pol, 25/12): la linea e le cose di quel giorno. Gli impegni sono quelli
// della linea (prima delle 5 è ancora la sera prima); quelli saltati stanno solo tra i fuori posto.
export const DAYS_AHEAD = 60;
export const dayView = (state, day, nowMs) => {
  const n = dayDiff(gameDay(nowMs), day);
  const d = agendaDays(state, nowMs, { back: -n, ahead: n }).days[0];
  const line = dayLineOf(state, day, nowMs);
  const known = new Map(d.events.map(e => [e.id, e]));
  const xpOf = id => d.entries.find(e => e.kind === 'mission' && e.missionId === id)?.xp;
  const events = [...line.passedEvents, ...line.events].sort((a, b) => a.start - b.start).filter(e => !d.late.includes(e.id))
    .map(e => known.get(e.id) ?? { id: e.id, time: hm(e.start % 1440), mins: e.end - e.start, done: e.done, xp: xpOf(e.id) });
  const ids = new Set(events.map(e => e.id));
  const closed = d.closed.filter(x => !ids.has(x.id));
  return { ...d, rel: line.rel, line, events, closed, done: closed.length + events.filter(e => e.done).length };
};
// Fin dove si scorre: dal primo giorno del registro a due mesi avanti.
export const dayBounds = (state, nowMs) => {
  const today = gameDay(nowMs);
  const first = Object.keys(state.log || {}).filter(d => state.log[d]?.entries?.length).sort()[0] || today;
  return { from: first < today ? first : today, to: addDays(today, DAYS_AHEAD) };
};

// Sposta (Pol, 24/12): una missione in un giorno, volendo con un momento (`at`: una fase o "HH:MM").
// Un impegno cambia giorno e tiene l'ora, se non gliene si dà un'altra. Per il resto il giorno è un'intenzione
// (`plan`, `planAt`): la scadenza si sposta solo se cadrebbe prima, e chi non ce l'ha non ne riceve una finta.
export const moveMission = (state, id, { day: dayIn, at = '' }) => {
  const m = state.missions[id];
  const day = normalizeDay(dayIn);
  if (!m || !day || (at && atMinute(at) == null)) return null;
  const data = strip(m);
  if (m.type === 'evento' && m.when) {
    data.when = `${day}${at ? `T${clock(atMinute(at))}` : m.when.slice(10)}`;
    if (m.due) data.due = day;
  } else {
    if (m.due && !m.repeat && m.due < day) data.due = day;
    data.plan = day;
    data.planAt = at;
  }
  return {
    writes: [{ coll: 'missions', id, data, message: `Spostata al ${day}${at ? ` (${at})` : ''}: ${m.title}` }],
    summary: { kind: 'move', day, at },
    undo: { missions: { [id]: strip(m) } }
  };
};

// Toglie il giorno e il momento; la scadenza resta.
export const unplanMission = (state, id) => {
  const m = state.missions[id];
  return m ? {
    writes: [{ coll: 'missions', id, data: { ...strip(m), plan: '', planAt: '' }, message: `Tolta dal giorno: ${m.title}` }],
    summary: { kind: 'plan', day: '' },
    undo: { missions: { [id]: strip(m) } }
  } : null;
};

// Le scelte rapide dello swipe: "più tardi oggi" (la prossima fase) e "domani"; null quando non cambierebbero niente.
export const quickMoves = (m, nowMs) => {
  const day = gameDay(nowMs), cal = calendarDay(nowMs), now = gameMinute(nowMs);
  if (m.type === 'evento' && m.when) {
    // Un impegno sta sul calendario vero: la notte dopo mezzanotte è già il giorno dopo.
    const start = Date.parse(`${m.when.slice(0, 10)}T12:00:00Z`) / 864e5 * 1440 + Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16));
    const today = Date.parse(`${day}T12:00:00Z`) / 864e5 * 1440;
    const min = start - today, tomorrow = addDays(cal, 1);
    const p = min < 1740 ? nextPhase(Math.max(now, min)) : null;
    return {
      later: p ? { phase: p.id, day: p.start >= 1440 ? addDays(day, 1) : day, at: clock(p.start) } : null,
      tomorrow: m.when.slice(0, 10) === tomorrow ? null : { day: tomorrow, at: '' }
    };
  }
  const p = nextPhase(Math.max(now, m.plan === day ? atMinute(m.planAt) ?? 0 : 0), x => phaseFits(m, x, Number(day.slice(5, 7)) - 1)), tomorrow = addDays(day, 1);
  return {
    later: p ? { phase: p.id, day, at: p.id } : null,
    tomorrow: m.plan === tomorrow && !m.planAt ? null : { day: tomorrow, at: '' }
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
  const uc = m ? uncooked(state, m) : null;
  if (m) {
    prevMissions[m.id] = strip(m);
    writes.push({ coll: 'missions', id: m.id, data: m.repeat ? unmarkRepeat(strip(m), e.t) : { ...strip(m), status: 'open', doneAt: null, ...(uc ? { cook: uc.cook } : {}) }, message: `Riaperta: ${m.title}` }, ...(uc?.writes || []));
  }
  const entries = doc.entries.filter(x => x.id !== entryId);
  writes.push(entries.length
    ? { coll: 'log', id: d, data: { ...strip(doc), entries }, message: `Voce annullata: ${e.label}` }
    : { coll: 'log', id: d, op: 'delete', message: `Voce annullata: ${e.label}` });
  return { writes, summary: { kind: 'remove', xp: -(e.xp || 0) }, undo: { missions: prevMissions, restore: { day: d, entries: [e] }, ...(uc ? { docs: uc.docs } : {}) } };
};
