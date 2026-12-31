// Il tempo occupato: quali missioni hanno un inizio e una fine, e quando si toccano (Pol, 31/12/2026: "se sposto un
// impegno dovrebbe chiedere se poi si sovrappone a un altro"). Solo calcolo, senza schermo e senza ora di adesso.
// I minuti sono contati dal 1/1/1970 nell'ora locale: così un impegno che passa la mezzanotte resta un pezzo solo.
import { atMinute, phaseOf, clock } from './phase.js';

const dayNo = day => Date.parse(`${day}T00:00:00Z`) / 864e5;
const HM = /^([01]\d|2[0-3]):[0-5]\d$/;
const toMin = hm => Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));
export const slotClock = min => clock(((min % 1440) + 1440) % 1440);

// Inizio e fine di un impegno (`when`) o di un lavoro messo a un'ora precisa (`plan` + `planAt`); null se non occupa un
// tempo certo: una fase della giornata è un'intenzione e non si sovrappone a niente.
export const slotOf = m => {
  if (!m || m.status === 'done' || m.dropped) return null;
  const w = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(m.type === 'evento' ? m.when || '' : '');
  let start = null;
  if (w && HM.test(w[2])) start = dayNo(w[1]) * 1440 + toMin(w[2]);
  else if (m.type !== 'evento' && m.plan && !phaseOf(m.planAt) && atMinute(m.planAt) != null) start = dayNo(m.plan) * 1440 + atMinute(m.planAt);
  if (start === null || Number.isNaN(start)) return null;
  const mins = Number(m.mins) > 0 ? Number(m.mins) : 60;
  return { id: m.id, title: m.short || m.title, fixed: m.type === 'evento', start, end: start + mins };
};

const others = (missions, id) => Object.values(missions).filter(m => m.id !== id).map(slotOf).filter(Boolean).sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));

// Chi si sovrappone a questo pezzo di tempo. Toccarsi (uno finisce quando comincia l'altro) non è sovrapporsi.
export const clashes = (missions, slot) => slot ? others(missions, slot.id).filter(o => o.start < slot.end && slot.start < o.end) : [];

// Il primo che comincia dopo, entro la giornata: serve a "finisce quando inizia…".
export const nextSlot = (missions, slot) => slot ? others(missions, slot.id).find(o => o.start > slot.start && o.start < slot.start + 1440) || null : null;

// Durata da inizio e fine scritti a mano; una fine prima dell'inizio è il giorno dopo. Null se manca qualcosa o coincidono.
export const spanMins = (start, end) => HM.test(start || '') && HM.test(end || '') ? (toMin(end) - toMin(start) + 1440) % 1440 || null : null;
