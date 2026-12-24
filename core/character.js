// Personaggio e Diario (grill-me del 22/12, design.md "Personaggio e Diario"): calcoli puri e scritture.
import { addDays, weekStart, gameDay, calendarDay, minuteOfDay } from './dates.js';
import { flattenLog, activeDays, currentStreak, bestStreak, isActiveEntry } from './progress.js';
import { isDone, markRepeat, unmarkRepeat } from './missions.js';
import { contactLevels, entryContact, closeXp, timerXp, LAD_CONTACTS } from './rules.js';
import { storyOf } from './mission.js';

const strip = ({ id, ...data }) => data;
const norm = s => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const num = v => (v === '' || v == null || Number.isNaN(Number(v)) ? null : Number(v));
export const hmToMin = s => { const m = String(s || '').match(/(\d{1,2})[:.](\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
export const minToHm = n => `${String(Math.floor(((n % 1440) + 1440) % 1440 / 60)).padStart(2, '0')}:${String(((n % 60) + 60) % 60).padStart(2, '0')}`;

// ---------- streak ----------
export const streakInfo = (log, day) => {
  const entries = flattenLog(log || {});
  const days = activeDays(entries);
  const set = new Set(days);
  const ws = weekStart(day);
  return { current: currentStreak(days, day), best: bestStreak(days), week: Array.from({ length: 7 }, (_, i) => { const d = addDays(ws, i); return { day: d, active: set.has(d), future: d > day }; }) };
};

// ---------- sonno ----------
// La notte appartiene al giorno del risveglio. In orario: a letto entro l'orario (char/me.sleep.bed) e sveglia nella finestra.
export const sleepTarget = me => {
  const s = me?.sleep || {};
  const bed = hmToMin(s.bed) ?? 60;
  const w = String(s.wake || '').match(/(\d{1,2})[:.](\d{2})\s*[–-]\s*(\d{1,2})[:.](\d{2})/);
  return { bed, wakeFrom: w ? Number(w[1]) * 60 + Number(w[2]) : 8 * 60 + 30, wakeTo: w ? Number(w[3]) * 60 + Number(w[4]) : 9 * 60 + 30, until: s.until || null };
};
const bedAbs = m => (m < 12 * 60 ? m + 1440 : m);
export const sleepHours = (bed, wake) => { const b = hmToMin(bed), w = hmToMin(wake); if (b == null || w == null) return null; let d = w + 1440 - bedAbs(b); if (d <= 0) d += 1440; return Math.round(d / 6) / 10; };
export const nightOnTime = (doc, target) => {
  const b = hmToMin(doc?.bed), w = hmToMin(doc?.wake);
  if (b == null || w == null) return null;
  return bedAbs(b) <= bedAbs(target.bed) && w >= target.wakeFrom && w <= target.wakeTo;
};

// ---------- come sto ----------
export const howAmI = (days, day, n = 7) => Array.from({ length: n }, (_, i) => {
  const d = addDays(day, i - n + 1);
  const x = days?.[d] || {};
  const sleepH = num(x.sleepH) ?? sleepHours(x.bed, x.wake);
  return { day: d, sleepH, bed: x.bed || null, wake: x.wake || null, energy: num(x.energy), mood: num(x.mood), steps: num(x.steps), activeKcal: num(x.activeKcal), src: x.src || null };
});

// ---------- check-in ----------
export const needsCheckin = (days, day) => { const x = days?.[day] || {}; return !(x.checkin || (num(x.energy) != null && (x.bed || num(x.sleepH) != null))); };

export const saveCheckin = (state, day, { bed, wake, energy, mood, skip = false }) => {
  const prev = state.days?.[day];
  const data = { ...(prev ? strip(prev) : {}), checkin: true };
  if (!skip) {
    if (bed) data.bed = bed;
    if (wake) data.wake = wake;
    const h = sleepHours(bed, wake);
    if (h != null) data.sleepH = h;
    if (energy != null) data.energy = energy;
    if (mood != null) data.mood = mood;
  }
  return { writes: [{ coll: 'days', id: day, data, message: skip ? `Check-in saltato: ${day}` : `Check-in: ${day}` }], undo: { day: null, ids: [], missions: {}, days: { [day]: prev ? strip(prev) : null } }, summary: { kind: 'checkin', sleepH: data.sleepH ?? null } };
};

// ---------- stagione ----------
// Ogni obiettivo è collegato a una storyline: quella della sua missione, o quella il cui nome compare nel titolo.
export const seasonView = ({ seasons, missions, days, char }, day) => {
  const s = Object.values(seasons || {}).filter(x => x.start <= day && day <= x.end).sort((a, b) => b.start.localeCompare(a.start))[0];
  if (!s) return null;
  const stories = [...new Set(Object.values(missions).map(m => m.story).filter(Boolean))];
  const target = sleepTarget(char?.me);
  const goals = (s.goals || []).map(g => {
    const m = g.missionId && missions[g.missionId];
    const story = g.story || m?.story || stories.filter(n => norm(g.title).includes(norm(n))).sort((a, b) => b.length - a.length)[0] || '';
    const out = { title: g.title, story, missionId: m?.id || null, done: !!g.done || (m ? isDone(m, day) : false) };
    if (story) {
      const list = Object.values(missions).filter(x => x.story === story && !x.dropped);
      out.total = list.length;
      out.closed = list.filter(x => x.status === 'done').length;
      out.next = list.length ? storyOf(missions, list[0]).list.find(id => missions[id].status !== 'done') || null : null;
    }
    if (/sonno/i.test(g.title)) {
      const nights = Object.entries(days || {}).filter(([d]) => d >= s.start && d <= day).map(([, x]) => nightOnTime(x, target)).filter(v => v != null);
      out.sleep = { onTime: nights.filter(Boolean).length, marked: nights.length };
    }
    return out;
  });
  const left = Math.max(0, Math.round((Date.parse(`${s.end}T12:00:00Z`) - Date.parse(`${day}T12:00:00Z`)) / 864e5));
  return { id: s.id, name: s.name, start: s.start, end: s.end, left, goals };
};

// ---------- diario ----------
export const diary = (log, day, nDays = 14) => {
  const entries = flattenLog(log || {});
  const ws = weekStart(day);
  const week = Object.fromEntries(LAD_CONTACTS.map(c => [c, { xp: 0, mins: 0 }]));
  for (const e of entries) {
    if (e.day < ws || e.day > day) continue;
    const c = entryContact(e.contact);
    if (!c) continue;
    week[c].xp += e.xp || 0;
    if (e.kind === 'time') week[c].mins += e.mins || 0;
  }
  const days = Array.from({ length: nDays }, (_, i) => addDays(day, -i)).map(d => {
    const es = entries.filter(e => e.day === d);
    return { day: d, xp: es.reduce((s, e) => s + (e.xp || 0), 0), closed: es.filter(e => e.kind === 'mission').length, mins: es.filter(e => e.kind === 'time').reduce((s, e) => s + (e.mins || 0), 0), labels: es.filter(e => e.kind === 'mission').slice(0, 3).map(e => e.label), active: es.some(isActiveEntry) };
  });
  return { week: Object.entries(week).map(([c, v]) => ({ c, ...v })).filter(x => x.xp || x.mins).sort((a, b) => b.xp - a.xp), weekXp: Object.values(week).reduce((s, v) => s + v.xp, 0), days };
};

// ---------- trofei (regole §11) ----------
export const trophies = ({ log, missions }, day) => {
  const entries = flattenLog(log || {});
  const closes = entries.filter(e => e.kind === 'mission');
  const best = bestStreak(activeDays(entries)), cur = currentStreak(activeDays(entries), day);
  const studioH = Math.floor(entries.filter(e => e.kind === 'time' && entryContact(e.contact) === 'studio').reduce((s, e) => s + (e.mins || 0), 0) / 60);
  const lv = Math.max(...Object.values(contactLevels(entries)).map(x => x.level));
  const boss = closes.some(e => missions[e.missionId]?.boss);
  const stories = [...new Set(Object.values(missions).map(m => m.story).filter(Boolean))];
  const storyDone = stories.some(s => { const l = Object.values(missions).filter(m => m.story === s && !m.dropped); return l.length > 1 && l.every(m => m.status === 'done'); });
  const t = (id, title, done, left) => ({ id, title, done, left: done ? '' : left });
  return [
    t('first', 'Prima missione', closes.length > 0, 'chiudi una missione'),
    t('boss', 'Primo boss', boss, 'chiudi un boss'),
    t('streak7', 'In serie', best >= 7, `${cur}/7 giorni di fila`),
    t('streak30', 'Inarrestabile', best >= 30, `${cur}/30 giorni di fila`),
    t('studio', 'Topo da studio', studioH >= 10, `${studioH}/10 ore col timer in Studio`),
    t('lv5', 'Livello 5', lv >= 5, `livello ${lv}/5 nel contatto migliore`),
    t('fifty', 'Cinquanta', closes.length >= 50, `${closes.length}/50 missioni`),
    t('ep', 'EP chiuso', missions.e3?.status === 'done', 'master pronti'),
    t('epout', 'EP fuori', missions.e4?.status === 'done', "l'EP pubblicato"),
    t('story', 'Storia chiusa', storyDone, 'chiudi tutta una storyline')
  ];
};

// ---------- correggere una voce del registro ----------
// Ora (anche cambiando giorno), minuti delle voci di tempo, missione o contatto. Annulla rimette tutto com'era.
export const editEntry = (state, d, entryId, patch) => {
  const doc = state.log?.[d];
  const e = doc?.entries?.find(x => x.id === entryId);
  if (!e) return null;
  const ne = { ...e };
  const writes = [];
  const prevMissions = {};
  if (patch.t != null && Number.isFinite(patch.t)) ne.t = patch.t;
  if (e.kind === 'time' && patch.mins != null) { ne.mins = Math.max(1, Math.round(Number(patch.mins) || 1)); ne.xp = timerXp(ne.mins); }
  const newM = patch.missionId ? state.missions[patch.missionId] : null;
  if ('missionId' in patch && (patch.missionId || null) !== (e.missionId || null)) {
    if (e.kind === 'time') {
      if (newM) { ne.missionId = newM.id; ne.contact = newM.contact; } else delete ne.missionId;
    } else if (e.kind === 'mission' && newM) {
      const old = e.missionId && state.missions[e.missionId];
      if (old) { prevMissions[old.id] = strip(old); writes.push({ coll: 'missions', id: old.id, data: old.repeat ? unmarkRepeat(strip(old), e.t) : { ...strip(old), status: 'open', doneAt: null }, message: `Riaperta: ${old.title}` }); }
      prevMissions[newM.id] = strip(newM);
      ne.missionId = newM.id; ne.contact = newM.contact; ne.xp = closeXp(newM); ne.label = newM.title;
    }
  }
  if (patch.contact && !ne.missionId) ne.contact = patch.contact;
  if (e.kind === 'time') { const m = ne.missionId && state.missions[ne.missionId]; ne.label = `${m ? m.title : String(e.label || '').replace(/ · \d+ min$/, '')} · ${ne.mins} min`; }
  if (e.kind === 'mission' && ne.missionId) {
    const m = state.missions[ne.missionId];
    if (m && (ne.t !== e.t || ne.missionId !== e.missionId)) {
      prevMissions[m.id] ??= strip(m);
      writes.push({ coll: 'missions', id: m.id, data: m.repeat ? markRepeat(ne.missionId === e.missionId ? unmarkRepeat(strip(m), e.t) : strip(m), ne.t) : { ...strip(m), status: 'done', doneAt: ne.t }, message: `Chiusa: ${m.title}` });
    }
  }
  const nd = gameDay(ne.t);
  const rest = doc.entries.filter(x => x.id !== entryId);
  if (nd === d) writes.push({ coll: 'log', id: d, data: { ...strip(doc), entries: [...rest, ne].sort((a, b) => a.t - b.t) }, message: `Voce corretta: ${ne.label}` });
  else {
    writes.push(rest.length ? { coll: 'log', id: d, data: { ...strip(doc), entries: rest }, message: `Voce spostata: ${ne.label}` } : { coll: 'log', id: d, op: 'delete', message: `Voce spostata: ${ne.label}` });
    const to = state.log?.[nd];
    writes.push({ coll: 'log', id: nd, data: { ...(to ? strip(to) : {}), entries: [...(to?.entries || []), ne].sort((a, b) => a.t - b.t) }, message: `Voce spostata: ${ne.label}` });
  }
  return { writes, undo: { day: nd, ids: [ne.id], missions: prevMissions, restore: { day: d, entries: [e] } }, summary: { kind: 'edit', label: ne.label, xp: ne.xp } };
};

export const entryWhen = ms => ({ day: calendarDay(ms), hm: minToHm(minuteOfDay(ms)) });
