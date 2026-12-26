// Missioni: cosa posso fare ora (grill-me critico del 26/12/2026, docs/design.md "Missioni: cosa posso fare ora").
// In cima i gruppi con qualcosa di fattibile adesso: le storyline per data più vicina, poi le sciolte per contatto.
// Fattibile = non bloccata, non in attesa, non rimandata, col suo `need` soddisfatto adesso (come i consigli di Oggi,
// ma senza ordinarle). Le storyline senza niente da fare ora vanno in fondo, col motivo. Solo calcoli.
import { gameDay } from './dates.js';
import { isBlocked, isDone, isWaiting, restsToday } from './missions.js';
import { isLater } from './phase.js';
import { needNow, feasibleNow } from './next.js';
import { missionContact, LAD_CONTACTS } from './rules.js';
import { orderOpen, whenOf } from './story.js';
import { allStorylines } from './board.js';

export const NOW_SHOW = 3;
const live = (m, day) => m && !m.dropped && !m.sos && !isDone(m, day);

export const doableNow = (m, missions, nowMs, day = gameDay(nowMs)) =>
  live(m, day) && m.type !== 'evento' && !restsToday(m, day) && !isBlocked(m, missions, nowMs) && !isWaiting(m) && !isLater(m, nowMs) && feasibleNow(m, missions, nowMs, day);

// Perché una missione aperta adesso non si può fare, in una parola: aspetta qualcuno, serve una persona o una session,
// non è l'ora, è per un altro giorno, è un impegno, è bloccata da altro.
export const whyNot = (m, missions, nowMs, day = gameDay(nowMs)) => {
  if (m.type === 'evento') return { kind: 'event', at: m.when || '' };
  if (isWaiting(m)) return { kind: 'wait' };
  if (isLater(m, nowMs)) return { kind: 'later', day: m.plan || '' };
  if (restsToday(m, day)) return { kind: 'rest' };
  if (isBlocked(m, missions, nowMs)) return { kind: 'blocked' };
  const need = needNow(m) || {};
  if (need.with?.length) return { kind: 'with', who: need.with };
  if (need.session) return { kind: 'session' };
  if (need.cond) return { kind: 'cond', v: need.cond };
  return { kind: 'hours' };
};

export const missionsNow = (state, nowMs) => {
  const { missions } = state, day = gameDay(nowMs);
  const can = m => doableNow(m, missions, nowMs, day);
  const stories = allStorylines(state, nowMs).filter(s => s.open).map(s => {
    const open = orderOpen(s.ids.map(id => missions[id]).filter(m => live(m, day)), day);
    const main = open.find(m => m.main);
    const at = s.due || main?.aim || '';
    const ids = open.filter(can).map(m => m.id);
    // Il motivo: quello della prima missione che non porta a nient'altro di aperto (una foglia), se no della prima.
    const leaf = open.find(m => !open.some(x => x.to === m.id)) || open[0];
    return { name: s.name, contact: s.contact, done: s.done, total: s.total, at, ids, one: open.length === 1 ? open[0].id : null, why: ids.length || !leaf ? null : whyNot(leaf, missions, nowMs, day) };
  });
  const byDate = (a, b) => (a.at || '9999').localeCompare(b.at || '9999') || a.name.localeCompare(b.name);
  const loose = Object.values(missions).filter(m => !m.story && live(m, day));
  const contacts = LAD_CONTACTS.map(c => {
    const mine = loose.filter(m => missionContact(m) === c).sort((a, b) => (whenOf(a) || '9999').localeCompare(whenOf(b) || '9999') || (a.createdAt || 0) - (b.createdAt || 0));
    return { c, all: mine.map(m => m.id), ids: mine.filter(can).map(m => m.id) };
  }).filter(g => g.all.length);
  const finished = allStorylines(state, nowMs).filter(s => !s.open).sort((a, b) => (b.last || 0) - (a.last || 0));
  return {
    day,
    stories: stories.filter(s => s.ids.length).sort(byDate),
    contacts: contacts.filter(g => g.ids.length),
    idle: [...stories.filter(s => !s.ids.length).sort(byDate)],
    quiet: contacts.filter(g => !g.ids.length),
    finished: finished.map(s => ({ name: s.name, contact: s.contact, total: s.total, first: s.ids[s.ids.length - 1] }))
  };
};
