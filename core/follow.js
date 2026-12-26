// Missione della giornata (grill-me con Pol del 25/12/2026; le seguite sono tolte dal 26/12, docs/design.md
// "Missioni: cosa posso fare ora"). Prima: storyline seguite e missione della giornata: se ne seguono fino a 3 (`game/follow`,
// {stories: [nomi]}), finché le togli o finiscono. Ogni giorno se ne sceglie una missione, una in tutto: la sceglie Pol,
// l'app la chiede. A posto se ne hai scelta o pescata una, o se oggi ci hai già lavorato.
import { gameDay, calendarDay, minuteOfDay } from './dates.js';
import { storylines } from './board.js';
import { rankNext } from './next.js';

export const FOLLOW_MAX = 3;
export const followed = (state, nowMs) => {
  const all = storylines(state, nowMs);
  return (state.game?.follow?.stories || []).map(n => all.find(s => s.name === n)).filter(Boolean).slice(0, FOLLOW_MAX);
};

export const toggleFollow = (state, name, nowMs) => {
  const names = followed(state, nowMs).map(s => s.name), had = names.includes(name);
  if (!had && names.length >= FOLLOW_MAX) return { full: true, writes: [] };
  if (!had && !storylines(state, nowMs).some(s => s.name === name)) return null;
  return { writes: [{ coll: 'game', id: 'follow', op: 'set', data: { stories: had ? names.filter(n => n !== name) : [...names, name] }, message: `${had ? 'Non più seguita' : 'Storyline seguita'}: ${name}` }], followed: !had };
};

// La pescata di oggi che vale come missione della giornata.
export const storyPickOf = ({ missions, game }, names, day) => (game?.picks?.day === day ? game.picks.ids || [] : []).find(id => names.includes(missions[id]?.story)) || null;

const HOURS = [11, 15, 18, 21];
export const ASK_STORIES = 3;
// Missione di oggi (seguite tolte, Pol 26/12/2026): si sceglie tra le storyline con qualcosa da fare oggi, le prime
// per data più vicina (scadenza, impegno o data della main quest). A posto se ne hai pescata una di una storyline,
// o se oggi ci hai già lavorato.
export const storyAsk = (state, nowMs) => {
  const { missions, log, game } = state, day = gameDay(nowMs), all = storylines(state, nowMs), names = all.map(s => s.name);
  if (!names.length || storyPickOf(state, names, day)) return null;
  const mine = id => !!missions[id]?.story, today = ms => ms && gameDay(ms) === day;
  if ((log?.[day]?.entries || []).some(e => mine(e.missionId)) || (game?.timer?.active && mine(game.timer.missionId))) return null;
  if (Object.values(missions).some(m => mine(m.id) && !m.dropped && (m.steps || []).some(s => s.done && today(s.doneAt)))) return null;
  // Quello che si può fare adesso o più tardi nella giornata; l'energia non toglie niente, la scelta è sua.
  const calDay = calendarDay(nowMs), nowMin = minuteOfDay(nowMs), can = new Set();
  for (const min of [nowMin, ...(calDay === day ? HOURS.map(h => h * 60).filter(h => h > nowMin) : [])]) {
    for (const r of rankNext({ missions, day, calDay, nowMs: nowMs + (min - nowMin) * 60000, nowMin: min })) can.add(r.id);
  }
  const at = s => s.due || s.ids.map(id => missions[id]).find(m => m?.main && m.status !== 'done')?.aim || '9999';
  const list = all.map(s => ({ name: s.name, contact: s.contact, done: s.done, total: s.total, at: at(s), ids: s.ids.filter(id => can.has(id)) }))
    .filter(s => s.ids.length).sort((a, b) => a.at.localeCompare(b.at) || a.name.localeCompare(b.name)).slice(0, ASK_STORIES)
    .map(({ at: _, ...s }) => s);
  return list.length ? list : null;
};
