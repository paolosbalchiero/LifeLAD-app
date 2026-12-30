// Agenda a colonne (grill-me del 26/12/2026, docs/design.md "Agenda a colonne").
// Ogni giorno è una colonna dalle 5 alle 5 (minuti del giorno di gioco: 300 = le 5, 1740 = le 5 dopo): blocchi per
// sonno, impegni e allenamenti, puntini per le cose fatte e in programma (secondo grill-me del 27/12); sotto, il giorno scelto come lista unica in ordine di ora.
// Le cose senza ora (scadenze, in programma senza momento) stanno solo nella lista, in cima. Solo calcoli.
import { gameDay, addDays, minuteOfDay, calendarDay } from './dates.js';
import { PHASES, atMinute } from './phase.js';
import { missionContact, entryContact, estimate } from './rules.js';
import { agendaDays, dayBounds } from './agenda.js';
import { dayLineOf } from './today.js';

// Lo spillo è un punto: per affiancarlo ai vicini gli si dà mezz'ora di posto sopra la sua linea.
const PIN_H = 30;
export const COL_START = 300, COL_END = 1740;
const hm = v => /^\d{1,2}:\d{2}$/.test(v || '') ? Number(v.split(':')[0]) * 60 + Number(v.split(':')[1]) : null;
const g = min => min < COL_START ? min + 1440 : min;
const clip = b => ({ ...b, s: Math.max(COL_START, b.s), e: Math.min(COL_END, b.e) });
// Dove cade un momento sul giorno di gioco `day`: dopo mezzanotte è ancora quel giorno, fino alle 5.
const lineMin = (t, day) => minuteOfDay(t) + (calendarDay(t) > day ? 1440 : 0);

// Il sonno sulla colonna: la notte che finisce la mattina di `day` in cima (dalle 5, o da quando è andato a letto
// se dopo le 5) e la notte dopo in fondo, se è andato a letto prima delle 5 o in serata.
export const sleepOf = (days, day) => {
  const out = [], n = days?.[day], next = days?.[addDays(day, 1)];
  const b = hm(n?.bed), w = hm(n?.wake);
  if (w != null && w > COL_START) out.push({ k: 'sleep', s: b != null && b >= COL_START && b < w ? b : COL_START, e: w });
  const nb = hm(next?.bed);
  if (nb != null && hm(next?.wake) != null && (nb < COL_START || nb >= 18 * 60)) out.push({ k: 'sleep', s: g(nb), e: COL_END });
  return out;
};

// La notte prevista (secondo grill-me del 27/12): gli orari medi delle ultime 2 settimane; dal giorno dell'obiettivo
// del sonno (char/me.sleep.from) quelli dell'obiettivo. A letto in minuti del giorno di gioco (l'1 = 1500): prima di
// mezzogiorno vale come notte lunga (le 6 = 1800, oltre la fine della colonna), così la media non mescola sera e mattina.
const bedLine = b => b < 720 ? b + 1440 : b;
export const usualNight = (state, today) => {
  const goal = state.char?.me?.sleep;
  const fromGoal = goal?.from && hm(goal.bed) != null ? { bed: bedLine(hm(goal.bed)), wake: (() => { const w = String(goal.wake || '').match(/(\d{1,2}):(\d{2})\D+(\d{1,2}):(\d{2})/); return w ? Math.round((Number(w[1]) * 60 + Number(w[2]) + Number(w[3]) * 60 + Number(w[4])) / 2) : hm(goal.wake); })(), from: goal.from } : null;
  const nights = Array.from({ length: 14 }, (_, i) => state.days?.[addDays(today, -i)]).filter(n => hm(n?.bed) != null && hm(n?.wake) != null);
  const mean = xs => Math.round(xs.reduce((a, b) => a + b, 0) / xs.length);
  const avg = nights.length >= 3 ? { bed: mean(nights.map(n => bedLine(hm(n.bed)))), wake: mean(nights.map(n => hm(n.wake))) } : null;
  return day => (fromGoal && fromGoal.wake != null && day >= fromGoal.from ? fromGoal : avg);
};

// Gli impegni che si toccano: si disegna solo il più lungo (secondo grill-me: come la nuvoletta di Oggi).
const longest = evs => {
  const kept = [];
  for (const e of [...evs].sort((a, b) => (b.end - b.start) - (a.end - a.start))) if (!kept.some(k => e.start < k.end && k.start < e.end)) kept.push(e);
  return kept;
};

// Corsie (grill-me del 27/12, "Agenda: calendario a ore ed elenco"): chi si sovrappone si affianca, solo dove si tocca.
// A ogni elemento aggiunge li (la sua corsia, da 0) e ln (quante corsie ha il suo gruppo).
export const packLanes = items => {
  const out = [], sorted = [...items].sort((a, b) => a.s - b.s || b.e - a.e);
  let group = [], end = -Infinity;
  const flush = () => {
    const ends = [];
    for (const x of group) { let i = ends.findIndex(v => v <= x.s); if (i < 0) { i = ends.length; ends.push(0); } ends[i] = x.e; x.li = i; }
    for (const x of group) x.ln = ends.length;
    out.push(...group); group = [];
  };
  for (const x of sorted) { if (group.length && x.s >= end) flush(); group.push({ ...x }); end = Math.max(end, x.e); }
  if (group.length) flush();
  return out;
};
const phaseEnd = a => { const i = PHASES.findIndex(p => p.start === a); return i >= 0 && PHASES[i + 1] ? PHASES[i + 1].start : Math.min(a + 60, COL_END); };

const fromDay = (state, d, nowMs, usual) => {
  const { missions } = state, day = d.day;
  const line = dayLineOf(state, day, nowMs), now = line.rel === 0 ? line.nowMin : null;
  // Impegno col timer acceso (Pol, 30/12): è uno solo, comincia quando è partito il timer e dura finché è acceso, mai saltato.
  const tm = line.timer, onIt = e => !!tm?.id && tm.id === e.id && !e.done && now != null && now >= e.start;
  const evs = [...line.passedEvents, ...line.events].map(e => onIt(e) ? { ...e, start: tm.start, end: Math.max(e.end, now + 1, tm.start + 5), live: true } : e);
  const alone = tm && !evs.some(e => e.live) ? tm : null;
  // Un impegno chiuso dopo mezzanotte ha la voce nel giorno dopo.
  const nextDay = addDays(day, 1), nextEntries = state.log?.[nextDay]?.entries || [];
  const closeOf = id => d.entries.find(e => e.kind === 'mission' && e.missionId === id) ? { e: d.entries.find(e => e.kind === 'mission' && e.missionId === id), day }
    : nextEntries.find(e => e.kind === 'mission' && e.missionId === id) ? { e: nextEntries.find(e => e.kind === 'mission' && e.missionId === id), day: nextDay } : null;
  // Le chiusure degli impegni stanno sull'impegno. L'allenamento che ha chiuso la missione sta alla sua ora, al posto della chiusura.
  const credited = new Set((d.body?.workouts || []).filter(w => w.m).map(w => w.m));
  const closes = d.entries.filter(e => e.kind === 'mission' && e.missionId && missions[e.missionId] && missions[e.missionId].type !== 'evento' && !credited.has(e.missionId));
  const timers = d.entries.filter(e => e.kind === 'time' && e.mins);
  const workouts = (state.days?.[day]?.workouts || []).map(w => ({ ...w, s: g(hm(w.at)) })).filter(w => w.s != null && !Number.isNaN(w.s));
  // Una scadenza messa su quel giorno con un momento sta nella sua fascia, non tra le senza ora.
  const dueTimed = d.dues.filter(id => missions[id]?.plan === day && atMinute(missions[id].planAt) != null).map(id => ({ id, at: missions[id].planAt, due: true }));
  const timed = [...d.planned.filter(x => x.at && atMinute(x.at) != null), ...dueTimed];
  const fut = e => !e.done && (line.rel > 0 || (line.rel === 0 && e.end > now));
  // Saltato: passato e non chiuso (secondo grill-me: resta nel suo giorno, spento).
  const miss = e => !e.done && !fut(e) && !missions[e.id]?.dropped;

  // Sonno vero, o previsto dove non c'è ancora.
  const sleep = sleepOf(state.days, day), u = usual(day), today = line.rel === 0;
  if (u && line.rel >= 0) {
    if (hm(state.days?.[day]?.wake) == null && !today && u.wake > COL_START) sleep.push({ k: 'sleep', s: Math.max(COL_START, u.bed - 1440), e: u.wake, pred: true });
    if (hm(state.days?.[nextDay]?.bed) == null && u.bed < COL_END) sleep.push({ k: 'sleep', s: Math.max(u.bed, now ?? 0), e: COL_END, pred: true });
  }
  const evBlocks = longest(evs).map(e => ({ k: 'event', id: e.id, s: e.start, e: e.end, c: missionContact(missions[e.id]), out: fut(e), miss: miss(e) }));
  const blocks = [
    ...sleep,
    ...evBlocks,
    ...workouts.map(w => ({ k: 'workout', s: w.s, e: w.s + (Number(w.min) || 30), c: 'salute' }))
  ].filter(b => b.e > COL_START && b.s < COL_END && b.e > b.s);
  // Quello che va oltre le 5 continua in cima al giorno dopo (lo aggiunge agendaColumns).
  const spill = blocks.filter(b => b.e > COL_END && b.k !== 'sleep').map(b => ({ ...b, s: COL_START, e: b.e - 1440, spill: true }));
  // Le cose fatte sono puntini alla loro ora; quelle in programma, puntini vuoti all'inizio della loro fase.
  const dots = [
    ...closes.map(e => ({ k: 'done', at: lineMin(e.t, day), c: missionContact(missions[e.missionId]) })),
    ...timers.map(e => ({ k: 'time', at: lineMin(e.t, day) - e.mins, c: entryContact(e.contact) })),
    ...(alone ? [{ k: 'time', at: alone.start, c: alone.id ? missionContact(missions[alone.id]) : null }] : []),
    ...timed.map(x => ({ k: 'plan', at: atMinute(x.at), c: missionContact(missions[x.id]), out: true }))
  ].filter(x => x.at >= COL_START && x.at < COL_END).sort((a, b) => a.at - b.at);
  // Scadenze sotto il numero del giorno: quelle del giorno; nei giorni passati quelle scadute lì e ancora aperte, rosse.
  const overdue = line.rel < 0 ? d.late.filter(id => missions[id] && missions[id].type !== 'evento') : [];
  const dues = { n: line.rel < 0 ? overdue.length : d.dues.length, late: line.rel < 0 };

  const n = state.days?.[day], next = state.days?.[nextDay];
  const w = hm(n?.wake), nb = hm(next?.bed);
  const rows = [
    ...(w != null && w > COL_START ? [{ k: 'wake', min: w, h: d.body?.sleepH ?? null }] : []),
    ...evs.map(e => { const c = e.done ? closeOf(e.id) : null; return { k: 'event', id: e.id, min: e.start, end: e.end, done: e.done, out: fut(e), miss: miss(e), xp: c?.e.xp, e: c?.e.id, eday: c?.day }; }),
    ...closes.map(e => ({ k: 'done', id: e.missionId, min: lineMin(e.t, day), xp: e.xp || 0, e: e.id, eday: day })),
    ...timers.map(e => ({ k: 'time', id: e.missionId || null, min: lineMin(e.t, day) - e.mins, mins: e.mins, label: e.label || '', xp: e.xp || 0, c: entryContact(e.contact), e: e.id, eday: day })),
    ...workouts.map(x => ({ k: 'workout', min: x.s, w: x })),
    ...timed.map(x => ({ k: 'plan', id: x.id, min: atMinute(x.at), at: x.at, due: !!x.due })),
    ...(nb != null && hm(next?.wake) != null && (nb < COL_START || nb >= 18 * 60) ? [{ k: 'bed', min: g(nb) }] : [])
  ].sort((a, b) => a.min - b.min);
  const loose = [
    ...d.dues.filter(id => !dueTimed.some(x => x.id === id)).map(id => ({ k: 'due', id })),
    ...overdue.map(id => ({ k: 'due', id, late: true })),
    ...d.planned.filter(x => !timed.includes(x)).map(x => ({ k: 'plan', id: x.id, from: x.from }))
  ];
  // Calendario a ore: impegni nella corsia di sinistra (tutti, affiancati); a destra le cose fatte (blocchi dove il
  // tempo è certo, spilli alla chiusura dove non lo è), gli allenamenti e le programmate nella loro fase.
  const closeIds = new Set(closes.map(e => e.id));
  const L = evs.map(e => ({ k: 'event', id: e.id, s: e.start, e: e.end, c: missionContact(missions[e.id]), out: fut(e), miss: miss(e), done: !!e.done, ...(e.live ? { live: true } : {}) }));
  const R = [
    ...line.work.map(b => ({ k: 'time', id: b.id, s: b.s, e: b.e, c: b.c, xp: b.xp + (b.close?.xp || 0), label: b.label, entry: b.entry, close: b.close?.entry || null, eday: day })),
    ...line.ticks.filter(p => p.k === 'time' || closeIds.has(p.entry)).map(p => ({ k: 'pin', id: p.id, s: p.min - PIN_H, e: p.min, c: missions[p.id] ? missionContact(missions[p.id]) : entryContact(p.contact), xp: p.xp, label: p.label, entry: p.entry, eday: day })),
    ...(alone && now != null ? [{ k: 'live', id: alone.id || null, s: alone.start, e: Math.max(now, alone.start + 5), c: alone.id ? missionContact(missions[alone.id]) : null }] : []),
    ...workouts.map(w => ({ k: 'workout', s: w.s, e: w.s + (Number(w.min) || 30), c: 'salute', w })),
    ...timed.map(x => { const a = atMinute(x.at); return { k: 'plan', id: x.id, s: a, e: hm(x.at) != null ? a + estimate(missions[x.id]) : phaseEnd(a), c: missionContact(missions[x.id]), at: x.at, due: !!x.due }; })
  ].map(clip).filter(x => x.e > x.s);
  const lanes = { L: packLanes(L.map(clip).filter(x => x.e > x.s)), R: packLanes(R) };
  return { day, rel: line.rel, now, xp: d.xp, body: d.body, blocks: blocks.map(clip), spill, dots, dues, rows, loose, lanes };
};

// Tutte le colonne, dal primo giorno del registro a due mesi avanti.
export const agendaColumns = (state, nowMs) => {
  const today = gameDay(nowMs), { from, to } = dayBounds(state, nowMs);
  const span = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 864e5);
  const a = agendaDays(state, nowMs, { back: span(from, today), ahead: span(today, to) });
  const usual = usualNight(state, today);
  const days = a.days.map(d => fromDay(state, d, nowMs, usual));
  days.forEach((d, i) => {
    const sp = i ? days[i - 1].spill : [];
    if (!sp.length) return;
    d.blocks = [...sp.map(clip), ...d.blocks];
    const evSp = sp.filter(b => b.k === 'event').map(b => ({ k: 'event', id: b.id, s: b.s, e: b.e, c: b.c, out: b.out, miss: b.miss, done: !b.out && !b.miss, spill: true }));
    if (evSp.length) d.lanes.L = packLanes([...evSp, ...d.lanes.L.map(({ li, ln, ...x }) => x)]);
  });
  return { today, from, to, days };
};

// Dove si lascia una riga trascinata: la fase della giornata a quell'altezza della colonna (0 = le 5, 1 = le 5 dopo).
export const phaseAtY = frac => {
  const min = COL_START + Math.max(0, Math.min(0.999, frac)) * (COL_END - COL_START);
  return PHASES.findLast(p => p.start <= min) || PHASES[0];
};

// Settimana e pile (Pol, 28/12, docs/design.md "Agenda: settimana e pile"). `key` lega la stessa cosa nelle due viste: è
// quello che fa scivolare ogni tessera al suo posto passando dall'una all'altra.
const keyOf = x => x.k === 'event' ? `e|${x.id}${x.spill ? '|s' : ''}` : x.k === 'workout' ? `w|${x.s}` : x.entry ? `x|${x.entry}` : `${x.k}|${x.id || ''}`;
// Nella settimana: gli impegni larghi quanto la colonna, il resto anche, ma rientrato se cade dentro un impegno.
export const weekTiles = d => {
  const { L, R } = d.lanes, at = x => x.k === 'pin' ? x.e : x.s;
  const solid = R.filter(x => x.k !== 'pin'), packed = new Map(packLanes(solid.map(x => ({ ...x, li: 0, ln: 1 }))).map(x => [keyOf(x), x]));
  return [...L, ...R].map(x => {
    const lane = x.k === 'event' ? x : x.k === 'pin' ? { li: 0, ln: 1 } : packed.get(keyOf(x));
    return { ...x, key: keyOf(x), li: lane.li, ln: lane.ln, inn: x.k !== 'event' && L.some(e => at(x) < e.e && (x.k === 'pin' ? at(x) > e.s : e.s < x.e)) };
  });
};
// Nella pila: prima quello senza ora, poi tutto in ordine d'inizio. Quello che continua dalla notte prima sta solo nel suo giorno.
// `now` è il posto della riga rossa (quante tessere le stanno sopra), solo oggi e solo se adesso non si è dentro niente.
export const pileItems = d => {
  const rowOf = new Map(d.rows.filter(r => r.k === 'event').map(r => [r.id, r]));
  const loose = d.loose.map(x => ({ ...x, loose: true, key: `l|${x.k}|${x.id}` }));
  const timed = [...d.lanes.L.filter(x => !x.spill), ...d.lanes.R].map(x => {
    const r = x.k === 'event' ? rowOf.get(x.id) : null;
    return { ...x, key: keyOf(x), at: r ? r.min : x.k === 'pin' ? x.e : x.s, end: r ? r.end : x.e, ph: x.at, ...(r ? { xp: r.xp, entry: r.e, eday: r.eday } : {}) };
  }).map(x => ({ ...x, live: x.k === 'live' || (d.now != null && x.k === 'event' && x.out && x.at <= d.now) }))
    .sort((a, b) => a.at - b.at || a.end - b.end);
  const items = [...loose, ...timed];
  const now = d.now == null || timed.some(x => x.live) ? null : loose.length + timed.filter(x => x.at <= d.now).length;
  return { items, now };
};
