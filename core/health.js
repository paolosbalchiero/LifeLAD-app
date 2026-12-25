// Dati di Salute (Pol, 24/12): il Comando rapido "LifeLAD Salute" scrive un file di testo nel repository privato
// (dati/salute/), l'app legge l'ultimo e riempie `days`. Ogni file porta gli ultimi giorni, così i salti si recuperano.
// Righe: S|valore|inizio|fine (sonno), P|passi|giorno, K|kcal attive|giorno, R|battiti a riposo|giorno,
// W|tipo|inizio|fine (allenamento).
import { addDays } from './dates.js';
import { hmToMin, minToHm } from './character.js';
import { workoutKind } from './workouts.js';

const strip = ({ id, ...data }) => data;
const stamp = s => { const m = String(s || '').trim().match(/^(\d{4}-\d{2}-\d{2})[T ](\d{1,2})[:.](\d{2})/); return m ? { day: m[1], min: Date.parse(`${m[1]}T00:00:00Z`) / 60000 + Number(m[2]) * 60 + Number(m[3]) } : null; };
// Dal telefono i numeri possono arrivare all'italiana (11.177 o 812,4) o all'inglese.
// Un separatore seguito da tre cifre esatte è delle migliaia, a meno che dopo ne venga un altro diverso.
const number = s => {
  const m = String(s || '').replace(/[\s\u00a0\u202f'’]/g, '').match(/^\d+(?:[.,]\d+)*/);
  if (!m) return null;
  const parts = m[0].split(/[.,]/), seps = m[0].replace(/\d/g, '');
  if (!seps) return Number(m[0]);
  const thousands = parts.at(-1).length === 3 && new Set(seps).size === 1 && parts[0].length <= 3 && parts[0] !== '0';
  return thousands ? Number(parts.join('')) : Number(`${parts.slice(0, -1).join('')}.${parts.at(-1)}`);
};
const AWAKE = /svegli|awake/i, IN_BED = /a letto|in ?bed/i;
const GAP = 120; // sveglio più di due ore: è un altro sonno
const hours = min => Math.round(min / 6) / 10;

const union = list => {
  const out = [];
  for (const x of [...list].sort((a, b) => a.a - b.a)) {
    const l = out.at(-1);
    if (l && x.a <= l.b) l.b = Math.max(l.b, x.b); else out.push({ ...x });
  }
  return out;
};
const blocks = list => {
  const out = [];
  for (const x of union(list)) {
    const l = out.at(-1);
    if (l && x.a - l.b <= GAP) { l.b = x.b; l.sum += x.b - x.a; } else out.push({ a: x.a, b: x.b, sum: x.b - x.a });
  }
  return out;
};

export const parseHealth = text => {
  const asleep = [], inBed = [], days = {};
  let since = Infinity; // da quando il file ha dati
  const put = (d, k, v) => { if (v != null && v > 0) (days[d] ??= {})[k] = Math.round(v); };
  for (const line of String(text || '').split(/\r?\n/)) {
    const [k, v, s, e] = line.split('|');
    const a = stamp(s);
    if (!a) continue;
    since = Math.min(since, a.min);
    if (k === 'S') {
      const b = stamp(e);
      if (!b || b.min <= a.min || AWAKE.test(v)) continue;
      (IN_BED.test(v) ? inBed : asleep).push({ a: a.min, b: b.min });
    } else if (k === 'P') put(a.day, 'steps', number(v));
    else if (k === 'K') { const n = number(v); put(a.day, 'activeKcal', n > 15000 ? n / 1000 : n); } // 512.345 erano decimali, non migliaia
    else if (k === 'R') put(a.day, 'restHR', number(v));
    else if (k === 'W') { const b = stamp(e); if (b && b.min > a.min) ((days[a.day] ??= {}).workouts ??= []).push({ at: minToHm(a.min), k: workoutKind(v), min: b.min - a.min }); }
  }
  // La notte sta nel giorno del risveglio; se quel giorno ha più sonni vale il più lungo.
  const nights = {};
  for (const x of blocks(asleep.length ? asleep : inBed)) {
    const day = new Date(x.b * 60000).toISOString().slice(0, 10);
    if (!nights[day] || x.sum > nights[day].sum) nights[day] = x;
  }
  // La prima notte del periodo può essere tagliata a metà: si usa solo se il file ha dati di almeno due ore prima.
  const first = Object.keys(nights).sort()[0];
  for (const [d, x] of Object.entries(nights)) if (d !== first || Object.keys(nights).length === 1 || x.a - since >= GAP) (days[d] ??= {}).night = { bed: minToHm(x.a), wake: minToHm(x.b), sleepH: hours(x.sum) };
  return days;
};

const apart = (a, b) => { const d = Math.abs(hmToMin(a) - hmToMin(b)); return Math.min(d, 1440 - d); };
const NEAR = 45;
const similar = (x, n) => x.bed && x.wake ? apart(x.bed, n.bed) <= NEAR && apart(x.wake, n.wake) <= NEAR : Math.abs(Number(x.sleepH) - n.sleepH) <= 1;

// Regola del sonno di Pol: simili vale il Watch, molto diversi l'app chiede (`watch` resta in attesa nel giorno).
export const mergeHealth = (days, parsed, today) => {
  const writes = [];
  for (const [d, x] of Object.entries(parsed).sort(([a], [b]) => a.localeCompare(b))) {
    if (d > today) continue;
    const prev = days?.[d] ? strip(days[d]) : {};
    const next = { ...prev };
    if (d < today) for (const k of ['steps', 'activeKcal', 'restHR']) if (x[k] != null && (k === 'restHR' || x[k] > (Number(prev[k]) || 0))) next[k] = x[k];
    // Gli allenamenti si riconoscono dall'ora d'inizio: quelli già visti restano com'erano.
    if (x.workouts) {
      const had = new Map((prev.workouts || []).map(w => [w.at, w]));
      for (const w of x.workouts) had.set(w.at, { ...had.get(w.at), ...w });
      next.workouts = [...had.values()].sort((p, q) => p.at.localeCompare(q.at));
    }
    if (x.night && prev.src !== 'me') {
      const mine = prev.bed || prev.wake || prev.sleepH != null;
      if (!mine || prev.src === 'watch' || similar(prev, x.night)) { Object.assign(next, x.night, { src: 'watch' }); delete next.watch; }
      else next.watch = x.night;
    }
    if (JSON.stringify(next) !== JSON.stringify(prev)) writes.push({ coll: 'days', id: d, data: next, message: `Salute: ${d}` });
  }
  return writes;
};

const saveDay = (state, day, change, message) => {
  const prev = state.days?.[day] ? strip(state.days[day]) : null;
  const data = { ...(prev || {}) };
  change(data);
  return { writes: [{ coll: 'days', id: day, data, message }], undo: { day: null, ids: [], missions: {}, days: { [day]: prev } } };
};
export const chooseNight = (state, day, who) => saveDay(state, day, d => {
  if (who === 'watch' && d.watch) Object.assign(d, d.watch, { src: 'watch' }); else d.src = 'me';
  delete d.watch;
}, `Notte: ${day}`);
export const saveNight = (state, day, { bed, wake }) => saveDay(state, day, d => {
  const b = hmToMin(bed), w = hmToMin(wake);
  Object.assign(d, { bed, wake, sleepH: hours(((w - b) % 1440 + 1440) % 1440), src: 'me' });
  delete d.watch;
}, `Notte: ${day}`);
export const saveEnergy = (state, day, energy) => saveDay(state, day, d => { d.energy = energy; }, `Energia: ${day}`);
export const saveMood = (state, day, mood) => saveDay(state, day, d => { d.mood = mood; }, `Umore: ${day}`);
export const skipNight = (state, day) => saveDay(state, day, d => { d.checkin = true; }, `Notte saltata: ${day}`);
// La riga della notte in Oggi serve finché la notte manca e non l'hai saltata.
export const nightMissing = x => !(x?.checkin || x?.bed || x?.sleepH != null);

// Notti: le ultime n, la più recente in cima. Con `sleep.from` l'obiettivo si vede solo da quel giorno.
export const nightsView = (days, day, me, n = 7) => {
  const from = me?.sleep?.from || null, goal = hmToMin(me?.sleep?.bed) ?? 60;
  const abs = m => (m < 720 ? m + 1440 : m);
  return Array.from({ length: n }, (_, i) => addDays(day, -i)).map(d => {
    const x = days?.[d] || {}, on = !!from && d >= from;
    return { day: d, bed: x.bed || null, wake: x.wake || null, sleepH: x.sleepH != null ? Number(x.sleepH) : null, energy: x.energy != null ? Number(x.energy) : null, mood: x.mood != null ? Number(x.mood) : null, watch: x.watch || null, late: on && x.bed ? abs(hmToMin(x.bed)) > abs(goal) : false, goal: on ? goal : null };
  });
};
