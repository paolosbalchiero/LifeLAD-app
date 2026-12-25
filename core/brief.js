// Il brief del mattino (Pol, 25/12/2026): lo scrive Claude in `game/brief` ({day, ids[], mails[{t, who, at, missionId, u}], savedAt}).
// La catena delle missioni della mattina; impegni e scadenze si calcolano qui, così sono sempre quelli veri.
import { gameDay, minuteOfDay } from './dates.js';
import { isDone } from './missions.js';
import { dayLineOf } from './today.js';

export const BRIEF_END = 12 * 60;
const STAY = 2 * 3600e3;

// Resta fino a mezzogiorno, o due ore dalla prima volta che lo vedi se ti svegli tardi (`seenAt`); via quando le missioni
// sono tutte chiuse o quando lo togli (`hidden`: il giorno in cui l'hai tolto).
export const briefView = ({ missions, log, game, days }, nowMs, { hidden = null, seenAt = null } = {}) => {
  const b = game?.brief, day = gameDay(nowMs);
  if (!b || b.day !== day || hidden === day) return null;
  if (minuteOfDay(nowMs) >= BRIEF_END && nowMs - (seenAt ?? nowMs) >= STAY) return null;
  const chain = (b.ids || []).filter(id => missions[id] && !missions[id].dropped).slice(0, 3).map(id => ({ id, done: isDone(missions[id], day) }));
  const line = dayLineOf({ missions, log, game, days }, day, nowMs);
  const events = line.events.filter(e => e.end > line.nowMin).map(e => ({ id: e.id, start: e.start }));
  const mails = (b.mails || []).filter(x => x?.t).slice(0, 5).map(x => ({ t: x.t, who: x.who || '', at: x.at || '', id: missions[x.missionId] ? x.missionId : null, u: /^https:\/\/mail\.google\.com\//.test(x.u || '') ? x.u : null }));
  if (chain.length ? chain.every(x => x.done) : !events.length && !line.dues.length && !mails.length) return null;
  return { day, chain, events, dues: line.dues, mails };
};
