// Storyline ad albero (grill-me del 26/12/2026, docs/design.md "Storyline ad albero").
// Ogni missione porta a una cosa sola (`to`, una missione della stessa storyline); la radice è la main quest (`main`).
// Una missione con dei rami sotto aspetta che siano chiusi tutti. Una missione-tappa (`tappa`) non ha lavoro suo:
// si chiude da sola quando l'ultimo ramo si chiude, con +20 XP "Ramo chiuso".
import { BRANCH_XP, questXp } from './rules.js';

const shut = m => !m || m.status === 'done';
const cache = new WeakMap();
// Figli di ogni missione: chi porta a lei.
export const kidsIndex = missions => {
  let idx = cache.get(missions);
  if (idx) return idx;
  idx = new Map();
  for (const m of Object.values(missions)) {
    if (!m.to || m.to === m.id || !missions[m.to]) continue;
    if (!idx.has(m.to)) idx.set(m.to, []);
    idx.get(m.to).push(m.id);
  }
  cache.set(missions, idx);
  return idx;
};
export const kidsOf = (missions, id) => (kidsIndex(missions).get(id) || []).map(k => missions[k]);
// I rami ancora aperti (le tolte non contano).
export const openKids = (missions, id) => kidsOf(missions, id).filter(k => !shut(k) && !k.dropped);

// La strada fino alla main quest: questa, poi a cosa porta, fino alla radice (al massimo 20 passi, contro i giri).
export const pathUp = (missions, id) => {
  const out = [], seen = new Set();
  for (let m = missions[id]; m && !seen.has(m.id) && out.length < 20; m = missions[m.to]) { seen.add(m.id); out.push(m.id); }
  return out;
};

// Tutti i discendenti di una missione (per non farla portare a uno dei suoi rami).
export const below = (missions, id) => {
  const out = new Set(), todo = [id];
  while (todo.length) for (const k of kidsOf(missions, todo.pop())) if (!out.has(k.id) && k.id !== id) { out.add(k.id); todo.push(k.id); }
  return out;
};

// Gli XP raccolti nelle missioni sotto a questa, dal registro (più `extra`, voci che si stanno scrivendo). Solo da vedere e
// per il bonus: sono già contati (Pol, 28/12/2026).
export const insideXp = (missions, log, id, extra = []) => {
  const ids = below(missions, id);
  return [...Object.values(log || {}).flatMap(d => d.entries || []), ...extra].reduce((s, e) => s + (ids.has(e.missionId) ? e.xp || 0 : 0), 0);
};
// Il bonus di una tappa: fisso per un ramo, in proporzione per la main quest che è solo un contenitore.
export const tappaXp = (missions, log, id, extra = []) => missions[id]?.main ? questXp(insideXp(missions, log, id, extra)) : BRANCH_XP;

// Le missioni-tappa che si chiudono per la chiusura (o la rinuncia) di `ids`, salendo: ognuna dà il suo bonus.
// `missions` e `log` sono lo stato prima della chiusura, `extra` le voci della chiusura; `mkId(ms)` dà l'id di una voce.
export const tappaCloses = (missions, ids, nowMs, mkId, log = {}, extra = []) => {
  const closing = new Set(ids), writes = [], added = [], prev = {};
  let k = 0;
  for (const id of ids) {
    for (let p = missions[missions[id]?.to]; p && p.tappa && !shut(p) && !closing.has(p.id); p = missions[p.to]) {
      const left = kidsOf(missions, p.id).filter(x => !shut(x) && !x.dropped && !closing.has(x.id));
      if (left.length) break;
      closing.add(p.id);
      const { id: pid, ...data } = p;
      prev[pid] = data;
      writes.push({ coll: 'missions', id: pid, data: { ...data, status: 'done', doneAt: nowMs }, message: `${p.main ? 'Completata' : 'Ramo chiuso'}: ${p.title}` });
      added.push({ id: mkId(nowMs + 10 + k), t: nowMs + 10 + k++, kind: 'bonus', tag: 'branch', missionId: pid, contact: p.contact, xp: tappaXp(missions, log, pid, [...extra, ...added]), label: `${p.main ? 'Completata' : 'Ramo chiuso'}: ${p.title}` });
    }
  }
  return { writes, added, prev };
};
