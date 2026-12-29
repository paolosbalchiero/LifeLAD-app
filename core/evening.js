// La scelta della sera (Pol, 24/12/2026, docs/design.md "Funzionamento generale"): dalle 22 l'app mostra la giornata di
// domani e tre missioni tra cui scegliere la principale, o nessuna. La scelta sta in `game/plan` ({day, missionId, savedAt})
// e domani va in Adesso, dopo quello che scade in giornata. Tutto col nucleo, senza Claude.
import { gameDay, minuteOfDay, addDays } from './dates.js';
import { isDone } from './missions.js';
import { rankNext } from './next.js';
import { offTrack } from './ontrack.js';
import { startOnLine } from './today.js';
import { romeMs } from './phrase.js';

export const EVENING_FROM = 22 * 60;
export const EVENING_N = 3;
const HOURS = [11, 15, 18];
const strip = ({ id, ...data }) => data;

// Le missioni che domani si possono fare, nell'ordine di domani; al massimo una per storyline, così la scelta è vera.
export const candidatesFor = (state, day) => {
  const { missions } = state, seen = new Map();
  for (const h of HOURS) {
    const nowMs = romeMs(day, h * 60);
    const offIds = offTrack(state, day, nowMs).missions;
    for (const r of rankNext({ missions, day, nowMs, nowMin: h * 60, offIds })) if (!r.solo && !missions[r.id].repeat && !seen.has(r.id)) seen.set(r.id, r);
  }
  const out = [], stories = new Set();
  for (const r of [...seen.values()].sort((a, b) => a.level - b.level)) {
    const s = missions[r.id].story;
    if (s && stories.has(s)) continue;
    if (s) stories.add(s);
    out.push({ id: r.id, why: r.why });
    if (out.length === EVENING_N) break;
  }
  return out;
};

// Dalle 22 alle 5: { day, events, list, chosen } oppure null. `hidden`: la sera in cui l'hai tolta.
export const eveningView = (state, nowMs, hidden = null) => {
  const min = minuteOfDay(nowMs), today = gameDay(nowMs);
  if ((min < EVENING_FROM && min >= 300) || hidden === today) return null;
  const { missions, game } = state, day = addDays(today, 1);
  const list = candidatesFor(state, day), plan = game?.plan, m = plan?.day === day ? missions[plan.missionId] : null;
  const chosen = m && !m.dropped && !isDone(m, day) ? m.id : null;
  if (chosen && !list.some(x => x.id === chosen)) list.splice(0, list.length, { id: chosen, why: null }, ...list.slice(0, EVENING_N - 1));
  const events = Object.values(missions).filter(x => !x.dropped && startOnLine(x, day) != null && !isDone(x, day))
    .map(x => ({ id: x.id, start: startOnLine(x, day) })).sort((a, b) => a.start - b.start);
  return list.length || events.length ? { today, day, events, list, chosen } : null;
};

// Tocco: diventa la principale di domani; ritoccandola non c'è più nessuna scelta.
export const chooseMain = (state, id, nowMs) => {
  const m = state.missions[id], day = addDays(gameDay(nowMs), 1), prev = state.game?.plan;
  if (!m) return null;
  const off = prev?.day === day && prev.missionId === id;
  return {
    writes: [{ coll: 'game', id: 'plan', data: { day, missionId: off ? '' : id, savedAt: nowMs }, message: off ? 'Nessuna principale per domani' : `Principale di domani: ${m.title}` }],
    summary: { kind: 'main', chosen: !off },
    undo: { docs: [{ coll: 'game', id: 'plan', data: prev ? strip(prev) : null }] }
  };
};
