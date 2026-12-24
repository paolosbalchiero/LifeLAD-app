// Prepara map/transit.json (metro e tram per la Mappa, "Mezzi") dai dati aperti del Comune di Milano, CC BY 4.0:
//   ds538 percorsi di superficie, ds532 e ds533 sequenza delle fermate, ds534 fermate di superficie, ds539 percorsi metro, ds535 fermate metro.
// Uso: scaricare i GeoJSON da dati.comune.milano.it come ds538.json, ds532.json… in una cartella, poi
//   node tools/transit.mjs <cartella> <data dei dati YYYY-MM-DD>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { project } from '../core/map.js';
import { stopName, titleCase } from '../core/transit.js';

const [dir, date] = process.argv.slice(2);
if (!dir || !/^\d{4}-\d\d-\d\d$/.test(date || '')) { console.error('uso: node tools/transit.mjs <cartella> <YYYY-MM-DD>'); process.exit(1); }
const feats = n => JSON.parse(readFileSync(join(dir, `${n}.json`), 'utf8')).features;
const O = [9.115, 45.42];
const enc = c => { let X = 0, Y = 0; return c.flatMap(([lo, la]) => { const x = Math.round((lo - O[0]) * 1e5), y = Math.round((la - O[1]) * 1e5), d = [x - X, y - Y]; X = x; Y = y; return d; }); };
const km = pts => pts.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);

// Douglas-Peucker a 3 m: la forma resta, i punti calano.
const simplify = (c, tol = 0.003) => {
  const p = c.map(([lo, la]) => project(lo, la)), keep = new Set([0, c.length - 1]), todo = [[0, c.length - 1]];
  while (todo.length) {
    const [a, b] = todo.pop(), dx = p[b][0] - p[a][0], dy = p[b][1] - p[a][1], L = dx * dx + dy * dy;
    let best = -1, bd = tol;
    for (let i = a + 1; i < b; i++) {
      const t = L ? Math.max(0, Math.min(1, ((p[i][0] - p[a][0]) * dx + (p[i][1] - p[a][1]) * dy) / L)) : 0;
      const d = Math.hypot(p[i][0] - p[a][0] - dx * t, p[i][1] - p[a][1] - dy * t);
      if (d > bd) { bd = d; best = i; }
    }
    if (best > 0) { keep.add(best); todo.push([a, best], [best, b]); }
  }
  return c.filter((_, i) => keep.has(i));
};
const parts = f => (f.geometry?.type === 'MultiLineString' ? f.geometry.coordinates : f.geometry ? [f.geometry.coordinates] : []);

// Una linea ha tanti percorsi quasi uguali: si tengono il più lungo e quelli che aggiungono strada (almeno 250 m a più di 25 m).
const lineOf = (num, kind, fs) => {
  const all = fs.flatMap(f => parts(f).map(c => ({ name: f.properties.nome, id: f.properties.percorso, c, p: c.map(q => project(...q)) }))).map(o => ({ ...o, km: km(o.p) })).sort((a, b) => b.km - a.km);
  const kept = [], grid = new Set(), G = 0.025;
  const walk = (p, fn) => { for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.ceil(L / 0.01)); for (let j = 0; j < n; j++) fn(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * j / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * j / n, L / n); } };
  for (const o of all) {
    let fresh = 0;
    walk(o.p, (x, y, d) => { if (!grid.has(`${Math.round(x / G)},${Math.round(y / G)}`)) fresh += d; });
    if (kept.length && fresh < 0.25) continue;
    kept.push(o);
    walk(o.p, (x, y) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) grid.add(`${Math.round(x / G) + a},${Math.round(y / G) + b}`); });
  }
  return { k: kind, l: num, id: all[0].id, n: titleCase(all[0].name.replace(/\(.*?\)/g, '').replace(/\s*-\s*/g, ' – ').trim()), f: kept.map(o => enc(simplify(o.c))) };
};
const byNum = (a, b) => Number(a) - Number(b);
const group = (fs, kind) => { const g = {}; for (const f of fs) (g[f.properties.linea] ??= []).push(f); return Object.keys(g).sort(byNum).map(l => lineOf(l, kind, g[l])); };

const tramF = feats('ds538').filter(f => f.properties.mezzo === 'TRAM');
const lines = [...group(feats('ds539').filter(f => f.geometry), 'M'), ...group(tramF, 'T')];
const idx = (k, l) => lines.findIndex(x => x.k === k && x.l === l);

// Fermate del tram: chi ci passa viene dalla sequenza dei percorsi; le due banchine a meno di 70 m con una linea in comune sono una fermata sola.
const lineOfPath = Object.fromEntries(tramF.map(f => [f.properties.percorso, f.properties.linea]));
const at = {};
for (const f of feats('ds532')) { const l = lineOfPath[f.properties.percorso]; if (l) (at[f.properties.id_ferm] ??= new Set()).add(l); }
const stops = [], nodeOf = {};
for (const f of feats('ds534')) {
  const ls = at[f.properties.id_amat];
  if (!ls || /deposito/i.test(f.properties.ubicazione)) continue;
  const [lo, la] = f.geometry.coordinates, [x, y] = project(lo, la);
  const o = stops.find(s => Math.hypot(s.x - x, s.y - y) < 0.07 && [...ls].some(l => s.ls.has(l)));
  if (o) { ls.forEach(l => o.ls.add(l)); o.k++; o.x += (x - o.x) / o.k; o.y += (y - o.y) / o.k; o.lo += (lo - o.lo) / o.k; o.la += (la - o.la) / o.k; }
  else stops.push({ x, y, lo, la, k: 1, ls: new Set(ls), name: stopName(f.properties.ubicazione) });
  nodeOf[f.properties.id_amat] = o || stops.at(-1);
}
const metro = {};
for (const f of feats('ds535')) {
  const n = titleCase(f.properties.nome.replace(/\s+M\d(\s+M\d)*$/i, '')), [lo, la] = f.geometry.coordinates;
  const o = (metro[n] ??= { n, k: 0, lo: 0, la: 0, ls: new Set() });
  nodeOf[f.properties.id_amat] = o;
  o.k++; o.lo += (lo - o.lo) / o.k; o.la += (la - o.la) / o.k;
  for (const l of String(f.properties.linee).match(/\d+/g) || []) if (idx('M', l) >= 0) o.ls.add(l);
}
const pos = (lo, la) => [Math.round((lo - O[0]) * 1e5), Math.round((la - O[1]) * 1e5)];
// Le fermate di ogni linea in ordine, da un capolinea all'altro: la sequenza del percorso più lungo.
const nodes = [...Object.values(metro).filter(s => s.ls.size), ...stops];
const seq = [...feats('ds532'), ...feats('ds533')].map(f => f.properties);
for (const l of lines) {
  l.q = seq.filter(o => o.percorso === l.id).sort((a, b) => Number(a.num) - Number(b.num)).map(o => nodes.indexOf(nodeOf[o.id_ferm])).filter((n, i, a) => n >= 0 && n !== a[i - 1]);
  delete l.id;
}
const out = {
  src: `Comune di Milano, ds532-ds535, ds538, ds539, CC BY 4.0`, date, o: O, lines,
  stops: [
    ...Object.values(metro).filter(s => s.ls.size).map(s => ['M', s.n, '', ...pos(s.lo, s.la), [...s.ls].sort(byNum).map(l => idx('M', l))]),
    ...stops.map(s => ['T', s.name.n, s.name.x, ...pos(s.lo, s.la), [...s.ls].sort(byNum).map(l => idx('T', l))])
  ]
};
writeFileSync(new URL('../map/transit.json', import.meta.url), JSON.stringify(out));
console.log(`${lines.length} linee, ${out.stops.length} fermate, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
for (const l of lines) console.log(l.k + l.l, l.n, '·', l.f.length, 'percorsi ·', l.q.length, 'fermate');
