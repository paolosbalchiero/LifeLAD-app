import { weekStart } from './dates.js';

export const DURATION = { free: 15, secondaria: 45, storia: 60, evento: 60 };
export const WAIT_RX = /^(attendere|aspettare|aspetta|attendi)\b|in attesa|risposta d/i;

export const isWaitStep = s => s.wait === true || (s.wait !== false && WAIT_RX.test(s.t || ''));

export const isDone = (m, day) =>
  m.status === 'done' ||
  (m.repeat === 'daily' && m.lastDone === day) ||
  (m.repeat === 'weekly' && !!m.lastDone && m.lastDone >= weekStart(day));

export const unlockAt = (m, missions) => {
  if (m.unlockTs) return Number(m.unlockTs) || 0;
  const p = m.prereqId && missions[m.prereqId];
  return p && p.status === 'done' && m.after ? (Number(p.doneAt) || 0) + Number(m.after) * 60000 : 0;
};

export const isBlocked = (m, missions, nowMs) => {
  const p = m.prereqId && missions[m.prereqId];
  if (p && p.status !== 'done') return true;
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
