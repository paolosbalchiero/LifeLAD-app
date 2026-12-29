// Storyline seguite (grill-me del 25/12/2026): tolte dall'interfaccia il 26/12 e con loro, il 29/12, la "Missione di oggi"
// che l'app chiedeva: le missioni le organizza Pol. Resta la pescata di una storyline, che in Oggi sta in cima.
import { storylines } from './board.js';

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
