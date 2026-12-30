// Live Activity delle missioni (Pol, 30/12/2026, docs/design.md "Live Activity"). Il guscio iOS ne fa una per la missione
// col timer acceso e le programma all'ora d'inizio per le missioni con orario: gli impegni (`when`) e i lavori con l'ora
// messa da Pol (`plan` + `planAt` HH:MM). Le missioni senza orario non partono da sole.
// Al guscio vanno solo titolo, contatto, orari e minuti previsti; ore in secondi.
import { bareTitle } from './text.js';
import { romeMs } from './phrase.js';
import { gameDay, addDays } from './dates.js';
import { missionContact, estimate } from './rules.js';
import { isDone } from './missions.js';

const WHEN = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)/;
const HM = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const LIVE_DAYS = 2;

const title = m => String(m.short || bareTitle(m.title) || '').trim();

// Inizio in ms dell'orario della missione, o null. Un'ora messa prima delle 5 è della notte del giorno di gioco.
export const liveStart = m => {
  const w = WHEN.exec(m?.type === 'evento' ? m.when || '' : '');
  if (w) return romeMs(w[1], Number(w[2]) * 60 + Number(w[3]));
  const p = HM.exec(m?.planAt || '');
  if (!p || !/^\d{4}-\d{2}-\d{2}$/.test(m?.plan || '')) return null;
  const min = Number(p[1]) * 60 + Number(p[2]);
  return min < 300 ? romeMs(addDays(m.plan, 1), min) : romeMs(m.plan, min);
};

const item = (m, start) => {
  const mins = estimate(m);
  const o = { id: m.id, title: title(m), c: missionContact(m) || '', mins };
  if (start != null) Object.assign(o, { start: Math.round(start / 1000), end: Math.round((start + mins * 60000) / 1000) });
  return o;
};

// { list, timer }: le missioni con orario da adesso a fine domani (quelle già cominciate e non finite comprese) e il timer
// acceso con `since`, il suo inizio. Le chiuse e le tolte non ci sono.
export const liveActivities = ({ missions = {}, game = {} }, nowMs, { days = LIVE_DAYS } = {}) => {
  const day = gameDay(nowMs), last = romeMs(addDays(day, days), 300);
  const list = [];
  for (const m of Object.values(missions)) {
    if (!m || m.dropped || isDone(m, day)) continue;
    const s = liveStart(m);
    if (s == null || s >= last) continue;
    if (s + estimate(m) * 60000 <= nowMs) continue;
    list.push(item(m, s));
  }
  list.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
  const tm = game.timer, tmM = tm?.active && missions[tm.missionId];
  const timer = tmM ? { ...item(tmM, liveStart(tmM)), since: Math.round(tm.start / 1000) } : null;
  return { list, timer };
};
