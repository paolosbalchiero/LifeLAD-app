// Le cose fatte in un giorno (docs/design.md, "Missioni e impegni: il cosa e il quando"): blocchi dove il tempo è certo
// (voci `time` del registro: timer o durata detta), spilli dove si sa solo quando sono state chiuse. Solo calcoli.
import { gameDay, addDays, minuteOfDay, calendarDay } from './dates.js';
import { missionContact, entryContact, estimate, timerXp } from './rules.js';

const MIN = 60000, DAY0 = 300, DAY1 = 1740;
export const PIN_MAX = 15; // fino a qui resta uno spillo
const strip = ({ id, ...data }) => data;
const hm = v => /^\d{1,2}:\d{2}$/.test(v || '') ? Number(v.split(':')[0]) * 60 + Number(v.split(':')[1]) : null;
const lineAt = (t, day) => minuteOfDay(t) + (calendarDay(t) > day ? 1440 : 0);

const eventOf = (m, day) => {
  if (m?.type !== 'evento' || m.dropped || !m.when) return null;
  const date = m.when.slice(0, 10), min = hm(m.when.slice(11, 16)) ?? 0;
  const s = date === day && min >= DAY0 ? min : date === addDays(day, 1) && min < DAY0 ? min + 1440 : null;
  return s == null ? null : { id: m.id, s, e: s + (Number(m.mins) || 60) };
};
const eventsOf = (missions, day) => Object.values(missions).map(m => eventOf(m, day)).filter(Boolean);
const touch = (a, b) => a.s < b.e && b.s < a.e;

// Minuti liberi tra due momenti, tolto quello che è già occupato.
const freeBetween = (a, b, busy) => {
  let at = a, free = 0;
  for (const x of busy.filter(x => x.e > a && x.s < b).sort((p, q) => p.s - q.s)) { free += Math.max(0, x.s - at); at = Math.max(at, x.e); }
  return free + Math.max(0, b - at);
};

// blocks: { id, entry, s, e, mins, xp, c, label, close }; close = la chiusura che sta su quel blocco { entry, at, t, xp }.
// pins:   { id, entry, k: 'done' | 'time', min, t, xp, contact, label, mins? }.
export const doneOf = ({ missions, log }, day) => {
  const entries = log?.[day]?.entries || [], evs = eventsOf(missions, day), onLine = new Map(evs.map(e => [e.id, e]));
  const times = entries.filter(e => e.kind === 'time' && e.mins && e.t)
    .map(e => { const end = lineAt(e.t, day); return { id: e.missionId || null, entry: e.id, s: end - e.mins, e: end, t: e.t, mins: e.mins, xp: e.xp || 0, contact: e.contact, c: e.missionId && missions[e.missionId] ? missionContact(missions[e.missionId]) : entryContact(e.contact), label: String(e.label || '').replace(/ · \d+ min$/, ''), close: null }; })
    // Il timer dentro il suo appuntamento: lo spazio è già quello dell'appuntamento.
    .filter(b => !(onLine.has(b.id) && touch(b, onLine.get(b.id))));
  const busy = [...evs, ...times], pins = [];
  for (const e of entries.filter(e => e.kind === 'mission' && e.t)) {
    if (onLine.has(e.missionId)) continue;
    const at = lineAt(e.t, day);
    // La chiusura sta sul blocco che finisce lì, anche se l'ordine automatico l'ha messo prima di un impegno.
    const b = times.filter(x => x.id && x.id === e.missionId && !x.close && x.e <= at + 2 && freeBetween(x.e, at, busy) <= 5).sort((x, y) => y.e - x.e)[0];
    const close = { entry: e.id, at, t: e.t, xp: e.xp || 0 };
    if (b) b.close = close;
    if (!b || b.mins <= PIN_MAX) pins.push({ id: e.missionId || null, entry: e.id, k: 'done', min: at, t: e.t, xp: close.xp, contact: e.contact, label: e.label || '', ...(b ? { mins: b.mins, time: b.entry } : {}) });
  }
  pins.push(...times.filter(b => b.mins <= PIN_MAX && !b.close).map(b => ({ id: b.id, entry: b.entry, k: 'time', min: b.e, t: b.t, xp: b.xp, contact: b.contact, label: b.label, mins: b.mins, time: b.entry })));
  return { blocks: times.filter(b => b.mins > PIN_MAX).sort((a, b) => a.s - b.s), pins: pins.sort((a, b) => a.min - b.min) };
};

// Ordine automatico: il blocco finisce a `end`; se tocca qualcosa di certo va nel vuoto più vicino prima.
// Se prima non c'è posto resta dov'è: meglio sovrapposto che spostato a caso.
export const placeEnd = (busy, end, mins, floor = DAY0) => {
  let e = end;
  for (let i = 0; i <= busy.length; i++) {
    const hit = busy.filter(x => touch({ s: e - mins, e }, x)).sort((a, b) => a.s - b.s)[0];
    if (!hit) return e - mins >= floor ? e : end;
    e = hit.s;
  }
  return end;
};

// Cosa chiedere per una voce di chiusura: la durata certa (timer) o la stima. null se non serve (impegni, cose da un attimo).
export const durationAsk = (state, day, closeId) => {
  const e = state.log?.[day]?.entries?.find(x => x.id === closeId && x.kind === 'mission');
  const m = e && state.missions[e.missionId];
  if (!m || m.type === 'evento') return null;
  const { blocks, pins } = doneOf(state, day);
  const b = blocks.find(x => x.close?.entry === closeId), p = pins.find(x => x.entry === closeId);
  if (b) return { entry: b.entry, mins: b.mins, sure: true };
  if (p?.time) return { entry: p.time, mins: p.mins, sure: true, short: true };
  return { entry: closeId, mins: estimate(m), sure: false, short: estimate(m) <= PIN_MAX };
};

// Dare la durata a una cosa chiusa senza timer: lo spillo diventa un blocco.
export const giveDuration = (state, day, closeId, minsIn, rand = Math.random) => {
  const doc = state.log?.[day], e = doc?.entries?.find(x => x.id === closeId && x.kind === 'mission');
  const m = e && state.missions[e.missionId], mins = Math.round(Number(minsIn) || 0);
  if (!m || m.type === 'evento' || mins < 1 || mins > 1440) return null;
  const at = lineAt(e.t, day), n = state.days?.[day], tm = state.game?.timer;
  // Il timer partito dopo la chiusura non tocca niente: comincia dopo.
  const busy = [
    ...eventsOf(state.missions, day).filter(x => x.s < at),
    ...doc.entries.filter(x => x.kind === 'time' && x.mins).map(x => { const end = lineAt(x.t, day); return { s: end - x.mins, e: end }; }),
    ...(n?.workouts || []).filter(w => hm(w.at) != null).map(w => { const s = hm(w.at) + (hm(w.at) < DAY0 ? 1440 : 0); return { s, e: s + (Number(w.min) || 30) }; }),
    ...(tm?.active && gameDay(tm.start) === day ? [{ s: lineAt(tm.start, day), e: DAY1 }] : [])
  ];
  const wake = hm(n?.wake), end = placeEnd(busy, at, mins, wake != null && wake > DAY0 && wake < at ? wake : DAY0);
  const t = e.t - (at - end) * MIN;
  const entry = { id: 'e' + t.toString(36) + Array.from({ length: 5 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rand() * 36)]).join(''), t, kind: 'time', contact: m.contact, xp: timerXp(mins), mins, meta: !!m.meta, missionId: m.id, label: `${m.title} · ${mins} min` };
  return {
    writes: [{ coll: 'log', id: day, data: { ...strip(doc), entries: [entry, ...doc.entries].sort((a, b) => a.t - b.t) }, message: `Durata: ${entry.label}` }],
    undo: { day, ids: [entry.id], missions: {} },
    summary: { kind: 'time', mins, xp: entry.xp, id: entry.id }
  };
};

// Gli impegni di una missione, dal più vecchio, con i passi svolti in ciascuno (Pol, 27/12). Il legame è l'ora del passo.
export const commitmentsOf = (state, id) => {
  const m = state.missions[id];
  if (!m) return { list: [], loose: [], left: [] };
  const list = [];
  if (m.type === 'evento' && /T\d{2}:\d{2}/.test(m.when || '')) {
    const day = hm(m.when.slice(11, 16)) < DAY0 ? addDays(m.when.slice(0, 10), -1) : m.when.slice(0, 10), v = eventOf(m, day);
    if (v) list.push({ k: 'event', day, s: v.s, e: v.e });
  }
  for (const [day, doc] of Object.entries(state.log || {})) for (const e of doc.entries || []) {
    if (e.kind !== 'time' || e.missionId !== id || !e.mins) continue;
    const end = lineAt(e.t, day), b = { k: 'time', day, s: end - e.mins, e: end, entry: e.id };
    if (!list.some(x => x.k === 'event' && x.day === day && touch(x, b))) list.push(b);
  }
  if (m.type !== 'evento' && m.status !== 'done' && m.plan && hm(m.planAt) != null) { const s = hm(m.planAt) + (hm(m.planAt) < DAY0 ? 1440 : 0); list.push({ k: 'plan', day: m.plan, s, e: s + estimate(m) }); }
  list.sort((a, b) => a.day.localeCompare(b.day) || a.s - b.s);
  list.forEach(x => { x.steps = []; });
  const loose = [], left = [];
  (m.steps || []).forEach((s, i) => {
    if (!s.done) { left.push(i); return; }
    const day = s.doneAt && gameDay(s.doneAt), at = day && lineAt(s.doneAt, day);
    const c = day && list.find(x => x.k !== 'plan' && x.day === day && at >= x.s && at <= x.e + 1);
    (c ? c.steps : loose).push(i);
  });
  return { list, loose, left };
};
