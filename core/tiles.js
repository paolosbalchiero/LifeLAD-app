// La griglia delle tessere di Oggi (Pol, 28/12/2026): quattro colonne per due righe, riempita per intero.
// Tre misure: mezza (h), singola (s), doppia (d). L'ordine lo sceglie Pol trascinandole (`game/tiles`).
import { addDays } from './dates.js';
import { missionContact, entryContact, FAMILY } from './rules.js';

export const TILES = ['xp', 'me', 'bo', 'sy', 'en', 'st', 'tr', 'du'];
export const COLS = 4, ROWS = 4; // righe da mezza tessera
const SPAN = { h: [1, 1], s: [1, 2], d: [2, 2] };

// L'ordine salvato, senza doppioni né tessere sconosciute; quelle che mancano vanno in fondo.
export const tileOrder = saved => [...new Set((saved || []).filter(k => TILES.includes(k))), ...TILES.filter(k => !(saved || []).includes(k))];

// Di che misura: ci sono tutte, e senza scadenze le mezze crescono al posto della doppia che manca.
export const tileSizes = due => { const s = due ? 'h' : 's'; return { xp: 's', me: s, bo: s, sy: 'd', en: s, st: s, tr: 's', ...(due && { du: 'd' }) }; };

// Ogni tessera nel primo posto in cui sta, riga per riga da sinistra; due mezze di fila finiscono una sopra l'altra.
export const packTiles = (order, sizes) => {
  const used = Array.from({ length: ROWS }, () => Array(COLS).fill(false)), out = {};
  for (const k of order) {
    if (!sizes[k]) continue;
    const [w, h] = SPAN[sizes[k]];
    find: for (let band = 0; band < ROWS; band += 2) for (let c = 0; c + w <= COLS; c++) for (let r = band; r + h <= band + 2; r++) {
      let free = true;
      for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) if (used[y][x]) free = false;
      if (!free) continue;
      for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) used[y][x] = true;
      out[k] = { k, size: sizes[k], c, r, w, h };
      break find;
    }
  }
  return out;
};

// Trascinando `k` fin lì (in colonne e mezze righe): l'ordine che la mette più vicina al dito, cambiando il meno possibile.
export const dropTile = (order, sizes, k, x, y) => {
  const rest = order.filter(q => q !== k), at = order.indexOf(k), tries = [order];
  for (let i = 0; i <= rest.length; i++) tries.push([...rest.slice(0, i), k, ...rest.slice(i)]);
  for (let i = 0; i < order.length; i++) if (i !== at) { const o = [...order]; [o[i], o[at]] = [o[at], o[i]]; tries.push(o); }
  const was = packTiles(order, sizes);
  let best = null;
  for (const o of tries) {
    const now = packTiles(o, sizes), p = now[k];
    if (Object.keys(now).length < Object.keys(was).length) continue;
    const far = Math.hypot(p.c + p.w / 2 - x, (p.r + p.h / 2 - y) / 2), moved = Object.keys(now).filter(q => now[q].c !== was[q].c || now[q].r !== was[q].r).length;
    const score = far + moved * 0.02;
    if (!best || score < best.score - 1e-9) best = { o, score };
  }
  return best.o;
};
export const saveTiles = (order, stacks = {}) => ({ writes: [{ coll: 'game', id: 'tiles', op: 'set', data: { order, stacks }, message: 'Tessere di Oggi riordinate' }] });

// ---------- pile (Pol, 29/12/2026, docs/design.md "Innesto dei LAD") ----------
// Ogni posto ha la sua tessera principale, che decide misura e posto (la griglia resta sempre piena); dietro si possono
// impilare le tessere dei LAD e si scorrono di lato. Storyline e scadenze no: la prima scorre già, la seconda va e viene.
export const EXTRA_TILES = ['cook'];
export const STACKABLE = ['xp', 'me', 'bo', 'en', 'st', 'tr'];
// Le pile salvate, pulite: solo posti impilabili, solo tessere dei LAD, ognuna in un posto solo.
export const tileStacks = saved => {
  const out = {}, used = new Set();
  for (const k of STACKABLE) {
    const list = (Array.isArray(saved?.[k]) ? saved[k] : []).filter(x => EXTRA_TILES.includes(x) && !used.has(x) && used.add(x));
    if (list.length) out[k] = list;
  }
  return out;
};
// Le tessere dei LAD non ancora messe da nessuna parte: stanno sotto la griglia quando la si modifica.
export const freeTiles = stacks => EXTRA_TILES.filter(x => !Object.values(stacks || {}).some(l => l.includes(x)));
// Mettere una tessera nella pila di un posto (togliendola da dov'era) o toglierla.
export const stackOff = (stacks, k) => tileStacks(Object.fromEntries(Object.entries(stacks || {}).map(([s, l]) => [s, l.filter(x => x !== k)])));
export const stackAdd = (stacks, slot, k) => {
  if (!STACKABLE.includes(slot) || !EXTRA_TILES.includes(k)) return tileStacks(stacks);
  const rest = stackOff(stacks, k);
  return tileStacks({ ...rest, [slot]: [...(rest[slot] || []), k] });
};

// ---------- la schermata della giornata ----------
const sum = list => (list || []).reduce((a, e) => a + (e.xp || 0), 0);
export const xpDays = (log, day, n = 14) => Array.from({ length: n }, (_, i) => addDays(day, i - n + 1)).map(d => ({ day: d, xp: sum(log[d]?.entries) }));
// Quello che hai fatto, una riga per missione con tutti i suoi XP (tempo, chiusura, premi), dall'ultima.
export const xpRows = (entries, missions) => {
  const by = new Map();
  for (const e of [...(entries || [])].sort((a, b) => a.t - b.t)) {
    if (!e.xp) continue;
    const m = missions[e.missionId], key = m ? e.missionId : e.id, was = by.get(key);
    by.delete(key);
    by.set(key, { id: m ? e.missionId : null, title: m ? m.short || m.title : e.label || '', contact: m ? missionContact(m) : e.contact, xp: (was?.xp || 0) + e.xp });
  }
  return [...by.values()].reverse();
};

// La tessera della giornata (Pol, 29/12/2026): l'esagono si chiude a spicchi, uno per famiglia di colore dei contatti,
// dal più grande. Lunghezze da 0 a 1 sul contorno: arriva a chiudersi alla media; oltre la media si divide tutto.
// Il contatto è quello della missione, se c'è, altrimenti quello della voce.
export const xpSlices = (entries, missions = {}, avg = 0) => {
  const by = {};
  for (const e of entries || []) {
    if (!(e.xp > 0)) continue;
    const c = (missions[e.missionId] && missionContact(missions[e.missionId])) || entryContact(e.contact), fam = FAMILY[c];
    if (fam) by[fam] = (by[fam] || 0) + e.xp;
  }
  const list = Object.entries(by).map(([fam, xp]) => ({ fam, xp })).sort((a, b) => b.xp - a.xp || a.fam.localeCompare(b.fam));
  const total = list.reduce((a, x) => a + x.xp, 0), den = Math.max(avg, total, 1);
  let at = 0;
  return list.map(x => { const s = { ...x, from: at / den, len: x.xp / den }; at += x.xp; return s; });
};
