// Prepara map/streets.json (strade, verde, acqua e ferrovie di Milano e dintorni) da OpenStreetMap (ODbL).
// L'area è generica: tutta la zona servita dai mezzi urbani. Mai restringerla o spostarla attorno a un posto di qualcuno.
// Uso: scaricare i riquadri con la query scritta sotto (Overpass, una griglia 4x4 di AREA, due richieste per volta al massimo),
// poi   node tools/streets.mjs <cartella coi .json>
//   [out:json][bbox:S,W,N,E];(
//    way["highway"~"^(motorway|trunk|primary|secondary|tertiary|unclassified|residential|living_street|pedestrian|motorway_link|trunk_link|primary_link|secondary_link|tertiary_link)$"];
//    way["leisure"~"^(park|garden|golf_course|nature_reserve)$"];way["landuse"~"^(grass|forest|recreation_ground|village_green|cemetery)$"];
//    way["natural"~"^(wood|water)$"];way["waterway"~"^(river|canal|stream)$"];way["railway"~"^(rail|light_rail)$"]["service"!~"."];);out tags geom qt;
// e una volta sola per tutta l'area:   (rel["type"="multipolygon"]["natural"~"^(water|wood)$"];rel["type"="multipolygon"]["leisure"="park"];);out geom qt;
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { project, MAP_AREA } from '../core/map.js';

const dir = process.argv[2];
if (!dir) { console.error('uso: node tools/streets.mjs <cartella coi .json di Overpass>'); process.exit(1); }
const O = [9.115, 45.42], PAD = 0.006;
const { s: S, w: W, n: N, e: E } = MAP_AREA;
const inArea = ([lo, la]) => lo > W - PAD && lo < E + PAD && la > S - PAD && la < N + PAD;

const simplify = (c, tol) => {
  const p = c.map(q => project(...q)), keep = new Set([0, c.length - 1]), todo = [[0, c.length - 1]];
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
const enc = c => { let X = 0, Y = 0; return c.flatMap(([lo, la]) => { const x = Math.round((lo - O[0]) * 1e5), y = Math.round((la - O[1]) * 1e5), d = [x - X, y - Y]; X = x; Y = y; return d; }); };
const area = c => { const p = c.map(q => project(...q)); let a = 0; for (let i = 0, j = p.length - 1; i < p.length; j = i++) a += p[j][0] * p[i][1] - p[i][0] * p[j][1]; return Math.abs(a / 2); }; // km²
const same = (a, b) => a[0] === b[0] && a[1] === b[1];

const els = new Map();
for (const f of readdirSync(dir).filter(n => n.endsWith('.json'))) for (const e of JSON.parse(readFileSync(join(dir, f), 'utf8')).elements) if (e.type !== 'relation' || e.members) els.set(`${e.type}${e.id}`, e);

const L = { a: [], b: [], c: [], p: [], w: [], g: [], r: [] };
// Fuori dall'area una linea lunga (un fiume, un'autostrada) si taglia.
const line = (k, c, tol = 0.0025) => {
  let run = [];
  const flush = () => { if (run.length > 1) L[k].push(['', enc(simplify(run, tol))]); run = []; };
  c.forEach((q, i) => { if (inArea(q) || (c[i - 1] && inArea(c[i - 1])) || (c[i + 1] && inArea(c[i + 1]))) run.push(q); else flush(); });
  flush();
};
const MIN = { g: 0.0025, w: 0.0008 }; // km²: le aiuole non si vedono
const ring = (k, c) => {
  if (c.length < 4 || !c.some(inArea) || area(c) < MIN[k]) return;
  const s = simplify(c, 0.004);
  if (s.length > 3) L[k].push([k === 'w' ? '~' : '', enc(s)]);
};
// I bordi di un'area grande sono fatti di più pezzi da attaccare.
const rings = parts => {
  const out = [], left = parts.filter(p => p.length > 1).map(p => [...p]);
  while (left.length) {
    const c = left.pop();
    for (let i = 0; i < left.length && !same(c[0], c.at(-1)); i++) {
      const q = left[i], add = same(q[0], c.at(-1)) ? q : same(q.at(-1), c.at(-1)) ? [...q].reverse() : null;
      if (add) { c.push(...add.slice(1)); left.splice(i, 1); i = -1; }
    }
    if (same(c[0], c.at(-1))) out.push(c);
  }
  return out;
};
const MAIN = /^(motorway|trunk|primary)/, MID = /^(secondary|tertiary)/;
const coords = g => g.filter(Boolean).map(q => [q.lon, q.lat]);
const layerOf = t => (t.highway ? (MAIN.test(t.highway) ? 'a' : MID.test(t.highway) ? 'b' : t.highway === 'pedestrian' ? 'p' : 'c') : t.railway ? 'r' : t.waterway || t.natural === 'water' ? 'w' : 'g');
for (const e of els.values()) {
  const t = e.tags || {}, k = layerOf(t);
  if (e.type === 'relation') { if (!e.members) continue; for (const c of rings(e.members.filter(m => m.type === 'way' && m.role !== 'inner' && m.geometry).map(m => coords(m.geometry)))) ring(k, c); continue; }
  const c = coords(e.geometry || []);
  if (c.length < 2) continue;
  if (k === 'g' || (k === 'w' && !t.waterway)) ring(k, c);
  else if (k !== 'w' || (!t.tunnel && (t.waterway !== 'stream' || t.name))) line(k, c); // i corsi d'acqua coperti non si vedono
}
const out = JSON.stringify({ o: O, src: '© OpenStreetMap contributors, ODbL', L });
writeFileSync(new URL('../map/streets.json', import.meta.url), out);
console.log(`${els.size} elementi · ${(out.length / 1048576).toFixed(2)} MB · ${Object.entries(L).map(([k, v]) => `${k} ${v.length}`).join(', ')}`);
