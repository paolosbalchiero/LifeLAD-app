// I Promemoria dell'iPhone in LifeLAD (Pol, 29/12/2026): quello che si dice a Siri ("ricordami di…") finisce nella lista
// predefinita dei Promemoria; il guscio la legge all'apertura e la pagina ne fa missioni con la stessa lettura del +
// (core/phrase.js, nessuna AI). La data di Siri diventa la scadenza; se c'è anche l'ora, la missione è in programma quel
// giorno a quell'ora. Ogni missione tiene l'id del promemoria (`reminder`), così non entra mai due volte; poi il guscio
// segna il promemoria come completato (resta recuperabile tra i completati).
import { parsePhrase } from './phrase.js';
import { draftFromPhrase, applyDraft } from './compose.js';

const DAY = /^\d{4}-\d{2}-\d{2}$/, HM = /^([01]\d|2[0-3]):[0-5]\d$/;

/// { writes, summary } per un promemoria `{ id, title, notes?, day?, time? }`; writes vuoto se c'è già; null se non si può.
export const reminderWrites = (state, rem, nowMs, rand) => {
  const title = String(rem?.title ?? '').trim();
  if (!rem?.id || !title) return null;
  const had = Object.values(state.missions || {}).find(m => m.reminder === rem.id);
  if (had) return { writes: [], summary: { kind: 'had', id: had.id } };
  const p = parsePhrase(title, { missions: state.missions, network: state.network, nowMs });
  const day = DAY.test(rem.day || '') ? rem.day : p.day && !p.event ? p.day : null;
  const d = { ...draftFromPhrase({ ...p, kind: 'new', match: null }), kind: 'new', title: p.title || title, day, time: null, event: false };
  d.notes = [String(rem.notes || '').trim(), 'Da Promemoria (Siri)'].filter(Boolean).join('\n');
  const r = applyDraft(state, d, nowMs, rand);
  if (!r) return null;
  const w = r.writes.find(x => x.coll === 'missions');
  w.data = { ...w.data, reminder: rem.id, ...(day && HM.test(rem.time || '') ? { plan: day, planAt: rem.time } : {}) };
  return r;
};
