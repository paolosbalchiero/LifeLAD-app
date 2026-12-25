// Allenamenti dal Watch (grill-me del 25/12/2026, docs/design.md "Personaggio: come sto andando").
// Il nome arriva da Salute, in italiano dal Comando rapido o in inglese dall'esportazione.
import { missionContact } from './rules.js';
import { closeMission } from './today.js';
import { isDone } from './missions.js';
import { gameDay, calendarDay } from './dates.js';

const KINDS = [
  ['walk', /walk|cammin|hik|escursion/i],
  ['bike', /cycl|bike|bici|ciclis/i],
  ['run', /run|cors/i],
  ['swim', /swim|nuot/i],
  ['gym', /strength|forza|gym|palestra|functional|core/i]
];
export const workoutKind = name => KINDS.find(([, re]) => re.test(String(name || '')))?.[0] || 'other';
export const BIKE_MIN = 30;
// Le camminate non contano mai, la bici solo da 30 minuti in su (Pol, 25/12): sotto è uno spostamento.
export const workoutCounts = w => w.k !== 'walk' && (w.k !== 'bike' || Number(w.min) >= BIKE_MIN);

// La missione che chiede gli allenamenti della settimana.
export const trainingMission = missions => Object.values(missions || {}).find(m => m.repeat === 'weekly' && m.status !== 'done' && missionContact(m) === 'salute' && /allenament|palestra|workout|training/i.test(m.title)) || null;

const romeStart = (day, at) => { // ora di Roma → ms, provando i due fusi
  for (const z of ['+01:00', '+02:00']) {
    const ms = Date.parse(`${day}T${at}:00${z}`);
    const hm = new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
    if (calendarDay(ms) === day && hm === at) return ms;
  }
  return Date.parse(`${day}T${at}:00+01:00`);
};
export const workoutEnd = (day, w) => romeStart(day, w.at) + (Number(w.min) || 0) * 60000;

// Il primo allenamento non ancora visto che vale: chiude una delle volte, all'ora in cui è finito.
// Uno al giorno; se quel giorno l'hai già segnato a mano si segna come visto e basta. `seen` evita di contarlo
// due volte, anche se poi togli la chiusura. Si richiama finché torna null.
export const creditWorkout = (state, days, nowMs, rand) => {
  for (const day of [...days].sort()) {
    const doc = state.days?.[day], list = doc?.workouts || [];
    const i = list.findIndex(w => workoutCounts(w) && !w.seen);
    if (i < 0) continue;
    const { id: _, ...data } = doc;
    const seen = extra => ({ coll: 'days', id: day, data: { ...data, workouts: list.map((w, k) => k === i ? { ...w, seen: true, ...extra } : w) }, message: `Allenamento visto: ${day}` });
    const m = trainingMission(state.missions), end = workoutEnd(day, list[i]);
    if (!m || end > nowMs) { if (end > nowMs) continue; return { writes: [seen({})], close: null }; }
    const gd = gameDay(end), same = (m.runs || []).some(t => gameDay(t) === gd) || m.lastDone === gd;
    if (same || isDone(m, gd)) return { writes: [seen(same ? { m: m.id } : {})], close: null };
    const close = closeMission(state, m.id, end, { rand });
    return { writes: [seen(close ? { m: m.id } : {}), ...(close?.writes || [])], close };
  }
  return null;
};
