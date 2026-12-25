// Mappa, "Mezzi" (grill-me del 24/12, docs/design.md): metro, tram e autobus (25/12). Solo calcoli.
// map/transit.json nasce da tools/transit.mjs con i dati aperti del Comune di Milano.
import { project } from './map.js';

// Nomi del Comune ("V.le Coni Zugna, 62 prima di C.so Colombo", "P.TA GENOVA F.S.") resi leggibili.
const SHORT = [[/\bv\.le\b/gi, 'Viale'], [/\bp\.?za\b/gi, 'Piazza'], [/\bp\.?zza\b/gi, 'Piazza'], [/\bp\.?le\b/gi, 'Piazzale'], [/\bp\.ta\b/gi, 'Porta'], [/\bc\.so\b/gi, 'Corso'], [/\bl\.go\b/gi, 'Largo'], [/\bstz\b\.?/gi, 'Stazione'], [/\bm\.te\b/gi, 'Monte'], [/\bp\.te\b/gi, 'Ponte'], [/\bcim\.\s*/gi, 'Cimitero '], [/\bnav\.\s*/gi, 'Naviglio '], [/\bf\.\s?s\.?(?=\s|$)/gi, 'FS']];
const expand = s => SHORT.reduce((a, [re, v]) => a.replace(re, v), String(s || '')).replace(/\s+/g, ' ').trim();
const KEEP = new Set(['FS', 'FN', 'QT8', 'XXIII', 'M1', 'M2', 'M3', 'M4', 'M5']);
const LOW = new Set(['di', 'del', 'della', 'dei', 'da', 'e']);
const cap = w => w.replace(/^([^a-zà-ú]*)([a-zà-ú])/i, (_, a, b) => a + b.toUpperCase());
export const titleCase = s => {
  const x = expand(s);
  const y = x !== x.toUpperCase() && !/[A-ZÀ-Ú]{4}/.test(x) ? x : x.split(' ').map((w, i) => (KEEP.has(w) ? w : i && LOW.has(w.toLowerCase()) ? w.toLowerCase() : w.toLowerCase().split(/(?<=[.'’])/).map(cap).join(''))).join(' ');
  return y.replace(/ (Dei|Di|Del|Della|De)(?= [A-Z])/g, w => w.toLowerCase()).replace(/\b(?:San |S\. ?)(Ambrogio|Agostino)/g, "Sant'$1").replace(/\bCa Granda/, "Ca' Granda").replace(/\b([A-Z])\.(?=[A-Z][a-z])/g, '$1. ');
};
// { n: la strada della fermata, x: la traversa }
export const stopName = s => {
  const [a, b = ''] = expand(s).split(/\s+(?:prima di|dopo|prima|di fronte a|fronte|altezza|angolo)\s+|(?<! di)\s+(?=(?:via|viale|piazza|piazzale|porta|corso|largo|foro|bastioni|ripa|alzaia)\s)/i);
  const clean = v => titleCase(v.replace(/\(.*\)/g, '').replace(/^(?:di|\d+)\s+(?=[A-Z])/, m => (/^\d/.test(m) ? m : '')).replace(/,\s*\d.*$/, '').replace(/[,\s]+$/, '').trim()).replace(/^via /, 'Via ');
  const n = clean(a), x = clean(b);
  return { n: n || x, x: n && x !== n && !/^\d+$/.test(x) ? x : '' };
};

export const prepTransit = tj => {
  const [L0, A0] = tj.o;
  const at = (X, Y) => project(L0 + X / 1e5, A0 + Y / 1e5);
  const lines = tj.lines.map((o, i) => ({
    i, k: o.k, num: o.l, name: o.n, id: o.k === 'M' ? `M${o.l}` : o.l, seq: o.q || [],
    paths: o.f.map(d => {
      const f = new Float32Array(d.length);
      let X = 0, Y = 0, x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (let j = 0; j < d.length; j += 2) {
        X += d[j]; Y += d[j + 1];
        const [x, y] = at(X, Y);
        f[j] = x; f[j + 1] = y;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      }
      return { f, b: [x0, y0, x1, y1] };
    })
  }));
  const stops = tj.stops.map(([k, n, x, X, Y, ls], i) => ({ i, k, n, x, p: at(X, Y), lines: ls }));
  return { date: tj.date, lines, stops };
};

const segDist = (x, y, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy;
  const t = L ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L)) : 0;
  return Math.hypot(x - ax - dx * t, y - ay - dy * t);
};

// Fino alla fermata: linea d'aria × 1,3 a 4,8 km/h, come il resto dell'app ma al minuto.
export const footMin = km => Math.max(1, Math.ceil(km * 1.3 / 4.8 * 60));

// La fermata toccata (entro `reach` km), poi la linea più vicina. La metro vince sul tram a pari distanza.
export const stopAt = (tr, [x, y], reach) => {
  let best = null, bd = reach;
  for (const s of tr.stops) { const d = Math.hypot(s.p[0] - x, s.p[1] - y); if (d < bd) { bd = d; best = s; } }
  return best;
};
export const lineAt = (tr, [x, y], reach) => {
  let best = null, bd = reach;
  for (const l of tr.lines) for (const { f, b } of l.paths) {
    if (x < b[0] - reach || x > b[2] + reach || y < b[1] - reach || y > b[3] + reach) continue;
    for (let i = 0; i + 3 < f.length; i += 2) { const d = segDist(x, y, f[i], f[i + 1], f[i + 2], f[i + 3]); if (d < bd) { bd = d; best = l; } }
  }
  return best;
};

// Le fermate più vicine a un punto, con i minuti a piedi. Una fermata che non aggiunge nessuna linea nuova si salta.
export const nearStops = (tr, [x, y], n = 6) => {
  const seen = new Set(), out = [];
  for (const o of tr.stops.map(s => ({ s, km: Math.hypot(s.p[0] - x, s.p[1] - y) })).sort((a, b) => a.km - b.km)) {
    if (o.s.lines.every(l => seen.has(l))) continue;
    o.s.lines.forEach(l => seen.add(l));
    out.push({ ...o, min: footMin(o.km) });
    if (out.length >= n) break;
  }
  // Con gli autobus le fermate vicine sono tante: la metro più vicina c'è sempre, in fondo.
  if (out.length >= n && !out.some(o => o.s.k === 'M')) {
    const m = tr.stops.filter(s => s.k === 'M').map(s => ({ s, km: Math.hypot(s.p[0] - x, s.p[1] - y) })).sort((a, b) => a.km - b.km)[0];
    if (m) out.splice(-1, 1, { ...m, min: footMin(m.km) });
  }
  return out;
};
// Le fermate di una linea, in ordine da un capolinea all'altro (sequenza ufficiale, una direzione).
export const stopsOf = (tr, i) => tr.lines[i].seq.map(n => tr.stops[n]);

// Dove scrivere i numeri delle linee: punti fissi sulla mappa per un certo ingrandimento (km per pixel), così non ballano trascinando.
// Ogni linea ne ha uno ogni `every` px; dove due si coprirebbero ne resta uno, a turno.
export const lineTags = (lines, kmPx, { every = 190, gap = 30 } = {}) => {
  const step = 12 * kmPx, taken = new Map(), G = gap * kmPx, out = [];
  const near = (x, y) => { const a = Math.floor(x / G), b = Math.floor(y / G); for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) for (const p of taken.get(`${i},${j}`) || []) if (Math.abs(p[0] - x) < G && Math.abs(p[1] - y) < G * 0.8) return true; return false; };
  const spots = lines.map((l, n) => l.paths.flatMap(({ f }) => {
    const pts = [];
    let left = step * (1 + (n * 5) % 11);
    for (let i = 0; i + 3 < f.length; i += 2) {
      const dx = f[i + 2] - f[i], dy = f[i + 3] - f[i + 1], L = Math.hypot(dx, dy);
      let d = left;
      for (; d < L; d += step) pts.push([f[i] + dx * d / L, f[i + 1] + dy * d / L]);
      left = d - L;
    }
    return pts;
  }));
  const mine = lines.map(() => []);
  const next = lines.map(() => 0);
  let left = lines.length;
  while (left) {
    left = 0;
    for (let n = 0; n < lines.length; n++) {
      while (next[n] < spots[n].length) {
        const [x, y] = spots[n][next[n]++];
        if (mine[n].some(p => Math.hypot(p[0] - x, p[1] - y) < every * kmPx) || near(x, y)) continue;
        mine[n].push([x, y]);
        const key = `${Math.floor(x / G)},${Math.floor(y / G)}`;
        (taken.get(key) || taken.set(key, []).get(key)).push([x, y]);
        out.push({ i: lines[n].i, p: [x, y] });
        break;
      }
      if (next[n] < spots[n].length) left++;
    }
  }
  return out;
};

// ---------- Esplora: legenda e gruppi ----------
// Scelta dei posti: 'all' oppure un elenco di tipi. Tutti accende o spegne ogni cosa; un tipo da solo isola, il secondo si aggiunge.
export const pickKind = (sel, k) => {
  if (k === 'all') return sel === 'all' ? [] : 'all';
  if (sel === 'all') return [k];
  if (!sel.includes(k)) return [...sel, k];
  return sel.length > 1 ? sel.filter(x => x !== k) : 'all';
};
// Con Tutti i posti compaiono da vicino; un tipo scelto si vede sempre.
export const PLACES_FROM = 3.4; // km di mappa nello schermo
export const kindShown = (sel, k, width) => (sel === 'all' ? width <= PLACES_FROM : sel.includes(k));

// Puntini che si coprirebbero diventano uno solo col numero. Casa resta casa e assorbe i vicini.
export const clusterPins = (pins, reach) => {
  const out = [];
  for (const p of [...pins].sort((a, b) => !!b.home - !!a.home)) {
    const g = out.find(o => Math.hypot(o.xy[0] - p.xy[0], o.xy[1] - p.xy[1]) < reach);
    if (g) g.list.push(p);
    else out.push({ xy: p.xy, home: !!p.home, list: [p] });
  }
  return out;
};

// Mezzi da considerare (Pol, 25/12): tutti, solo metro ('M'), tram ('T') o autobus ('B'). Le linee spente restano al loro
// posto ma senza percorso, così i numeri con cui si chiamano non cambiano.
const onlyCache = new WeakMap();
export const onlyTransit = (tr, kind) => {
  if (!tr || kind === 'all') return tr;
  const memo = onlyCache.get(tr) || onlyCache.set(tr, {}).get(tr);
  return memo[kind] ??= {
    ...tr,
    lines: tr.lines.map(l => (l.k === kind ? l : { ...l, paths: [] })),
    stops: tr.stops.map(s => ({ ...s, k: kind, lines: s.lines.filter(i => tr.lines[i].k === kind) })).filter(s => s.lines.length)
  };
};
