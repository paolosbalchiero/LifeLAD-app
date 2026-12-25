// Missioni rifatta (grill-me e valutazione con Pol del 25/12/2026, docs/design.md "Missioni rifatta"): "a che punto sono?".
// Le strade delle storyline seguite, le altre, le missioni sciolte per durata. Solo calcoli, niente disegno.
import { gameDay, parseDay, weekStart } from './dates.js';
import { isBlocked } from './missions.js';
import { flattenLog } from './progress.js';
import { estimate } from './rules.js';
import { whenOf } from './story.js';
import { allStorylines } from './board.js';
import { FOLLOW_MAX } from './follow.js';

export const ROAD_MOVES = 3;
export const FADE_DAYS = 7;
export const SOON_DAYS = 7;
const DAY = 864e5;

// Resta solo un appuntamento con data e ora: è già in Agenda, qui non serve.
const onlyDates = open => open.length > 0 && open.every(m => m.type === 'evento' && m.when);

// Dove dovresti essere oggi: da quando è nata la storyline alla sua prima scadenza la strada si percorre a passo costante,
// e il giorno della scadenza si è sulla missione che scade. Senza scadenza non c'è.
export const shadowAt = (list, nowMs) => {
  const open = list.filter(m => m.status !== 'done' && whenOf(m));
  if (!open.length) return -1;
  const m = open.reduce((a, b) => whenOf(b) < whenOf(a) ? b : a), k = list.indexOf(m);
  const from = Math.min(...list.map(x => x.createdAt || nowMs)), to = parseDay(whenOf(m).slice(0, 10)).getTime() + DAY;
  const f = to <= from ? 1 : Math.max(0, Math.min(1, (nowMs - from) / (to - from)));
  return Math.min(k, Math.round(f * k));
};

export const daysTo = (due, day) => due ? Math.round((parseDay(due) - parseDay(day)) / DAY) : null;

export const roadsBoard = (state, nowMs, ranked = []) => {
  const { missions, game } = state, day = gameDay(nowMs), names = game?.follow?.stories || [];
  const can = new Set(ranked), worked = {};
  // L'ultima volta che ci hai lavorato: registro, passi, chiusure. Le missioni tolte non contano.
  for (const e of flattenLog(state.log || {})) if (e.missionId) worked[e.missionId] = Math.max(worked[e.missionId] || 0, e.t || 0);
  const lastOf = m => Math.max(worked[m.id] || 0, m.status === 'done' ? Number(m.doneAt) || 0 : 0, ...(m.steps || []).map(s => s.done ? Number(s.doneAt) || 0 : 0));
  const all = allStorylines(state, nowMs).map(s => {
    const list = s.ids.map(id => missions[id]), left = list.filter(m => m.status !== 'done');
    const locked = left.filter(m => isBlocked(m, missions, nowMs)), touched = Math.max(0, ...list.map(lastOf)), n = daysTo(s.due, day);
    return {
      ...s, finished: !s.open, hide: onlyDates(left),
      at: list.findIndex(m => m.status !== 'done'), shadow: shadowAt(list, nowMs),
      idle: touched ? Math.min(FADE_DAYS, Math.max(0, Math.floor((nowMs - touched) / DAY))) : FADE_DAYS,
      moves: s.ids.filter(id => can.has(id)).slice(0, ROAD_MOVES),
      locked: locked.map(m => m.id), soon: n !== null && n <= SOON_DAYS
    };
  });
  // Finita questa settimana: la strada piena resta fino a domenica, poi va in archivio da sola.
  const fresh = s => s.finished && s.last && gameDay(s.last) >= weekStart(day);
  const mine = names.map(x => all.find(s => s.name === x)).filter(Boolean);
  const roads = [...mine.filter(s => !s.finished && !s.hide), ...mine.filter(fresh)].slice(0, FOLLOW_MAX);
  const rest = all.filter(s => !s.finished && !s.hide && !names.includes(s.name))
    .sort((a, b) => !a.done - !b.done || (a.due || '9999').localeCompare(b.due || '9999') || b.done / b.total - a.done / a.total || a.name.localeCompare(b.name));
  const others = rest.filter(s => s.done || s.soon), later = rest.filter(s => !s.done && !s.soon);
  const loose = [[], [], []];
  for (const id of ranked) {
    const m = missions[id];
    if (m && !m.story) loose[estimate(m) <= 15 ? 0 : estimate(m) <= 30 ? 1 : 2].push(id);
  }
  return { day, roads, others, later, next: [...others, ...later].slice(0, 3).map(s => s.name), loose };
};

// Cosa è cambiato dall'ultima volta che hai guardato (solo su questo dispositivo): di quanto cammina il Lad
// e quali lucchetti saltano. La prima volta non si muove niente.
export const roadsSeen = roads => Object.fromEntries(roads.map(s => [s.name, { done: s.done, locked: s.locked }]));
export const roadsNews = (roads, seen, missions) => Object.fromEntries(roads.map(s => {
  const was = seen?.[s.name];
  return [s.name, {
    walk: was ? Math.max(0, s.done - was.done) : 0,
    freed: was ? (was.locked || []).filter(id => s.ids.includes(id) && !s.locked.includes(id) && missions[id]?.status !== 'done') : []
  }];
}).filter(([, n]) => n.walk || n.freed.length));
