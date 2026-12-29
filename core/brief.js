// Il resoconto del mattino (Pol, 29/12/2026): cosa ha controllato Claude, cosa ha trovato, cosa ha cambiato e cosa non
// gli è riuscito. Niente missioni proposte: quelle le organizza Pol. Lo scrive tools/mattina.mjs in `game/brief`:
// {day, savedAt, calendar: {n, changes: [{id, k: new|moved, from?}]}, mail: {n, list: [{t, who, at, missionId, u}]}, dishes, notes: []};
// `n: null` = controllo non riuscito. `seen` = quando Pol ha toccato Visto.
import { gameDay } from './dates.js';
import { isEvening } from './evening.js';

const strip = ({ id, ...data }) => data;
const count = n => n === null || Number.isFinite(n) ? n : null;

// Finché non è visto, fino alle 21:30: poi tocca al foglio della sera. I brief scritti prima del 29/12 non hanno i controlli: non si mostrano.
export const briefView = ({ missions, game }, nowMs) => {
  const b = game?.brief;
  if (!b?.calendar || !b.mail || b.day !== gameDay(nowMs) || b.seen || isEvening(nowMs)) return null;
  return {
    day: b.day, savedAt: b.savedAt,
    calendar: { n: count(b.calendar.n), changes: (b.calendar.changes || []).filter(c => missions[c.id] && !missions[c.id].dropped) },
    mail: { n: count(b.mail.n), list: (b.mail.list || []).filter(x => x?.t).slice(0, 5).map(x => ({ t: x.t, who: x.who || '', at: x.at || '', id: missions[x.missionId] ? x.missionId : null, u: /^https:\/\/mail\.google\.com\//.test(x.u || '') ? x.u : null })) },
    dishes: Number(b.dishes) || 0,
    notes: (b.notes || []).filter(x => typeof x === 'string' && x)
  };
};

// Visto: vale su tutti i dispositivi.
export const seeBrief = (state, nowMs) => {
  const b = state.game?.brief;
  return b && !b.seen ? { writes: [{ coll: 'game', id: 'brief', op: 'set', data: { ...strip(b), seen: nowMs }, message: `Resoconto visto: ${b.day}` }] } : null;
};
