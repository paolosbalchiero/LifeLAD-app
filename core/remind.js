// I Promemoria dell'iPhone in LifeLAD (Pol, 29/12/2026): quello che si dice a Siri ("ricordami di…") finisce nella lista
// predefinita dei Promemoria; il guscio la legge all'apertura e la pagina ne fa missioni con la stessa lettura del +
// (core/phrase.js, nessuna AI). La data di Siri diventa la scadenza; se c'è anche l'ora, la missione è in programma quel
// giorno a quell'ora. Ogni missione tiene l'id del promemoria (`reminder`), così non entra mai due volte.
// Il promemoria resta aperto e collegato (Pol, 29/12): se lo completi o lo cancelli fuori da LifeLAD è un gesto voluto,
// e alla prima occasione (Stamattina o Stasera) LifeLAD lo mostra e chiede: Fatta, Non serve, Tienila (`game/remrev`).
// Quando la missione si chiude o non serve più in LifeLAD, il guscio completa il promemoria, così non suona.
import { parsePhrase } from './phrase.js';
import { draftFromPhrase, applyDraft } from './compose.js';
import { closeMission } from './today.js';
import { dropMission } from './superseded.js';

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

// Gli id dei promemoria collegati, per chiederne lo stato al guscio.
export const linkedReminderIds = (missions = {}) => Object.values(missions).filter(m => m.reminder).map(m => m.reminder);

// Dallo stato dei promemoria collegati ({ id: 'open' | 'done' | 'gone' }) alle voci da rivedere: missioni ancora aperte in
// LifeLAD il cui promemoria è stato completato o cancellato fuori. La missione non si tocca. null se non c'è niente di nuovo.
export const reminderChanges = (state, status = {}, nowMs) => {
  const items = state.game?.remrev?.items || [];
  const add = Object.values(state.missions || {})
    .filter(m => m.reminder && m.status !== 'done' && !m.dropped && ['done', 'gone'].includes(status[m.reminder]) && !items.some(x => x.id === m.id))
    .map(m => ({ id: m.id, k: status[m.reminder], at: nowMs }));
  if (!add.length) return null;
  return { writes: [{ coll: 'game', id: 'remrev', op: 'set', data: { items: [...items, ...add] }, message: `Promemoria cambiati fuori da LifeLAD: ${add.length}` }] };
};

// Le voci da mostrare: solo missioni che esistono ancora e sono aperte.
export const reminderReview = (state) => (state.game?.remrev?.items || []).filter(x => { const m = state.missions?.[x.id]; return m && m.status !== 'done' && !m.dropped; });

// I promemoria da completare perché in LifeLAD la missione è chiusa o non serve più.
export const remindersToClose = (missions = {}, status = {}) => Object.values(missions).filter(m => m.reminder && (m.status === 'done' || m.dropped) && status[m.reminder] === 'open').map(m => m.reminder);

// Risolvere una voce: 'done' chiude la missione, 'drop' la segna non serve, 'keep' la lascia com'è. La voce sparisce.
export const settleReminder = (state, missionId, how, nowMs, rand) => {
  const items = state.game?.remrev?.items || [];
  const rest = { coll: 'game', id: 'remrev', op: 'set', data: { items: items.filter(x => x.id !== missionId) }, message: 'Promemoria rivisto' };
  const r = how === 'done' ? closeMission(state, missionId, nowMs, { rand, anyway: true }) : how === 'drop' ? dropMission(state, missionId, nowMs, rand) : { writes: [], summary: { kind: 'keep' }, undo: {} };
  if (!r) return { writes: [rest], summary: { kind: 'gone' }, undo: {} };
  return { ...r, writes: [...r.writes, rest] };
};

