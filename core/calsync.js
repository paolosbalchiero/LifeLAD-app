// Impegni di LifeLAD nel Calendario del telefono (docs/guscio.md, tappa 7; Pol, 29/12/2026).
// Va in una sola direzione: LifeLAD è il nucleo e il Calendario ne è una vista. Ci vanno tutti gli impegni, anche
// quelli arrivati da Google, in un calendario per contatto coi colori dell'app (le famiglie di docs/design.md).
// Il guscio li rifà uguali a questo elenco; gli avvisi li dà solo LifeLAD.
import { bareTitle } from './text.js';
import { romeMs } from './phrase.js';
import { gameDay, addDays } from './dates.js';
import { FAMILY, LAD_CONTACTS, missionContact } from './rules.js';

const WHEN = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)/;

// L'id dell'evento di Google: il campo `gcal`, o quello dentro il link dell'evento (`eid`, base64 di "id calendario").
export const gcalOf = m => {
  if (m?.gcal) return m.gcal;
  for (const l of [...(m?.links || []), { u: m?.link }]) {
    const eid = /[?&]eid=([\w-]+)/.exec(l?.u || '')?.[1];
    if (!eid) continue;
    try {
      const b64 = eid.replace(/-/g, '+').replace(/_/g, '/');
      return atob(b64 + '='.repeat((4 - b64.length % 4) % 4)).split(' ')[0] || null;
    } catch { continue; }
  }
  return null;
};

// Da oggi (il giorno di gioco, fino alle 5) a due mesi avanti: è il programma. Quello già passato resta nel
// Calendario com'era e non si riscrive.
export const CAL_BACK = 0;
export const CAL_AHEAD = 60;

const placeText = (m, places = {}) => {
  const p = m.placeId && places[m.placeId];
  if (p) return { place: [p.branch ? `${p.name} ${p.branch}` : p.name, p.addr].filter(Boolean).join(', '), ...(Number.isFinite(p.lat) && Number.isFinite(p.lon) ? { lat: p.lat, lon: p.lon } : {}) };
  const t = String(m.place || '').trim();
  return t ? { place: t } : {};
};

// I colori dei calendari: il segno di ogni famiglia (ui/tokens.css, --<famiglia>-mark).
export const FAMILY_MARK = { musica: '#FF5B14', making: '#0FA3C2', doveri: '#5B5FE0', cura: '#17B35A', persone: '#E0358F' };
const NAMES = { studio: 'Studio', live: 'Live', lavoro: 'Lavoro', soldi: 'Soldi', salute: 'Salute', casa: 'Casa', making: 'Making', persone: 'Persone' };
export const CALENDARS = LAD_CONTACTS.map(c => ({ id: c, title: `LifeLAD · ${NAMES[c]}`, color: FAMILY_MARK[FAMILY[c]] }));

/// L'elenco per il guscio: { from, to, cals, list }, ore in secondi; `cal` è il contatto, cioè il calendario. Ogni voce ha l'id della missione, che il guscio
/// scrive nel link dell'evento (lifelad://open#m=<id>) per ritrovarlo e per aprire la scheda toccandolo.
export const calendarEvents = ({ missions = {}, places = {} }, nowMs, { back = CAL_BACK, ahead = CAL_AHEAD } = {}) => {
  const day = gameDay(nowMs), first = addDays(day, -back), last = addDays(day, ahead);
  const list = [];
  for (const m of Object.values(missions)) {
    if (m.type !== 'evento' || m.dropped) continue;
    const w = WHEN.exec(m.when || '');
    if (!w || w[1] < first || w[1] > last) continue;
    const start = romeMs(w[1], Number(w[2]) * 60 + Number(w[3]));
    const mins = Number(m.mins) > 0 ? Number(m.mins) : 60;
    list.push({ id: m.id, cal: missionContact(m) || 'persone', title: bareTitle(m.title), start: Math.round(start / 1000), end: Math.round((start + mins * 60000) / 1000), ...placeText(m, places) });
  }
  list.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  return { from: Math.round(romeMs(first, 0) / 1000), to: Math.round(romeMs(addDays(last, 1), 0) / 1000), cals: CALENDARS, list };
};
