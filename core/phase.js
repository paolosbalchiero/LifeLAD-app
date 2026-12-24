// Le fasi della giornata (orari scelti da Pol il 24/12/2026, docs/design.md "Fasi della giornata").
// Servono a mettere una cosa in un momento senza un orario preciso: `planAt` di una missione è l'id di una fase
// oppure un orario "HH:MM", e vale insieme a `plan` (il giorno). I minuti sono quelli della giornata di LifeLAD,
// che va dalle 5 alle 5: l'1:00 di notte è 1500. Per cambiare gli orari basta questa tabella.
import { gameDay, minuteOfDay } from './dates.js';

const DAY_START = 300;
export const PHASES = [
  { id: 'mattina', start: 300 },
  { id: 'tarda-mattinata', start: 660 },
  { id: 'pranzo', start: 780 },
  { id: 'primo-pomeriggio', start: 870 },
  { id: 'tardo-pomeriggio', start: 990 },
  { id: 'prima-di-cena', start: 1110 },
  { id: 'cena', start: 1230 },
  { id: 'dopo-cena', start: 1290 },
  { id: 'serata', start: 1380 },
  { id: 'notte', start: 1500 }
];

const inGame = min => min < DAY_START ? min + 1440 : min;
const pad = n => String(n).padStart(2, '0');

export const gameMinute = ms => inGame(minuteOfDay(ms));
export const clock = min => `${pad(Math.floor(min / 60) % 24)}:${pad(min % 60)}`;
export const phaseOf = id => PHASES.find(p => p.id === id) || null;
export const phaseAt = min => PHASES.findLast(p => p.start <= min) || PHASES[0];
export const nextPhase = (min, ok = () => true) => PHASES.find(p => p.start > min && ok(p)) || null;

// Da quando vale un `planAt`, in minuti della giornata; null se è vuoto o scritto male.
export const atMinute = at => {
  const p = phaseOf(at);
  if (p) return p.start;
  const m = String(at || '').match(/^([01]\d|2[0-3]):([0-5]\d)$/);
  return m ? inGame(Number(m[1]) * 60 + Number(m[2])) : null;
};

// Rimandata a più tardi: fino ad allora non si propone. Una scadenza già arrivata vince su un giorno messo più avanti.
export const isLater = (m, nowMs) => {
  if (!m?.plan || !nowMs) return false;
  const day = gameDay(nowMs);
  if (m.plan > day) return !(m.due && !m.repeat && m.due <= day);
  const at = m.plan === day ? atMinute(m.planAt) : null;
  return at != null && at > gameMinute(nowMs);
};
