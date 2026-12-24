import { isLater } from './phase.js';
import { DURATION, chunkOf, isBlocked, isDone, isWaiting } from './missions.js';

export const DAY_END = 1410;
export const MAX_BLOCKS = 9;
export const MAX_MINUTES = 330;
export const MAX_QUICK = 3;
export const EVENING_KIT = 'k1';
export const ROUTINE = ['h2', 'h3'];

export const LEGACY_RULES = {
  sessionContacts: ['studio', 'palco'],
  maxBlocks: MAX_BLOCKS, chainsCountMinutes: false,
  walk: 'always', walkFixed: 20, walkMax: Infinity, walkNeedsHint: true,
  duringMax: () => 1,
  pauseAfter: 'session', pauseNeedsHint: true,
  chain: { order: ['people', 'ctx', 'story'], weights: { people: 3, ctx: 2, story: 1, place: 0 }, strong: [], maxStrong: 2, maxWeak: 2, durStrong: 25, durWeak: 25, zoneMin: 0 }
};

export const RULES = {
  sessionContacts: ['studio', 'palco', 'live'],
  maxBlocks: Infinity, chainsCountMinutes: true,
  walk: 'outside', walkFixed: 20, walkMax: 45, walkNeedsHint: false,
  duringMax: dur => dur >= 60 ? 2 : 1,
  pauseAfter: 'long', pauseNeedsHint: false,
  chain: { order: ['people', 'place', 'ctx', 'story'], weights: { people: 8, place: 4, ctx: 2, story: 1 }, strong: ['people', 'place'], maxStrong: 3, maxWeak: 2, durStrong: 45, durWeak: 25, zoneMin: 10 }
};

export const startMinute = nowMin => nowMin < 360 ? 600 : Math.ceil((nowMin + 10) / 15) * 15;

export const splitNames = v => String(v || '').split(/,|\s+e\s+|\//).map(x => x.trim()).filter(Boolean);

export const distanceKm = (a, b) => {
  const rad = d => d * Math.PI / 180;
  const dLat = rad(b.lat - a.lat), dLon = rad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

export const walkMinutes = km => Math.max(5, Math.ceil((km * 1.3) / 4.8 * 60 / 5) * 5);

const windows = (m, startMin) => {
  if (ROUTINE.includes(m.id)) return [[startMin, Math.max(startMin + 60, 690)], [startMin, DAY_END]];
  const energy = Number(m.energy) || 2;
  if (energy === 3) return [[600, 780], [900, 1080], [startMin, DAY_END]];
  if (energy === 2) return [[840, 1140], [600, 840], [startMin, DAY_END]];
  return [[1140, 1380], [startMin, DAY_END]];
};

export const linker = ({ rules = RULES, places = {} } = {}) => {
  const isSession = m => (m.ctx || []).includes('session') || (rules.sessionContacts.includes(m.contact) && m.type !== 'free');
  const locate = m => {
    const p = m.placeId && places[m.placeId];
    if (p && p.lat != null) return { lat: Number(p.lat), lon: Number(p.lon) };
    return m.lat != null && m.lon != null ? { lat: Number(m.lat), lon: Number(m.lon) } : null;
  };
  const links = (a, x) => {
    const out = {};
    const ap = splitNames(a.people).map(n => n.toLowerCase());
    const person = splitNames(x.people).find(n => ap.includes(n.toLowerCase()));
    if (person) out.people = person;
    const shared = (x.ctx || []).find(k => (a.ctx || []).includes(k)) || (x.ctx || []).find(k => k === 'session' && isSession(a));
    if (shared) out.ctx = shared;
    if (a.story && x.story === a.story) out.story = a.story;
    if (rules.chain.zoneMin) {
      const la = locate(a), lx = locate(x);
      if (la && lx) {
        const km = distanceKm(la, lx);
        const minutes = km < 0.05 ? 0 : walkMinutes(km);
        if (minutes <= rules.chain.zoneMin) out.place = minutes;
      }
    }
    return out;
  };
  const score = l => Object.keys(l).reduce((s, k) => s + (rules.chain.weights[k] || 0), 0);
  return { isSession, locate, links, score };
};

export const planDay = ({
  missions, day, nowMin, nowMs, wantedIds = [], mainId = '', weekStoryId = '', timer = null,
  places = {}, home = null, hintsDone = [], rules = RULES
}) => {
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
  const hintOk = id => !hintsDone.includes(id);
  const xpHints = new Set();
  const awardable = id => hintOk(id) && !xpHints.has(id) && (xpHints.add(id), true);
  const { isSession, locate, links, score } = linker({ rules, places });
  const walkFor = m => {
    if (rules.walk === 'always') return rules.walkFixed;
    const loc = locate(m);
    if (loc && home) {
      const km = distanceKm(home, loc);
      if (km < 0.1) return 0;
      const w = walkMinutes(km);
      return w > rules.walkMax ? 0 : w;
    }
    return (m.ctx || []).includes('fuori') ? rules.walkFixed : 0;
  };
  const wanted = new Set(wantedIds);
  const open = all.filter(m => !isDone(m, day));
  const cand = open.filter(m => !m.sos && m.type !== 'evento' && !isBlocked(m, missions, nowMs) && !used.has(m.id) && !isWaiting(m) && !isLater(m, nowMs));
  const prio = m => m.id === mainId ? 0 : wanted.has(m.id) ? 1 : m.id === weekStoryId ? 2 : ROUTINE.includes(m.id) ? 3 : m.type === 'storia' ? 4 : m.type === 'secondaria' ? 5 : 6;
  cand.sort((a, b) => prio(a) - prio(b) || (a.due || '9999').localeCompare(b.due || '9999'));
  const kit = missions[EVENING_KIT];
  if (kit && !isDone(kit, day) && cand.includes(kit)) {
    const t = place([[1320, 1410], [startMin, DAY_END]], 10);
    if (t >= 0) { items.push({ id: EVENING_KIT, kind: 'main', start: t, end: t + 10 }); used.add(EVENING_KIT); }
  }
  let total = 0;
  const companionsUsed = new Set();
  for (const m of cand) {
    if (used.has(m.id)) continue;
    if (items.length >= rules.maxBlocks || total >= MAX_MINUTES) break;
    if (m.type === 'free' && prio(m) > 3 && items.filter(x => missions[x.id]?.type === 'free').length >= MAX_QUICK) continue;
    const chunk = chunkOf(m);
    if (chunk?.waiting) continue;
    const dur = chunk ? Math.min(180, Math.ceil(chunk.min / 5) * 5) : Math.min(180, Number(m.mins) || DURATION[m.type] || 30);
    const win = windows(m, startMin);
    const sess = isSession(m) && !chunk;
    const pre = sess && (!rules.walkNeedsHint || hintOk('piedi')) ? walkFor(m) : 0;
    let t = -1;
    if (pre) {
      for (const w of win) {
        for (let x = Math.max(w[0], startMin) + pre; x + dur <= Math.min(w[1], DAY_END); x += 15) {
          if (free(x - pre, x + dur)) { t = x; break; }
        }
        if (t >= 0) break;
      }
      if (t >= 0) busy.push([t - pre, t + dur]);
    } else t = place(win, dur);
    if (t < 0) continue;
    used.add(m.id);
    total += dur;
    items.push({ id: m.id, kind: 'main', start: t, end: t + dur });
    if (pre) items.push({ hint: 'piedi', kind: 'walk', start: t - pre, end: t, parent: m.id, xp: awardable('piedi') });
    if (sess) {
      const max = rules.duringMax(dur);
      let s = t + 15, added = 0;
      for (const x of open) {
        if (added >= max) break;
        if (x.id === m.id || used.has(x.id) || companionsUsed.has(x.id) || x.type !== 'free' || !(x.ctx || []).includes('session') || isBlocked(x, missions, nowMs)) continue;
        const len = Number(x.mins) || 10;
        companionsUsed.add(x.id);
        used.add(x.id);
        items.push({ id: x.id, kind: 'during', start: s, end: s + len, parent: m.id });
        s += len;
        added += 1;
      }
      if (!added && hintOk('contenuto')) items.push({ hint: 'contenuto', kind: 'during', start: t + 15, end: t + 25, parent: m.id, xp: awardable('contenuto') });
    }
    const pauseWanted = rules.pauseAfter === 'long' ? dur >= 45 : sess && dur >= 45;
    if (pauseWanted && (!rules.pauseNeedsHint || hintOk('pausa')) && free(t + dur, t + dur + 10)) {
      busy.push([t + dur, t + dur + 10]);
      items.push({ hint: 'pausa', kind: 'pause', start: t + dur, end: t + dur + 10, parent: m.id, xp: awardable('pausa') });
    }
    let cur = Math.max(t + dur, ...items.filter(x => x.parent === m.id && x.kind === 'pause').map(x => x.end));
    let linked = 0;
    const ranked = cand.map(x => ({ x, l: links(m, x) })).sort((p, q) => score(q.l) - score(p.l));
    for (const { x, l } of ranked) {
      if (linked >= rules.chain.maxStrong) break;
      if (used.has(x.id) || x.id === m.id || x.sos) continue;
      const kind = rules.chain.order.find(k => k in l);
      if (!kind) continue;
      const strong = rules.chain.strong.includes(kind);
      if (!strong && linked >= rules.chain.maxWeak) continue;
      const limit = strong ? rules.chain.durStrong : rules.chain.durWeak;
      const full = Number(x.mins) || DURATION[x.type];
      if (full > limit) continue;
      const len = Math.min(limit, Number(x.mins) || DURATION[x.type] || 30);
      if (rules.chainsCountMinutes && total + len > MAX_MINUTES) break;
      if (!free(cur, cur + len)) break;
      busy.push([cur, cur + len]);
      items.push({ id: x.id, kind: 'chain', start: cur, end: cur + len, parent: m.id, link: { kind, value: l[kind] }, combo: linked + 2 });
      used.add(x.id);
      cur += len;
      linked += 1;
      if (rules.chainsCountMinutes) total += len;
    }
    busy.push([cur, cur + 15]);
  }
  return items;
};
