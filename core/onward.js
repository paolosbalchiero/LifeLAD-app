// "A motore acceso" (Pol, 25/12/2026): chiusa una missione, una sola proposta sullo stesso filo, da iniziare subito.
import { buildToday, comboPosition } from './today.js';
import { linker, RULES } from './planner.js';
import { comboXp } from './xp.js';
import { URGENT_MAX, needNow } from './next.js';
import { FAMILY, missionContact, estimate, closeXp } from './rules.js';
import { openKids } from './tree.js';

// Il filo: sbloccata da quella appena chiusa, stessa persona, posto, contesto o storyline (come il planner), o stessa famiglia.
// Prima la sbloccata, poi i legami veri (persona, posto, storyline, famiglia) e solo in mancanza lo stesso contesto ("al
// computer" lega quasi tutto); a parità le urgenti, poi il legame più forte. Fuori quelle che non ci stanno prima del prossimo
// impegno, e quelle da fare con qualcuno che adesso non c'è (anche se il primo passo si fa da soli); durante un impegno solo le cose da fare lì. `state` è quello dopo la chiusura; `skip`: già proposte e ignorate.
export const threadNext = (state, closedId, nowMs, { skip = [], rules = RULES } = {}) => {
  const from = state.missions[closedId];
  if (!from || state.game?.timer?.active) return null;
  const { ranked, line } = buildToday({ ...state, nowMs, rules });
  const inside = line.events.some(e => e.start <= line.nowMin && line.nowMin < e.end);
  const room = Math.min(Infinity, ...line.events.filter(e => e.start > line.nowMin).map(e => e.start - line.nowMin));
  const { links, score } = linker({ rules, places: state.places || {} });
  const fam = m => FAMILY[missionContact(m)];
  const best = ranked.map((r, i) => ({ r, i, m: state.missions[r.id] }))
    .filter(({ r, m }) => !r.solo && m.id !== closedId && !skip.includes(m.id) && estimate(m) <= room && (!inside || needNow(m)?.session || needNow(m)?.with))
    .map(x => { const l = links(from, x.m), kin = fam(x.m) === fam(from); return { ...x, freed: x.m.prereqId === closedId || (x.m.id === from.to && !openKids(state.missions, x.m.id).some(k => k.id !== closedId)), real: kin || 'people' in l || 'place' in l || 'story' in l, s: score(l) + (kin ? 2 : 0) }; })
    .filter(x => x.freed || x.s > 0)
    .sort((a, b) => b.freed - a.freed || b.real - a.real || (b.r.level <= URGENT_MAX) - (a.r.level <= URGENT_MAX) || b.s - a.s || a.i - b.i)[0];
  if (!best) return null;
  // Il bonus vale se si inizia entro 30 minuti (regole §13): partendo dalla proposta è preso.
  const pos = comboPosition(state, best.m, nowMs + 1000, rules);
  return { id: best.m.id, mins: estimate(best.m), xp: closeXp(best.m), combo: comboXp(pos) };
};
