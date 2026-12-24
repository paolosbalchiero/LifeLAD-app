// Righe trascinabili (grill-me del 24/12, docs/design.md): quali azioni offre una riga, a seconda della missione.
// A sinistra le caselle (fino in fondo vale la prima, se è Fatta), a destra il timer.
import { isDone, isBlocked } from './missions.js';

export const swipeActions = (m, { missions, day, nowMs, past = false }) => {
  if (!m) return { left: [], full: null, start: false };
  if (isDone(m, day)) return { left: ['reopen', 'more'], full: null, start: false };
  // Riga del Diario di una missione che si ripete ed è di nuovo aperta: si guarda e basta.
  if (past) return { left: ['more'], full: null, start: false };
  if (isBlocked(m, missions, nowMs)) return { left: ['move', 'more'], full: null, start: false };
  return { left: ['close', 'move', 'more'], full: 'close', start: m.type !== 'evento' };
};
