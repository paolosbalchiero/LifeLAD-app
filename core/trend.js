// Andamento del Personaggio (grill-me del 25/12/2026): 28 giorni, un segno al giorno, e l'anno, un segno a settimana.
// Confronto solo con se stesso, e solo quando ci sono abbastanza giorni da tutte e due le parti.
import { addDays, weekStart, gameDay } from './dates.js';
import { hmToMin, minToHm, sleepHours } from './character.js';
import { workoutCounts, trainingMission } from './workouts.js';
import { flattenLog } from './progress.js';

export const SPAN = 28, ENOUGH = 10, MEASURES = ['sleep', 'energy', 'train', 'body'];
const num = v => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
const has = list => list.filter(v => v != null);
const mean = list => { const v = has(list); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
const median = list => { const v = has(list).sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : null; };

export const bodyDay = (days, day) => {
  const x = days?.[day] || {};
  return { day, sleepH: num(x.sleepH) ?? sleepHours(x.bed, x.wake), bed: x.bed || null, wake: x.wake || null, energy: num(x.energy), mood: num(x.mood), steps: num(x.steps), kcal: num(x.activeKcal), hr: num(x.restHR), workouts: x.workouts || [], ask: !!x.watch };
};
const span = (days, to, n) => Array.from({ length: n }, (_, i) => bodyDay(days, addDays(to, i - n + 1)));

// L'ora in cui vai a letto: la mediana, contata da mezzogiorno così 23:30 e 6:00 stanno in fila.
export const usualBed = rows => { const m = median(rows.map(r => r.bed ? (hmToMin(r.bed) + 720) % 1440 : null)); return m == null ? null : minToHm(m + 720); };

const KEY = { sleep: 'sleepH', energy: 'energy', body: 'steps' };
const SECOND = { energy: 'mood', body: 'hr' };
const compare = (now, was) => {
  const a = mean(now), b = mean(was);
  if (has(now).length < ENOUGH || has(was).length < ENOUGH || !b) return null;
  return { was: b, dir: Math.abs(a - b) / b < 0.03 ? 0 : a > b ? 1 : -1 };
};

// I giorni con un allenamento: dal Watch, o dalla missione chiusa a mano.
export const trainedDays = ({ days, log, missions }) => {
  const m = trainingMission(missions), set = new Set();
  for (const [d, x] of Object.entries(days || {})) if ((x.workouts || []).some(workoutCounts)) set.add(d);
  if (m) for (const e of flattenLog(log || {})) if (e.kind === 'mission' && e.missionId === m.id) set.add(gameDay(e.t));
  return set;
};
const kindsIn = (days, from, to) => {
  const n = {};
  for (const [d, x] of Object.entries(days || {})) if (d >= from && d <= to) for (const w of x.workouts || []) if (workoutCounts(w)) n[w.k] = (n[w.k] || 0) + 1;
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([k, c]) => ({ k, n: c }));
};

export const trend = (state, day) => {
  const { days, missions } = state;
  const now = span(days, day, SPAN), was = span(days, addDays(day, -SPAN), SPAN);
  const ws = weekStart(day), set = trainedDays(state), goal = Number(trainingMission(missions)?.times) || 0;
  const week = (from, extra) => ({ from, to: addDays(from, 6), n: Array.from({ length: 7 }, (_, i) => addDays(from, i)).filter(d => set.has(d)).length, ...extra });
  const weeks = [21, 14, 7, 0].map(k => week(addDays(ws, -k)));
  const one = k => ({ avg: mean(now.map(r => r[KEY[k]])), n: has(now.map(r => r[KEY[k]])).length, vs: compare(now.map(r => r[KEY[k]]), was.map(r => r[KEY[k]])) });
  return {
    day, rows: now,
    sleep: { ...one('sleep'), bed: usualBed(now) },
    energy: { ...one('energy'), mood: mean(now.map(r => r.mood)) },
    body: { ...one('body'), hr: mean(now.map(r => r.hr)), kcal: mean(now.map(r => r.kcal)) },
    train: { n: weeks.at(-1).n, goal, weeks, kinds: kindsIn(days, addDays(day, 1 - SPAN), day) }
  };
};

// Le 24 ore di una misura: il giorno chiesto se ha il dato, altrimenti l'ultimo che ce l'ha; prima e dopo saltano i vuoti.
export const dayTrend = (x, k, day = null) => {
  const full = r => (k === 'train' ? r.workouts.some(workoutCounts) : r[KEY[k]] != null || (k === 'energy' && r.mood != null));
  const list = x.rows.filter(full), r = list.find(q => q.day === day) || list.at(-1) || null, i = list.indexOf(r);
  return { row: r, prev: list[i - 1]?.day ?? null, next: r ? list[i + 1]?.day ?? null : null };
};

export const YEAR_WEEKS = 52;
export const yearTrend = (state, day, k) => {
  const ws = weekStart(day), set = k === 'train' ? trainedDays(state) : null;
  const weeks = Array.from({ length: YEAR_WEEKS }, (_, i) => {
    const from = addDays(ws, 7 * (i - YEAR_WEEKS + 1)), ds = Array.from({ length: 7 }, (_, j) => addDays(from, j)).filter(d => d <= day);
    if (set) { const n = ds.filter(d => set.has(d)).length; return { from, n, v: n }; }
    const rs = ds.map(d => bodyDay(state.days, d)), v = has(rs.map(r => r[KEY[k]]));
    return { from, n: v.length, v: mean(v), s: mean(rs.map(r => r[SECOND[k]])) };
  });
  const from = weeks[0].from;
  const rows = Object.keys(state.days || {}).filter(d => d >= from && d <= day).map(d => bodyDay(state.days, d));
  return { weeks, n: set ? weeks.reduce((a, w) => a + w.n, 0) : has(rows.map(r => r[KEY[k]])).length, avg: set ? null : mean(rows.map(r => r[KEY[k]])), bed: k === 'sleep' ? usualBed(rows) : null, mood: k === 'energy' ? mean(rows.map(r => r.mood)) : null, hr: k === 'body' ? mean(rows.map(r => r.hr)) : null, kinds: set ? kindsIn(state.days, from, day) : [] };
};

// Lo storico dell'anno: un mese per riga, dal più recente; i mesi vuoti non ci sono.
export const monthTrend = (state, day, k) => {
  const set = k === 'train' ? trainedDays(state) : null, out = [];
  for (let i = 0, ym = day.slice(0, 7); i < 12; i++, ym = addDays(`${ym}-01`, -1).slice(0, 7)) {
    const ds = Object.keys(state.days || {}).filter(d => d.startsWith(ym) && d <= day);
    if (set) { const n = [...set].filter(d => d.startsWith(ym) && d <= day).length; if (n) out.push({ ym, n, v: n, kinds: kindsIn(state.days, `${ym}-01`, `${ym}-31`) }); continue; }
    const rs = ds.map(d => bodyDay(state.days, d)), v = has(rs.map(r => r[KEY[k]]));
    if (v.length) out.push({ ym, n: v.length, v: mean(v), bed: k === 'sleep' ? usualBed(rs) : null, mood: k === 'energy' ? mean(rs.map(r => r.mood)) : null, hr: k === 'body' ? mean(rs.map(r => r.hr)) : null });
  }
  return out;
};
