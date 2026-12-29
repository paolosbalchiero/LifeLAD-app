// A che ora segnare una chiusura fatta dopo (impossibilità logiche, Pol 24/12 e 29/12):
// - un impegno chiuso dopo la sua fine si segna alla fine;
// - una cosa che serve a un impegno già iniziato (prerequisito, o porta a lui) si segna prima del suo inizio:
//   le fiche per la serata si prendono prima di partire, anche se si segnano a serata finita.
// Col timer acceso vale adesso. L'avviso dopo la chiusura offre comunque "Segna adesso".
import { romeMs } from './phrase.js';

const MIN = 60000, DAY = 24 * 60 * MIN;
const startMs = m => (m?.type === 'evento' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(m.when || '')
  ? romeMs(m.when.slice(0, 10), Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16))) : null);

export const eventEndMs = m => { const s = startMs(m); return s == null ? null : s + (Number(m.mins) || 60) * MIN; };

export const closeAt = (missions, id, nowMs, { live = false } = {}) => {
  const m = missions?.[id];
  if (!m || live) return nowMs;
  const end = eventEndMs(m);
  if (end != null) return nowMs > end ? end : nowMs;
  const starts = Object.values(missions)
    .filter(e => e && !e.dropped && e.id !== id && (e.prereqId === id || m.to === e.id))
    .map(startMs).filter(s => s != null && s <= nowMs && nowMs - s < DAY);
  return starts.length ? Math.min(...starts) - MIN : nowMs;
};
