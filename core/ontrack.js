// Ricercato rifatto (regole §10, grill-me del 22/12): sei in pari con la giornata fissata?
// Fuori posto = impegni con l'ora saltati (30 minuti dopo la fine) + scadute senza una data nuova. Una stella ciascuna, massimo 5.
import { calendarDay, minuteOfDay } from './dates.js';
import { isDone } from './missions.js';

export const MARGIN_MIN = 30;
export const WORKED_MIN = 15;
export const MAX_OFF_STARS = 5;

export const offTrack = ({ missions, log, game }, day, nowMs) => {
  const nowMin = minuteOfDay(nowMs) + (calendarDay(nowMs) > day ? 1440 : 0);
  const today = log?.[day]?.entries || [];
  const worked = id => today.filter(e => e.kind === 'time' && e.missionId === id).reduce((s, e) => s + (e.mins || 0), 0);
  const running = game?.timer?.active ? game.timer.missionId : null;
  const items = [];
  for (const m of Object.values(missions)) {
    if (m.repeat || m.again || isDone(m, day) || m.dropped || running === m.id || worked(m.id) >= WORKED_MIN) continue;
    const ev = m.type === 'evento' && m.when;
    const d = ev ? m.when.slice(0, 10) : m.due;
    if (!d || d > day) continue;
    if (d === day) {
      if (!ev) continue;
      const start = Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16));
      if (nowMin >= start + (Number(m.mins) || 60) + MARGIN_MIN) items.push({ id: m.id, why: 'skipped', start });
      continue;
    }
    items.push({ id: m.id, why: 'overdue', day: d });
  }
  items.sort((a, b) => (a.why === b.why ? 0 : a.why === 'skipped' ? -1 : 1) || (a.start ?? 0) - (b.start ?? 0) || String(a.day).localeCompare(String(b.day)));
  const stars = Math.min(MAX_OFF_STARS, items.length);
  return { stars, items, missions: items.map(i => i.id), priority: stars >= 3 };
};
