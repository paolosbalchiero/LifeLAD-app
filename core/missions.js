import { gameDay, weekStart } from './dates.js';
import { openKids } from './tree.js';

export const DURATION = { free: 15, secondaria: 45, storia: 60, evento: 60 };
export const WAIT_RX = /^(attendere|aspettare|aspetta|attendi)\b|in attesa|risposta d/i;

export const isWaitStep = s => s.wait === true || (s.wait !== false && WAIT_RX.test(s.t || ''));

// Ripetibili più volte a settimana (24/12): una missione sola con `times` (quante) e `runs` (ms di ogni volta fatta),
// al posto di "1 di 3", "2 di 3"… Fatta quando le volte di questa settimana bastano.
export const weekRuns = (m, day) => {
  const from = weekStart(day), list = Array.isArray(m.runs) ? m.runs : [];
  const n = list.filter(t => weekStart(gameDay(t)) === from).length;
  return n || (m.lastDone && m.lastDone >= from ? 1 : 0); // chiusa da una versione senza `runs`
};
export const perWeek = m => m.repeat === 'weekly' && Number(m.times) > 1 ? Number(m.times) : 0;
const repeatOn = (m, runs) => ({ ...m, runs, lastDone: runs.length ? gameDay(Math.max(...runs)) : '' });
// Fatta: il giorno in cui era stata messa non serve più.
const unplanned = m => m.plan || m.planAt ? { ...m, plan: '', planAt: '' } : m;
export const markRepeat = (m0, t) => markRun(unplanned(m0), t);
const markRun = (m, t) => perWeek(m)
  ? repeatOn(m, [...(m.runs || []).filter(x => t - x < 14 * 864e5 && x !== t), t])
  : { ...m, lastDone: gameDay(t) };
// Tolta una volta: quella più vicina all'ora della voce, o l'ultima.
export const unmarkRepeat = (m, t = null) => {
  if (!perWeek(m)) return { ...m, lastDone: '' };
  const runs = [...(m.runs || [])].sort((a, b) => a - b);
  if (runs.length) runs.splice(t == null ? runs.length - 1 : runs.reduce((k, x, i) => Math.abs(x - t) < Math.abs(runs[k] - t) ? i : k, 0), 1);
  return repeatOn(m, runs);
};
// Già fatta oggi, ma la settimana ne chiede altre: non la si ripropone nello stesso giorno.
export const restsToday = (m, day) => perWeek(m) > 0 && m.lastDone === day;

export const isDone = (m, day) =>
  m.status === 'done' ||
  (m.repeat === 'daily' && m.lastDone === day) ||
  (m.repeat === 'weekly' && (perWeek(m) ? weekRuns(m, day) >= perWeek(m) : !!m.lastDone && m.lastDone >= weekStart(day)));

export const unlockAt = (m, missions) => {
  if (m.unlockTs) return Number(m.unlockTs) || 0;
  const p = m.prereqId && missions[m.prereqId];
  return p && p.status === 'done' && m.after ? (Number(p.doneAt) || 0) + Number(m.after) * 60000 : 0;
};

export const isBlocked = (m, missions, nowMs) => {
  const p = m.prereqId && missions[m.prereqId];
  if (p && p.status !== 'done') return true;
  // Albero (26/12): aspetta i rami aperti; una tappa non ha lavoro suo e si chiude da sola.
  if (m.tappa || openKids(missions, m.id).length) return true;
  if (unlockAt(m, missions) > nowMs) return true;
  return !!(m.prereqText && !m.unlocked);
};

export const chunkOf = m => {
  const steps = m.steps || [];
  const i0 = steps.findIndex(s => !s.done);
  if (!steps.length || i0 < 0) return null;
  if (isWaitStep(steps[i0])) return { waiting: true, i0, t: steps[i0].t };
  if (!steps.some(isWaitStep) && !steps.some(s => s.min)) return null;
  const left = steps.filter((s, i) => i >= i0 && !isWaitStep(s)).length || 1;
  const per = Math.max(5, Math.min(60, Math.round((Number(m.mins) || DURATION[m.type] || 30) / left / 5) * 5));
  let i1 = i0, min = 0;
  for (let i = i0; i < steps.length && !isWaitStep(steps[i]); i++) {
    if (steps[i].done) continue;
    min += Number(steps[i].min) || per;
    i1 = i;
  }
  const next = steps.findIndex((s, i) => i > i1 && isWaitStep(s) && !s.done);
  return { i0, i1, min: Math.max(5, min), waitNext: next >= 0 ? steps[next].t : '' };
};

export const isWaiting = m => !!chunkOf(m)?.waiting;
