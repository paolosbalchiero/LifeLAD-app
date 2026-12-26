// Ordine di una storyline: come succederanno le cose (grill-me con Pol del 24/12/2026, docs/design.md "Ordine delle storyline").
// 1. Un prerequisito sta sempre prima di quello che sblocca, e ne eredita la data se è più vicina.
// 2. Prima ciò che è scaduto, di oggi o di domani, per data e ora; poi le missioni senza data, che di solito
//    preparano il prossimo impegno; poi il resto, per data e ora.
// 3. Tra le missioni senza data: prima quelle che portano a una data, poi quelle che sbloccano altro, poi le più vecchie;
//    in fondo quelle che aspettano qualcosa scritto a parole.
import { addDays } from './dates.js';
import { isBlocked } from './missions.js';

const NONE = '9999';
export const whenOf = m => m.when || (m.due ? `${m.due}T23:59` : '');
const created = (a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id));

export const orderOpen = (list, day) => {
  const byId = new Map(list.map(m => [m.id, m]));
  // children: cosa viene dopo una missione. Il prerequisito viene prima di chi sblocca; un ramo prima di quello
  // a cui porta (`to`, albero del 26/12). Così ogni missione eredita la data più vicina tra quelle che sblocca.
  const children = new Map(list.map(m => [m.id, []]));
  const before = new Map(list.map(m => [m.id, []]));
  const edge = (a, b) => { if (a !== b && byId.has(a) && byId.has(b)) { children.get(a).push(b); before.get(b).push(a); } };
  for (const m of list) { edge(m.prereqId, m.id); edge(m.id, m.to); }
  // Tutto quello che si sblocca a catena dopo una missione.
  const reach = id => {
    const seen = new Set(), todo = [id];
    while (todo.length) for (const c of children.get(todo.pop())) if (c !== id && !seen.has(c)) { seen.add(c); todo.push(c); }
    return seen;
  };
  const soon = addDays(day, 1);
  const key = new Map(list.map(m => {
    const after = [...reach(m.id)];
    const at = [m.id, ...after].map(id => whenOf(byId.get(id)) || NONE).sort()[0];
    const near = at.slice(0, 10) <= soon;
    const group = near ? 0 : whenOf(m) ? 2 : 1;
    return [m.id, { group, at, waits: m.prereqText && !m.unlocked ? 1 : 0, opens: after.length ? 0 : 1 }];
  }));
  const cmp = (a, b) => {
    const x = key.get(a.id), y = key.get(b.id);
    return x.group - y.group || (x.group === 1 ? x.waits - y.waits : 0) || x.at.localeCompare(y.at) || x.opens - y.opens || created(a, b);
  };
  const left = [...list].sort(cmp), out = [], placed = new Set();
  while (left.length) {
    // Se due missioni si aspettano a vicenda (dato sbagliato) si prende comunque la prima: niente sparisce.
    const i = Math.max(0, left.findIndex(m => before.get(m.id).every(x => placed.has(x))));
    const [m] = left.splice(i, 1);
    placed.add(m.id);
    out.push(m);
  }
  return out;
};

// Tutta la strada: prima le chiuse per ora di chiusura, poi le aperte come succederanno.
export const orderStory = (list, day) => [
  ...list.filter(m => m.status === 'done').sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0) || created(a, b)),
  ...orderOpen(list.filter(m => m.status !== 'done'), day)
];

// La pagina della storyline (Pol, 26/12/2026, "Storyline ad albero"): la main quest in cima e sotto i rami aperti
// che ci portano, in ordine di come succederanno (i rami del traguardo più vicino prima). Le chiuse non compaiono
// nell'albero: ogni nodo dice quante del suo ramo sono chiuse su quante. Le fatte e le tolte stanno a parte.
// Senza main quest (storyline non ancora convertita) le radici sono le missioni che non portano a nessuna.
// In evidenza la missione da cui si arriva, se è aperta; se no la prima del percorso che si può fare.
export const storyPage = (missions, name, day, nowMs, focusId = null) => {
  const all = Object.values(missions).filter(m => m.story === name);
  const live = orderStory(all.filter(m => !m.dropped), day);
  const pos = new Map(live.map((m, i) => [m.id, i]));
  const kids = new Map(live.map(m => [m.id, []]));
  for (const m of live) if (m.to && m.to !== m.id && kids.has(m.to)) kids.get(m.to).push(m.id);
  const open = m => m.status !== 'done';
  const blocked = live.filter(m => open(m) && isBlocked(m, missions, nowMs)).map(m => m.id);
  // Data ereditata: la propria, o quella della cosa a cui porta, salendo.
  const eff = (id, n = 0) => whenOf(missions[id]) || (n < 20 && kids.has(missions[id].to) ? eff(missions[id].to, n + 1) : NONE);
  // Un ramo si ordina sulla data più vicina che serve: quella ereditata o una che sta dentro di lui.
  const seen = new Set();
  const node = id => {
    seen.add(id);
    const ks = kids.get(id).filter(k => !seen.has(k)).map(node).sort((a, b) => a.key.localeCompare(b.key) || pos.get(a.id) - pos.get(b.id));
    const m = missions[id];
    const own = open(m) ? eff(id) : NONE;
    return { id, key: [own, ...ks.map(k => k.key)].sort()[0], kids: ks.filter(k => open(missions[k.id]) || k.kids.length), done: ks.reduce((n, k) => n + k.done, 0) + (open(m) ? 0 : 1), total: ks.reduce((n, k) => n + k.total, 0) + 1 };
  };
  const main = live.find(m => m.main);
  const roots = (main ? [main] : []).concat(live.filter(m => m !== main && !(m.to && kids.has(m.to)))).map(m => node(m.id))
    .filter(r => r.id === main?.id || open(missions[r.id]) || r.kids.length);
  const walk = (ns, out = []) => { for (const n of ns) { if (open(missions[n.id])) out.push(n.id); walk(n.kids, out); } return out; };
  const flat = walk(roots);
  const ok = id => !blocked.includes(id) && missions[id].type !== 'evento';
  // Da una missione bloccata: la prima che si può fare sotto di lei (è quella che la sblocca).
  const under = id => { const out = []; const go = n => { for (const k of n.kids) { if (open(missions[k.id])) out.push(k.id); go(k); } }; const find = ns => { for (const n of ns) { if (n.id === id) return n; const f = find(n.kids); if (f) return f; } return null; }; const n = find(roots); if (n) go(n); return out; };
  const from = focusId && flat.includes(focusId) ? (blocked.includes(focusId) ? under(focusId).find(id => !blocked.includes(id)) : focusId) : null;
  const focus = from || flat.find(ok) || flat.find(id => !blocked.includes(id)) || flat[0] || null;
  return {
    name, total: live.length, main: main?.id || null,
    done: live.filter(m => !open(m)).sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0)).map(m => m.id),
    dropped: all.filter(m => m.dropped).sort((a, b) => (a.doneAt || 0) - (b.doneAt || 0)).map(m => m.id),
    roots: roots.map(function strip({ key, ...n }) { return { ...n, kids: n.kids.map(strip) }; }), blocked, focus
  };
};
