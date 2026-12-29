// Il foglio della domenica (Pol, 29/12/2026, docs/design.md "Domenica"): il riassunto grafico della settimana, per
// motivazione, incoraggiamento e traccia. Variante A della tavola docs/tavole/domenica.png: il totale con il confronto
// sulla settimana prima, sette colonne a strati coi colori dei contatti, il giorno migliore, i giorni attivi e il corpo.
// Niente proposte. Sale da sotto la domenica dalle 20, prima di Stasera; Visto sta in `game/sunday` ({week, seen}).
import { gameDay, minuteOfDay, addDays, weekStart } from './dates.js';
import { streakInfo, sleepHours } from './character.js';
import { trainedDays } from './trend.js';
import { trainingMission } from './workouts.js';
import { xpSlices } from './tiles.js';

export const SUNDAY_FROM = 20 * 60;
const isSunday = day => new Date(`${day}T12:00:00Z`).getUTCDay() === 0;
// Domenica dalle 20 alle 5 (il giorno di gioco finisce alle 5).
export const isSundayEvening = nowMs => { const day = gameDay(nowMs), min = minuteOfDay(nowMs); return isSunday(day) && (min >= SUNDAY_FROM || min < 300); };

const sumXp = list => (list || []).reduce((a, e) => a + (e.xp || 0), 0);
const mean = list => list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;

/// La settimana che finisce `day` (lunedì–domenica), in numeri e strati.
export const weekSummary = ({ log = {}, missions = {}, days = {} }, day) => {
  const from = weekStart(day), week = Array.from({ length: 7 }, (_, i) => addDays(from, i));
  const ent = d => log[d]?.entries || [];
  const xp = week.reduce((a, d) => a + sumXp(ent(d)), 0);
  const prev = week.reduce((a, d) => a + sumXp(ent(addDays(d, -7))), 0);
  const per = week.map(d => ({ day: d, xp: sumXp(ent(d)), slices: xpSlices(ent(d), missions, 0) }));
  const top = Math.max(...per.map(x => x.xp));
  const active = new Set(streakInfo(log, week[6]).week.filter(x => x.active).map(x => x.day));
  const sleeps = week.map(d => { const x = days[d] || {}; return x.sleepH != null ? Number(x.sleepH) : x.bed && x.wake ? sleepHours(x.bed, x.wake) : null; }).filter(v => v != null && !Number.isNaN(v));
  const steps = week.map(d => days[d]?.steps).filter(v => v != null).map(Number);
  const trained = trainedDays({ days, log, missions });
  const s = mean(sleeps), st = mean(steps);
  return {
    from, to: week[6], xp, prev, delta: prev ? Math.round((xp - prev) / prev * 100) : null,
    days: per.map(x => ({ ...x, best: top > 0 && x.xp === top, active: active.has(x.day) })),
    sleep: s == null ? null : Math.round(s * 10) / 10,
    steps: st == null ? null : Math.round(st),
    train: { n: week.filter(d => trained.has(d)).length, goal: Number(trainingMission(missions)?.times) || 0 }
  };
};

// La domenica dalle 20, finché non è visto.
export const sundayView = (state, nowMs) => {
  const day = gameDay(nowMs);
  if (!isSundayEvening(nowMs)) return null;
  const from = weekStart(day), g = state.game?.sunday;
  if (g?.week === from && g.seen) return null;
  return weekSummary(state, day);
};

export const seeSunday = (state, nowMs) => {
  const from = weekStart(gameDay(nowMs));
  return { writes: [{ coll: 'game', id: 'sunday', op: 'set', data: { week: from, seen: nowMs }, message: `Settimana vista: ${from}` }] };
};
