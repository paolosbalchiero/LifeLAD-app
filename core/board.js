// La schermata Missioni (docs/design.md, tavola 6, A con "manca 1"): storyline, contatti, ricerca.
import { gameDay, weekStart } from './dates.js';
import { isBlocked, isDone } from './missions.js';
import { wanted } from './wanted.js';
import { flattenLog } from './progress.js';
import { orderStory, whenOf } from './story.js';
import { missionContact, contactLevels, LAD_CONTACTS } from './rules.js';

export const MOVING_DAYS = 7;
export const NEAR_END = 2;

const context = (state, nowMs) => {
  const day = gameDay(nowMs);
  const missions = state.missions;
  const w = new Set(wanted(missions, flattenLog(state.log || {}), day).missions);
  const blocked = m => isBlocked(m, missions, nowMs);
  // Prima le ricercate, poi le sbloccate, poi la scadenza più vicina, poi le più vecchie.
  const priority = (a, b) => (w.has(b.id) - w.has(a.id)) || (blocked(a) - blocked(b)) ||
    (a.due || '9999').localeCompare(b.due || '9999') || (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id));
  return { day, missions, w, blocked, priority, open: m => !isDone(m, day) };
};

export const storylines = (state, nowMs) => {
  const cx = context(state, nowMs);
  const groups = {};
  // Le missioni tolte ("non serve più") non contano: né tra le fatte, né nel totale, né per dire che si muove.
  for (const m of Object.values(cx.missions)) if (m.story && !m.dropped) (groups[m.story] ??= []).push(m);
  return Object.entries(groups).map(([name, all]) => {
    const list = orderStory(all, cx.day);
    const open = list.filter(cx.open);
    const count = c => open.filter(m => missionContact(m) === c).length;
    const contact = open.map(missionContact).filter(Boolean).sort((a, b) => count(b) - count(a))[0] ?? missionContact(list[0]);
    const done = list.filter(m => m.status === 'done').length;
    // Il prossimo passo segue lo stesso ordine della strada: il primo che si può fare.
    const next = open.find(m => !cx.blocked(m)) ?? open[0] ?? null;
    return {
      name, contact, contacts: [...new Set(open.map(missionContact).filter(Boolean))], ids: list.map(m => m.id), total: list.length, done, open: open.length,
      last: Math.max(0, ...list.map(m => Number(m.doneAt) || 0)),
      next: next?.id ?? null,
      due: open.map(whenOf).filter(Boolean).sort()[0]?.slice(0, 10) || '',
      wanted: open.filter(m => cx.w.has(m.id)).length,
      left: done && open.length <= NEAR_END ? open.length : 0
    };
  }).filter(s => s.open);
};

// Tessera della storyline in Oggi (grill-me del 24/12): prima quella della settimana, poi quelle in movimento, poi le altre.
export const STORY_PICKS = 6;
export const storyPicks = (state, nowMs) => {
  const b = missionsBoard(state, nowMs), all = [...b.moving, ...b.still];
  const week = state.missions?.[state.weeks?.[weekStart(b.day)]?.story]?.story || '';
  const first = all.filter(s => s.name === week);
  return { week: first[0]?.name || null, list: [...first, ...all.filter(s => s.name !== week)].slice(0, STORY_PICKS) };
};

// La storyline della settimana si salva come missione (weeks/{lunedì}.story): la prossima da fare. name null = nessuna.
export const chooseWeekStory = (state, name, nowMs) => {
  const s = name ? storylines(state, nowMs).find(x => x.name === name) : null;
  if (name && !s?.next) return null;
  const id = weekStart(gameDay(nowMs)), { id: _i, version: _v, updatedAt: _u, ...prev } = state.weeks?.[id] || {};
  return { writes: [{ coll: 'weeks', id, op: 'set', data: { ...prev, story: s ? s.next : '' }, message: s ? `Storyline della settimana: ${name}` : 'Storyline della settimana tolta' }] };
};

export const missionsBoard = (state, nowMs) => {
  const cx = context(state, nowMs);
  const all = storylines(state, nowMs);
  const recent = s => nowMs - s.last < MOVING_DAYS * 864e5;
  const moving = all.filter(recent).sort((a, b) => b.last - a.last);
  const still = all.filter(s => !recent(s)).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || b.wanted - a.wanted || b.total - a.total);
  const open = Object.values(cx.missions).filter(cx.open);
  const levels = contactLevels(flattenLog(state.log || {}));
  const contacts = LAD_CONTACTS.map(c => {
    const mine = open.filter(m => missionContact(m) === c);
    return { id: c, open: mine.length, wanted: mine.filter(m => cx.w.has(m.id)).length, stories: all.filter(s => s.contacts.includes(c)).length, ...levels[c] };
  });
  return {
    day: cx.day, moving, still, contacts,
    counts: { open: open.length, blocked: open.filter(cx.blocked).length, repeat: open.filter(m => m.repeat).length, stories: all.length }
  };
};

export const contactBoard = (state, contact, nowMs) => {
  const cx = context(state, nowMs);
  const mine = Object.values(cx.missions).filter(m => missionContact(m) === contact);
  const open = mine.filter(cx.open).sort(cx.priority);
  const stories = storylines(state, nowMs).filter(s => open.some(m => m.story === s.name))
    .sort((a, b) => b.last - a.last || b.done - a.done)
    .map(s => ({ ...s, mine: open.filter(m => m.story === s.name).map(m => m.id) }));
  const level = contactLevels(flattenLog(state.log || {}))[contact];
  return {
    id: contact, ...level,
    open: open.length,
    next: open.find(m => !cx.blocked(m))?.id ?? null,
    stories,
    loose: open.filter(m => !m.story).map(m => m.id),
    blocked: open.filter(cx.blocked).length,
    closed: mine.filter(m => m.status === 'done').sort((a, b) => (b.doneAt || 0) - (a.doneAt || 0)).map(m => m.id)
  };
};

// Cerca: testo nel titolo, nei passi, nelle note, nelle persone e nella storyline; filtri come in dashbored.
export const findMissions = (state, nowMs, { q = '', blocked = false, repeat = false, done = false, ctx = '' } = {}) => {
  const cx = context(state, nowMs);
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const text = m => [m.title, m.notes, m.people, m.story, ...(m.steps || []).map(s => s.t)].join(' ').toLowerCase();
  if (!words.length && !blocked && !repeat && !done && !ctx) return [];
  return Object.values(cx.missions)
    .filter(m => done ? m.status === 'done' : cx.open(m))
    .filter(m => !blocked || cx.blocked(m))
    .filter(m => !repeat || m.repeat)
    .filter(m => !ctx || (m.ctx || []).includes(ctx))
    .filter(m => words.every(x => text(m).includes(x)))
    .sort(done ? (a, b) => (b.doneAt || 0) - (a.doneAt || 0) : cx.priority)
    .map(m => m.id);
};
