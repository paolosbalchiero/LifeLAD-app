// Promemoria del guscio nativo (docs/guscio.md, tappa 2): cosa l'iPhone deve ricordare quando l'app è chiusa.
// Il nucleo decide *cosa e quando*; il guscio li programma come notifiche locali e li rifà a ogni apertura.
// Le stesse che l'app già mette davanti: un impegno che sta per cominciare, uno finito e non segnato,
// un'attesa scaduta, cosa si può cucinare prima di pranzo e cena. Niente altro: una notifica che non porta a un gesto è rumore (docs/design.md).
import { isDone, isWaiting } from './missions.js';
import { bareTitle } from './text.js';
import { waitInfo } from './extras.js';
import { romeMs } from './phrase.js';
import { gameDay } from './dates.js';
import { cookReminders } from './cook.js';

const MIN = 60000;

// Quanto prima avvisa di un impegno, e per quanti giorni avanti si programma.
export const BEFORE_MIN = 15;
export const DAYS_AHEAD = 3;
// iOS tiene al massimo 64 notifiche in attesa per app: le prime in ordine di tempo.
export const MAX_PENDING = 60;

// L'ora di un impegno è ora di Roma (romeMs tiene conto dell'ora legale).
const eventStart = m => m.type === 'evento' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(m.when || '')
  ? romeMs(m.when.slice(0, 10), Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16)))
  : null;

/// I promemoria da qui in avanti, in ordine di tempo. `at` in millisecondi.
// `before: false`: niente "tra 15 min" per gli impegni, perché li annuncia la Live Activity (Pol, 30/12/2026).
export const reminders = ({ missions = {}, game = {}, pantry = {} }, nowMs, { days = DAYS_AHEAD, beforeMin = BEFORE_MIN, max = MAX_PENDING, before = true } = {}) => {
  const until = nowMs + days * 24 * 60 * MIN;
  const out = [];
  const add = (kind, m, at, body) => {
    if (at <= nowMs || at > until) return;
    out.push({ id: `${kind}-${m.id}`, kind, missionId: m.id, at, title: bareTitle(m.title), body });
  };
  for (const m of Object.values(missions)) {
    if (m.dropped || m.status === 'done') continue;
    const start = eventStart(m);
    if (start != null) {
      const end = start + (Number(m.mins) || 60) * MIN;
      if (before) add('before', m, start - beforeMin * MIN, m.place ? `tra ${beforeMin} min · ${m.place}` : `tra ${beforeMin} min`);
      // Finito e non segnato: la stessa domanda che fa la nuvoletta in Oggi (docs/design.md, 25/12).
      add('after', m, end, "L'hai fatto?");
      continue;
    }
    if (isWaiting(m) && !isDone(m, gameDay(nowMs))) {
      const w = waitInfo(m);
      if (w?.end) add('wait', m, w.end, "L'attesa è finita");
    }
  }
  out.push(...cookReminders({ missions, game, pantry }, nowMs));
  return out.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id)).slice(0, max);
};
