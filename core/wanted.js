import { addDays } from './dates.js';

export const MAX_STARS = 5;
export const PRIORITY_STARS = 3;

export const isStarted = (mission, startedIds) =>
  startedIds.has(mission.id) || (mission.steps ?? []).some(s => s.done && !s.wait);

export const wanted = (missions, logEntries, today) => {
  const timed = new Set(logEntries.filter(e => e.kind === 'time' && e.missionId).map(e => e.missionId));
  const soon = addDays(today, 1);
  const list = Object.values(missions)
    .filter(m => m.status !== 'done' && !m.repeat && m.due)
    .filter(m => m.due < today || (m.due <= soon && !isStarted(m, timed)))
    .sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  return { stars: Math.min(MAX_STARS, list.length), missions: list.map(m => m.id), priority: list.length >= PRIORITY_STARS };
};
