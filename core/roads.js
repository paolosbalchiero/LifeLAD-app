// Missioni rifatta (grill-me e valutazione con Pol del 25/12/2026, docs/design.md "Missioni rifatta"): "a che punto sono?".
// Le strade delle storyline seguite, le altre, le missioni sciolte per durata. Solo calcoli, niente disegno.
import { gameDay, parseDay, weekStart } from './dates.js';
import { isBlocked } from './missions.js';
import { flattenLog } from './progress.js';
import { estimate, missionContact, LAD_CONTACTS } from './rules.js';
import { whenOf, orderOpen } from './story.js';
import { addDays } from './dates.js';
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
  // Le finite (non più tra le seguite) per l'esagono "✓ n" in fondo all'alveare, le più recenti prima.
  const finished = all.filter(s => s.finished && !roads.includes(s)).sort((a, b) => (b.last || 0) - (a.last || 0));
  return { day, roads, others, later, finished, next: [...others, ...later].slice(0, 3).map(s => s.name), loose, hive: looseHive(missions) };
};

// Cosa è cambiato dall'ultima volta che hai guardato (solo su questo dispositivo): di quanto cammina il Lad
// e quali lucchetti saltano. La prima volta non si muove niente.
const closedIds = (s, missions) => s.ids.filter(id => missions[id]?.status === 'done');
export const roadsSeen = (roads, missions = {}) => Object.fromEntries(roads.map(s => [s.name, { done: s.done, locked: s.locked, closed: closedIds(s, missions) }]));
export const roadsNews = (roads, seen, missions) => Object.fromEntries(roads.map(s => {
  const was = seen?.[s.name];
  return [s.name, {
    walk: was ? Math.max(0, s.done - was.done) : 0,
    closed: was?.closed ? closedIds(s, missions).filter(id => !was.closed.includes(id)) : [],
    freed: was ? (was.locked || []).filter(id => s.ids.includes(id) && !s.locked.includes(id) && missions[id]?.status !== 'done') : []
  }];
}).filter(([, n]) => n.walk || n.freed.length || n.closed.length));

// Missioni come archivio (grill-me del 26/12/2026, docs/design.md "Missioni come archivio").
// Impellente: scaduta, o con una scadenza o un impegno entro 7 giorni. Dà la data da mostrare, o null.
export const HOT_DAYS = 7;
export const hotDate = (m, day) => {
  const w = m && m.status !== 'done' && !m.dropped ? whenOf(m) : '';
  return w && w.slice(0, 10) <= addDays(day, HOT_DAYS) ? w.slice(0, 10) : null;
};

// I rami a strisce di una storyline: una striscia per ogni ramo che entra nella main quest (senza main quest, per
// ogni missione che non porta a niente). Dentro la striscia tutto il ramo, sottorami compresi: le chiuse per ora di
// chiusura, poi le aperte come succederanno (la testa del ramo per ultima). Le chiuse senza `to` (fatte prima
// degli alberi) non hanno un ramo: stanno a parte, davanti alla main quest.
export const branchStrips = (missions, name, day) => {
  const all = Object.values(missions).filter(m => m.story === name && !m.dropped);
  const byId = new Map(all.map(m => [m.id, m]));
  const main = all.find(m => m.main) || null;
  const headOf = m => { let x = m; for (let n = 0; x.to && byId.has(x.to) && x.to !== main?.id && n < 20; n++) x = byId.get(x.to); return x; };
  const doneOrder = (a, b) => (a.doneAt || 0) - (b.doneAt || 0);
  const groups = new Map(), loose = [];
  for (const m of all) {
    if (m === main) continue;
    // Una chiusa senza `to` è la testa di un ramo se qualcuno porta a lei, se no sta a parte.
    if (m.status === 'done' && !(m.to && byId.has(m.to)) && !all.some(x => x.to === m.id)) { loose.push(m); continue; }
    const h = headOf(m).id;
    if (!groups.has(h)) groups.set(h, []);
    groups.get(h).push(m);
  }
  const pos = new Map(orderOpen(all.filter(m => m.status !== 'done' && m !== main), day).map((m, i) => [m.id, i]));
  const strips = [...groups].map(([head, list]) => ({
    head,
    done: list.filter(m => m.status === 'done').sort(doneOrder).map(m => m.id),
    open: orderOpen(list.filter(m => m.status !== 'done'), day).map(m => m.id)
  })).sort((a, b) => (a.open.length ? Math.min(...a.open.map(id => pos.get(id))) : 1e9) - (b.open.length ? Math.min(...b.open.map(id => pos.get(id))) : 1e9));
  return { main: main?.id || null, done: loose.sort(doneOrder).map(m => m.id), strips, total: all.length, closed: all.filter(m => m.status === 'done').length };
};

// Le sciolte (senza storyline) come archivio: un grappolo per contatto, prima le impellenti e poi le più vecchie.
export const looseHive = missions => {
  const open = Object.values(missions).filter(m => !m.story && m.status !== 'done' && !m.dropped);
  return LAD_CONTACTS.map(c => ({
    c, ids: open.filter(m => missionContact(m) === c)
      .sort((a, b) => (whenOf(a) || '9999').localeCompare(whenOf(b) || '9999') || (a.createdAt || 0) - (b.createdAt || 0)).map(m => m.id)
  })).filter(g => g.ids.length);
};
