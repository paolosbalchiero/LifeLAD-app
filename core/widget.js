// I dati del widget (data.json per il widget di Claude, widget.json per quello del guscio), calcolati col nucleo
// come la schermata Oggi. Solo quello che Pol ha detto di poter copiare (24/12/2026): titoli di Adesso e delle
// prossime cose, contatto, giorno, ora, motivo e prossimo passo. Niente persone a parte, dispensa o giorni.
// Il titolo è quello breve (`short`, dati/schema.md) quando c'è. Lo usano tools/widget-data.mjs e ui/native.js.
import { buildToday } from './today.js';
import { nextStep } from './next.js';
import { missionContact } from './rules.js';
import { bareTitle } from './text.js';
import { addDays } from './dates.js';
import { isDone } from './missions.js';
import { picksOf } from './details.js';


export const widgetData = (state, nowMs) => {
  const today = buildToday({ ...state, nowMs });
  const { missions } = state;
  const item = id => {
    const m = missions[id];
    if (!m) return null;
    const st = nextStep(m);
    const out = { id, t: m.short || bareTitle(m.title), c: missionContact(m) || '' };
    if (m.type === 'evento' && m.when) { out.d = m.when.slice(0, 10); out.time = m.when.slice(11, 16); }
    else if (m.due && !m.repeat) out.d = m.due;
    if (st) out.next = st.t;
    return out;
  };
  const seen = new Set();
  const push = (list, x) => { if (x && !seen.has(x.id)) { seen.add(x.id); list.push(x); } };
  // Solo quello che Pol ha scelto e gli impegni (Pol, 26/12/2026): mai missioni consigliate dall'app o dalla coda di
  // Claude. Adesso è il timer, la missione toccata, la principale scelta la sera o la prima pescata; se non c'è niente di scelto, il prossimo impegno.
  const main = state.game?.plan?.day === today.day ? state.game.plan.missionId : null;
  const picks = [...new Set([...(main ? [main] : []), ...picksOf(state.game, today.day)])].filter(id => missions[id] && !isDone(missions[id], today.day));
  const events = Object.values(missions)
    .filter(m => m.type === 'evento' && m.when && m.status !== 'done' && [today.planDayId, addDays(today.planDayId, 1)].includes(m.when.slice(0, 10)))
    .filter(m => m.when.slice(0, 10) > today.planDayId || Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16)) + (Number(m.mins) || 60) > today.nowMin)
    .sort((a, b) => a.when.localeCompare(b.when));
  const nowId = ['timer', 'pin', 'main', 'pick'].includes(today.now?.source) ? today.now.id : picks[0] || events[0]?.id || null;
  const now = item(nowId);
  if (now) seen.add(now.id);
  const items = [];
  // Poi le altre pescate, poi gli impegni con l'ora di oggi e domani.
  for (const id of picks) push(items, item(id));
  for (const m of events) push(items, item(m.id));

  // La barra del giorno: gli impegni con l'ora di oggi e dei due giorni dopo, così resta giusta anche se i dati arrivano tardi.
  const barDays = [today.day, addDays(today.day, 1), addDays(today.day, 2)];
  const clock = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
  const line = Object.values(missions)
    .filter(m => m.type === 'evento' && m.when?.length >= 16 && barDays.includes(m.when.slice(0, 10)))
    .sort((a, b) => a.when.localeCompare(b.when)).slice(0, 12)
    .map(m => { const a = Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16)); return { id: m.id, t: m.short || bareTitle(m.title), c: missionContact(m) || '', d: m.when.slice(0, 10), a: clock(a), b: clock(a + (Number(m.mins) || 60)), done: m.status === 'done' }; });

  const at = new Date(nowMs).toISOString().replace(/\.\d+Z$/, 'Z');
  return { at, day: today.day, stars: today.wanted.stars, lad: today.lad, now, items: items.slice(0, 8), line };
};
