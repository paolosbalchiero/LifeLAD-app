// Righe trascinabili (grill-me del 24/12, docs/design.md): quali azioni offre una riga, a seconda della missione.
// A sinistra le caselle (fino in fondo vale la prima, se è Fatta), a destra la missione entra nella giornata di oggi
// (Pol, 24/12: si pesca quello che ispira) o ne esce; il timer resta sul tondo col triangolo.
import { isDone, isBlocked } from './missions.js';

export const swipeActions = (m, { missions, day, nowMs, past = false, picks = [] }) => {
  if (!m) return { left: [], full: null, right: null };
  if (isDone(m, day)) return { left: m.tappa ? ['more'] : ['reopen', 'more'], full: null, right: null };
  // Riga del Diario di una missione che si ripete ed è di nuovo aperta: si guarda e basta.
  if (past) return { left: ['more'], full: null, right: null };
  if (isBlocked(m, missions, nowMs)) return { left: ['move', 'more'], full: null, right: null };
  return { left: ['close', 'move', 'more'], full: 'close', right: m.type === 'evento' ? null : picks.includes(m.id) ? 'unpick' : 'pickin' };
};
