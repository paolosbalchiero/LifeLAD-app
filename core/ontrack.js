// Ricercato rifatto (regole §10, grill-me del 22/12): sei in pari con la giornata fissata?
// Fuori posto = blocchi fissati saltati (30 minuti dopo la fine) + scadute senza posto. Una stella ciascuna, massimo 5.
import { calendarDay, minuteOfDay } from './dates.js';
import { isDone } from './missions.js';

export const MARGIN_MIN = 30;
export const WORKED_MIN = 15;
export const MAX_OFF_STARS = 5;

// I blocchi della giornata proposta che si fissano: missioni e impegni con un'ora.
export const fixedBlocks = items => items
  .filter(i => i.id && ['main', 'chain', 'event'].includes(i.kind))
  .map(i => ({ id: i.id, start: i.start, end: i.end }));

const moved = (m, day) => (m.due && m.due > day) || (m.type === 'evento' && m.when && m.when.slice(0, 10) > day);

export const offTrack = ({ missions, log, game }, day, nowMs, dayplan = game?.dayplan) => {
  const nowMin = minuteOfDay(nowMs) + (calendarDay(nowMs) > day ? 1440 : 0);
  const blocks = dayplan?.day === day ? dayplan.blocks || [] : [];
  const today = log?.[day]?.entries || [];
  const worked = id => today.filter(e => e.kind === 'time' && e.missionId === id).reduce((s, e) => s + (e.mins || 0), 0);
  const running = game?.timer?.active ? game.timer.missionId : null;
  const resolved = m => !m || isDone(m, day) || m.dropped || moved(m, day) || worked(m.id) >= WORKED_MIN;
  const items = [];
  const seen = new Set();
  for (const b of blocks) {
    const m = missions[b.id];
    if (seen.has(b.id) || nowMin < b.end + MARGIN_MIN || resolved(m) || running === b.id) continue;
    seen.add(b.id);
    items.push({ id: b.id, why: 'skipped', start: b.start });
  }
  const placed = new Set(blocks.map(b => b.id));
  for (const m of Object.values(missions)) {
    if (seen.has(m.id) || placed.has(m.id) || m.repeat || m.again || isDone(m, day) || m.dropped) continue;
    const d = m.type === 'evento' && m.when ? m.when.slice(0, 10) : m.due;
    if (!d || d >= day) continue;
    items.push({ id: m.id, why: 'overdue', day: d });
  }
  items.sort((a, b) => (a.why === b.why ? 0 : a.why === 'skipped' ? -1 : 1) || (a.start ?? 0) - (b.start ?? 0) || String(a.day).localeCompare(String(b.day)));
  const stars = Math.min(MAX_OFF_STARS, items.length);
  return { stars, items, missions: items.map(i => i.id), priority: stars >= 3 };
};
