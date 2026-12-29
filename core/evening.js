// Il foglio della sera (Pol, 29/12/2026, docs/design.md "Stasera"): dalle 21:30 cosa hai fatto oggi e cosa c'è domani.
// Niente proposte: le missioni di domani le mette Pol (`plan`). Oggi non cambia. Visto sta in `game/evening` ({day, seen}).
import { gameDay, minuteOfDay, addDays } from './dates.js';
import { isDone } from './missions.js';
import { agendaDays } from './agenda.js';

export const EVENING_FROM = 21 * 60 + 30;
export const isEvening = nowMs => { const min = minuteOfDay(nowMs); return min >= EVENING_FROM || min < 300; };

// Dalle 21:30 alle 5, finché non è visto.
export const eveningView = (state, nowMs) => {
  const day = gameDay(nowMs), { missions, game } = state;
  if (!isEvening(nowMs) || (game?.evening?.day === day && game.evening.seen)) return null;
  const [today, next] = agendaDays(state, nowMs, { back: 0, ahead: 1 }).days;
  const done = [...today.events.filter(e => e.done).map(e => ({ id: e.id, xp: e.xp || 0 })), ...today.closed.map(x => ({ id: x.id, xp: x.xp }))];
  return {
    day, tomorrow: addDays(day, 1), done, xp: today.xp, mins: Object.values(today.mins).reduce((a, b) => a + b, 0),
    events: next.events.filter(e => !e.done).map(e => ({ id: e.id, time: e.time })),
    dues: next.dues.filter(id => missions[id].plan !== next.day),
    planned: Object.values(missions).filter(m => m.plan === next.day && m.type !== 'evento' && !m.dropped && !isDone(m, next.day)).map(m => m.id)
  };
};

export const seeEvening = (state, nowMs) => {
  const day = gameDay(nowMs);
  return { writes: [{ coll: 'game', id: 'evening', op: 'set', data: { day, seen: nowMs }, message: `Sera vista: ${day}` }] };
};
