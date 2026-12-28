// Dettagli di trofei e streak, e le missioni dei quartieri (grill-me con Pol del 24/12/2026). Calcoli puri.
import { addDays, gameDay, weekStart } from './dates.js';
import { flattenLog, activeDays, currentStreak, bestStreak } from './progress.js';
import { isDone, isBlocked } from './missions.js';
import { contactLevels, entryContact, missionContact } from './rules.js';
import { trophies } from './character.js';
import { newId } from './today.js';

const strip = ({ id, ...data }) => data;

// Com'erano registro e missioni alla fine di quel giorno: serve per sapere quando un trofeo è stato preso.
const asOf = ({ log, missions }, d) => ({
  log: Object.fromEntries(Object.entries(log || {}).filter(([k]) => k <= d)),
  missions: Object.fromEntries(Object.entries(missions).map(([id, m]) => [id, m.status === 'done' && m.doneAt && gameDay(Number(m.doneAt)) > d ? { ...m, status: 'open' } : m]))
});
const wonOn = (state, id) => Object.keys(state.log || {}).sort().find(d => trophies(asOf(state, d), d).find(x => x.id === id)?.done) || null;

const storyRace = missions => {
  const by = {};
  for (const m of Object.values(missions)) if (m.story && !m.dropped) (by[m.story] ??= []).push(m);
  return Object.values(by).filter(l => l.length > 1).map(l => ({ list: l, done: l.filter(m => m.status === 'done') }))
    .sort((a, b) => b.done.length / b.list.length - a.done.length / a.list.length || a.list.length - b.list.length)[0] || null;
};

// Un esagono per ogni giorno, ora o missione che serve; i trofei sì/no ne hanno uno solo.
// `fills`: cosa ha riempito ogni esagono pieno ({day} o {id}); `next`: la missione che riempie il prossimo.
export const trophyView = (state, day, id, ranked = []) => {
  const { log, missions } = state;
  const base = trophies(state, day).find(x => x.id === id);
  if (!base) return null;
  const entries = flattenLog(log || {}), closes = entries.filter(e => e.kind === 'mission');
  const byClose = list => list.map(e => (missions[e.missionId] ? { id: e.missionId } : { day: e.day }));
  const order = ranked.map(r => r.id);
  const nextOf = ok => order.find(x => ok(missions[x])) || Object.values(missions).find(m => ok(m) && !m.sos && !m.dropped && m.type !== 'evento' && !isDone(m, day) && !isBlocked(m, missions, Date.now()))?.id || null;
  const one = (fill, next) => ({ n: base.done ? 1 : 0, of: 1, fills: base.done && fill ? [fill] : [], next });
  let v;
  if (id === 'streak7' || id === 'streak30') {
    const of = id === 'streak7' ? 7 : 30, days = activeDays(entries), cur = currentStreak(days, day), set = new Set(days);
    const last = set.has(day) ? day : addDays(day, -1);
    v = { n: Math.min(of, cur), of, record: Math.min(of, bestStreak(days)), fills: Array.from({ length: Math.min(of, cur) }, (_, i) => ({ day: addDays(last, i - cur + 1) })), next: null };
    if (base.done) {
      const won = wonOn(state, id);
      v = { ...v, n: of, fills: Array.from({ length: of }, (_, i) => ({ day: addDays(won, i - of + 1) })) };
    }
  } else if (id === 'studio') {
    const fills = [];
    let mins = 0;
    for (const e of entries.filter(x => x.kind === 'time' && entryContact(x.contact) === 'studio').sort((a, b) => a.t - b.t)) {
      mins += e.mins || 0;
      while (fills.length < Math.min(10, Math.floor(mins / 60))) fills.push({ day: e.day });
    }
    v = { n: fills.length, of: 10, fills, next: nextOf(m => missionContact(m) === 'studio') };
  } else if (id === 'fifty') v = { n: Math.min(50, closes.length), of: 50, fills: byClose([...closes].sort((a, b) => a.t - b.t).slice(0, 50)), next: nextOf(() => true) };
  else if (id === 'lv5') {
    const [c, x] = Object.entries(contactLevels(entries)).sort((a, b) => b[1].level - a[1].level)[0];
    v = { n: Math.min(5, x.level), of: 5, fills: [], next: nextOf(m => missionContact(m) === c) };
  } else if (id === 'story') {
    const r = storyRace(missions);
    v = r ? { n: r.done.length, of: r.list.length, fills: r.done.map(m => ({ id: m.id })), next: nextOf(m => r.list.includes(m)) } : one(null, null);
  } else if (id === 'ep' || id === 'epout') {
    const m = missions[id === 'ep' ? 'e3' : 'e4'];
    v = one(m && { id: m.id }, m ? (isBlocked(m, missions, Date.now()) ? nextOf(x => x.story && x.story === m.story) || m.id : m.id) : null);
  } else if (id === 'boss') v = one(byClose(entries.filter(e => (e.kind === 'mission' || e.tag === 'branch') && missions[e.missionId]?.boss))[0], nextOf(m => m.boss));
  else v = one(byClose([...closes].sort((a, b) => a.t - b.t))[0], nextOf(() => true));
  return { id, title: base.title, done: base.done, day: base.done ? wonOn(state, id) : null, record: null, ...v };
};

// Streak: un mese di esagoni. `lv` = quanto hai fatto (1 poco, 2 medio, 3 tanto); `lk`/`rk` = legato al giorno prima/dopo.
export const XP_STEPS = [60, 180];
export const monthView = (log, day, ym = day.slice(0, 7)) => {
  const entries = flattenLog(log || {}), active = new Set(activeDays(entries)), xp = {};
  for (const e of entries) xp[e.day] = (xp[e.day] || 0) + (e.xp || 0);
  const first = `${ym}-01`, cells = [];
  for (let d = first; d.startsWith(ym); d = addDays(d, 1)) {
    const on = active.has(d), x = xp[d] || 0;
    cells.push({ day: d, on, lv: on ? 1 + XP_STEPS.filter(s => x >= s).length : 0, lk: on && active.has(addDays(d, -1)), rk: on && active.has(addDays(d, 1)), future: d > day });
  }
  const months = Object.keys(log || {}).filter(d => log[d].entries?.length).sort();
  return { ym, pad: Math.round((Date.parse(`${first}T12:00:00Z`) - Date.parse(`${weekStart(first)}T12:00:00Z`)) / 864e5), cells, prev: (months[0] || day).slice(0, 7) < ym, next: ym < day.slice(0, 7) };
};
export const dayLog = (log, d) => {
  const list = (log?.[d]?.entries || []).filter(e => e.xp || e.kind === 'mission').sort((a, b) => a.t - b.t);
  return { day: d, xp: list.reduce((s, e) => s + (e.xp || 0), 0), list };
};

// Quartieri: quelli già andati chiudendo la missione (campo `quarter`), e la missione nuova, subito tra le pescate di oggi.
export const quarterDone = missions => Object.values(missions).filter(m => m.quarter && m.status === 'done' && !m.dropped).map(m => m.quarter);
export const quarterMission = (missions, name) => Object.values(missions).find(m => m.quarter === name && m.status !== 'done' && !m.dropped) || null;
export const newQuarterMission = (name, title, mins, nowMs, rand) => ({ id: newId('q', nowMs, rand), data: { title, type: 'free', contact: 'salute', status: 'open', mins: Math.max(20, Math.min(180, mins)), energy: 2, steps: [], repeat: '', prereqId: '', prereqText: '', boss: false, meta: false, quarter: name, createdAt: nowMs } });

// ---------- pescate di oggi (scorri a destra) ----------
export const picksOf = (game, day) => (game?.picks?.day === day ? game.picks.ids || [] : []);
export const togglePick = (state, id, nowMs) => {
  const day = gameDay(nowMs), ids = picksOf(state.game, day), had = ids.includes(id), m = state.missions[id];
  if (!m) return null;
  const prev = state.game?.picks;
  const writes = [{ coll: 'game', id: 'picks', data: { day, ids: had ? ids.filter(x => x !== id) : [...ids, id] }, message: `${had ? 'Tolta da oggi' : 'In oggi'}: ${m.title}` }];
  const undo = { missions: {}, game: { picks: prev ? strip(prev) : null } };
  // Pescata adesso: se era messa in un altro giorno o più tardi, quel rinvio non vale più.
  if (!had && (m.plan || m.planAt)) {
    const { plan, planAt, ...data } = strip(m);
    writes.push({ coll: 'missions', id, data, message: `In oggi: ${m.title}` });
    undo.missions[id] = strip(m);
  }
  return { writes, undo, summary: { picked: !had } };
};

// Righe a nido d'ape: larghe quanto basta, sfalsate da sole perché alternano n e n-1.
export const combRows = of => {
  if (of <= 7) return [of];
  const w = of <= 12 ? 4 : of <= 30 ? 6 : 8, rows = [];
  for (let left = of, i = 0; left > 0; i++) { const n = Math.min(left, i % 2 ? w - 1 : w); rows.push(n); left -= n; }
  return rows;
};
