import { DURATION, chunkOf, isBlocked, isDone, isWaiting } from './missions.js';

export const DAY_END = 1410;
export const MAX_BLOCKS = 9;
export const MAX_MINUTES = 330;
export const MAX_QUICK = 3;
export const EVENING_KIT = 'k1';
export const ROUTINE = ['h2', 'h3'];

export const startMinute = nowMin => nowMin < 360 ? 600 : Math.ceil((nowMin + 10) / 15) * 15;

const windows = (m, startMin) => {
  if (ROUTINE.includes(m.id)) return [[startMin, Math.max(startMin + 60, 690)], [startMin, DAY_END]];
  const energy = Number(m.energy) || 2;
  if (energy === 3) return [[600, 780], [900, 1080], [startMin, DAY_END]];
  if (energy === 2) return [[840, 1140], [600, 840], [startMin, DAY_END]];
  return [[1140, 1380], [startMin, DAY_END]];
};

export const planDay = ({ missions, day, nowMin, nowMs, wantedIds = [], mainId = '', weekStoryId = '', timer = null }) => {
  const startMin = startMinute(nowMin);
  if (startMin >= DAY_END) return [];
  const busy = [], items = [], used = new Set();
  const all = Object.values(missions);
  for (const m of all) {
    if (m.type === 'evento' && m.when && m.when.slice(0, 10) === day && !isDone(m, day)) {
      const [h, mm] = m.when.slice(11, 16).split(':').map(Number);
      busy.push([h * 60 + mm, h * 60 + mm + (Number(m.mins) || 60)]);
    }
  }
  if (timer) {
    busy.push([timer.startMin, Math.max(timer.startMin + 60, nowMin + 30)]);
    used.add(timer.missionId);
  }
  const free = (s, e) => s >= startMin && e <= DAY_END && !busy.some(b => s < b[1] && e > b[0]);
  const place = (win, dur) => {
    for (const w of win) {
      for (let t = Math.max(w[0], startMin); t + dur <= Math.min(w[1], DAY_END); t += 15) {
        if (free(t, t + dur + 15)) { busy.push([t, t + dur]); return t; }
      }
    }
    return -1;
  };
  const wanted = new Set(wantedIds);
  const open = all.filter(m => !isDone(m, day));
  const cand = open.filter(m => !m.sos && m.type !== 'evento' && !isBlocked(m, missions, nowMs) && !used.has(m.id) && !isWaiting(m));
  const prio = m => m.id === mainId ? 0 : wanted.has(m.id) ? 1 : m.id === weekStoryId ? 2 : ROUTINE.includes(m.id) ? 3 : m.type === 'storia' ? 4 : m.type === 'secondaria' ? 5 : 6;
  cand.sort((a, b) => prio(a) - prio(b) || (a.due || '9999').localeCompare(b.due || '9999'));
  const kit = missions[EVENING_KIT];
  if (kit && !isDone(kit, day) && cand.includes(kit)) {
    const t = place([[1320, 1410], [startMin, DAY_END]], 10);
    if (t >= 0) { items.push({ id: EVENING_KIT, start: t, end: t + 10 }); used.add(EVENING_KIT); }
  }
  let total = 0;
  for (const m of cand) {
    if (used.has(m.id)) continue;
    if (items.length >= MAX_BLOCKS || total >= MAX_MINUTES) break;
    if (m.type === 'free' && prio(m) > 3 && items.filter(x => missions[x.id]?.type === 'free').length >= MAX_QUICK) continue;
    const chunk = chunkOf(m);
    if (chunk?.waiting) continue;
    const dur = chunk ? Math.min(180, Math.ceil(chunk.min / 5) * 5) : Math.min(180, Number(m.mins) || DURATION[m.type] || 30);
    const t = place(windows(m, startMin), dur);
    if (t < 0) continue;
    used.add(m.id);
    total += dur;
    items.push({ id: m.id, start: t, end: t + dur });
    busy.push([t + dur, t + dur + 15]);
  }
  return items;
};
