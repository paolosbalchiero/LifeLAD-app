// Ordine di una storyline: come succederanno le cose (grill-me con Pol del 24/12/2026, docs/design.md "Ordine delle storyline").
// 1. Un prerequisito sta sempre prima di quello che sblocca, e ne eredita la data se è più vicina.
// 2. Prima ciò che è scaduto, di oggi o di domani, per data e ora; poi le missioni senza data, che di solito
//    preparano il prossimo impegno; poi il resto, per data e ora.
// 3. Tra le missioni senza data: prima quelle che portano a una data, poi quelle che sbloccano altro, poi le più vecchie;
//    in fondo quelle che aspettano qualcosa scritto a parole.
import { addDays } from './dates.js';

const NONE = '9999';
export const whenOf = m => m.when || (m.due ? `${m.due}T23:59` : '');
const created = (a, b) => (a.createdAt || 0) - (b.createdAt || 0) || String(a.id).localeCompare(String(b.id));

export const orderOpen = (list, day) => {
  const byId = new Map(list.map(m => [m.id, m]));
  const children = new Map(list.map(m => [m.id, []]));
  for (const m of list) if (m.prereqId !== m.id && byId.has(m.prereqId)) children.get(m.prereqId).push(m.id);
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
    const i = Math.max(0, left.findIndex(m => !byId.has(m.prereqId) || m.prereqId === m.id || placed.has(m.prereqId)));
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
