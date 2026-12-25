// Prepara map/transit.json (metro, tram e autobus per la Mappa, "Mezzi") dagli orari ufficiali del trasporto pubblico (GTFS) del
// Comune di Milano, ds929, CC BY 4.0. Si aggiorna spesso: i percorsi per foglio (ds532-ds539) restano indietro di mesi.
// Uso: scaricare gtfs.zip da dati.comune.milano.it (ds929), poi   node tools/transit.mjs <gtfs.zip>
import { writeFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { project } from '../core/map.js';
import { stopName, titleCase } from '../core/transit.js';

const zip = process.argv[2];
if (!zip) { console.error('uso: node tools/transit.mjs <gtfs.zip>'); process.exit(1); }
// Legge una tabella riga per riga: gli orari sono più di 300 MB.
const cells = l => { const o = []; let q = false, c = ''; for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o; };
const table = async (name, fn, quick = null) => {
  const p = spawn('unzip', ['-p', zip, `${name}.txt`], { stdio: ['ignore', 'pipe', 'inherit'] });
  let cols = null;
  for await (const l of createInterface({ input: p.stdout })) {
    if (!cols) { cols = cells(l.replace(/^\uFEFF/, '')); continue; }
    if (!l || (quick && !quick(l))) continue;
    const v = cells(l);
    fn(Object.fromEntries(cols.map((c, i) => [c, v[i]])));
  }
};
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
const byNum = (a, b) => Number(a) - Number(b);

let date = '';
await table('feed_info', o => { date = o.feed_start_date.replace(/(\d{4})(\d\d)(\d\d)/, '$1-$2-$3'); });
// Autobus: le linee di giorno col numero. Fuori le notturne (N, NM), i bus di quartiere a chiamata (BdQ), le corse scolastiche e le navette dentro i cimiteri.
const KIND = { 0: 'T', 1: 'M', 3: 'B' }, RANK = { M: 0, T: 1, B: 2 };
const dayBus = o => /^\d+$/.test(o.route_short_name) && !/scolastica|\bcampo \d/i.test(o.route_long_name);
const routes = {};
await table('routes', o => { if (o.route_type in KIND && (o.route_type !== '3' || dayBus(o))) routes[o.route_id] = { k: KIND[o.route_type], l: o.route_short_name, name: o.route_long_name, runs: 0, shapes: {} }; });
await table('trips', o => {
  const r = routes[o.route_id];
  if (!r) return;
  r.runs++;
  (r.shapes[o.shape_id] ??= { id: o.shape_id, n: 0, trip: o.trip_id, to: o.trip_headsign }).n++;
});
// Percorsi veri di una linea: quelli con almeno il 5% delle corse (fuori rientri in deposito e deviazioni di un giorno).
for (const r of Object.values(routes)) r.shapes = Object.values(r.shapes).filter(s => s.n >= r.runs * 0.05);
const shapeOf = {}, tripOf = {};
for (const r of Object.values(routes)) for (const s of r.shapes) { s.pts = []; s.seq = []; shapeOf[s.id] = s; tripOf[s.trip] = s; }
await table('shapes', o => { shapeOf[o.shape_id]?.pts.push([Number(o.shape_pt_sequence), Number(o.shape_pt_lon), Number(o.shape_pt_lat)]); });
await table('stop_times', o => { tripOf[o.trip_id].seq.push([Number(o.stop_sequence), o.stop_id]); }, l => l.slice(1, l.indexOf('"', 1)) in tripOf);
const info = {};
await table('stops', o => { info[o.stop_id] = { name: o.stop_name.replace(/Ã\s?/gi, 'à ').replace(/\s+/g, ' '), lo: Number(o.stop_lon), la: Number(o.stop_lat) }; });

// Nel file del 1/12/2026 i tracciati di superficie hanno coordinate convertite due volte (latitudine 0,0004): in un'area così
// piccola l'errore è una trasformazione lineare, che si ricava dai capolinea (primo e ultimo punto = prima e ultima fermata).
for (const s of Object.values(shapeOf)) { s.pts.sort((a, b) => a[0] - b[0]); s.seq.sort((a, b) => a[0] - b[0]); }
const broken = Object.values(shapeOf).filter(s => s.pts[0][2] < 1);
if (broken.length) {
  const all = broken.flatMap(s => s.pts), mx = all.reduce((a, q) => a + q[1], 0) / all.length, my = all.reduce((a, q) => a + q[2], 0) / all.length;
  const loc = q => [1, (q[1] - mx) * 1e5, (q[2] - my) * 1e5];
  const ends = broken.flatMap(s => [[loc(s.pts[0]), info[s.seq[0][1]]], [loc(s.pts.at(-1)), info[s.seq.at(-1)[1]]]]);
  const solve = pick => { // minimi quadrati, tre incognite
    const M = [0, 1, 2].map(i => [0, 1, 2].map(j => ends.reduce((a, [v]) => a + v[i] * v[j], 0)).concat(ends.reduce((a, [v, o]) => a + v[i] * pick(o), 0)));
    for (let i = 0; i < 3; i++) { const p = [i, i + 1, i + 2].filter(r => r < 3).reduce((a, r) => (Math.abs(M[r][i]) > Math.abs(M[a][i]) ? r : a)); [M[i], M[p]] = [M[p], M[i]]; for (let r = 0; r < 3; r++) if (r !== i) { const q = M[r][i] / M[i][i]; M[r] = M[r].map((x, c) => x - q * M[i][c]); } }
    return [0, 1, 2].map(i => M[i][3] / M[i][i]);
  };
  const fx = solve(o => o.lo), fy = solve(o => o.la), dot = (f, v) => f[0] * v[0] + f[1] * v[1] + f[2] * v[2];
  for (const s of broken) s.pts = s.pts.map(q => { const v = loc(q); return [q[0], dot(fx, v), dot(fy, v)]; });
}
// Ogni fermata deve stare sul suo tracciato: altrimenti i dati sono rotti e non si scrive niente.
let worst = 0;
for (const s of Object.values(shapeOf)) {
  const p = s.pts.map(q => project(q[1], q[2]));
  for (const [, id] of s.seq) {
    const [x, y] = project(info[id].lo, info[id].la);
    let d = Infinity;
    for (let i = 1; i < p.length; i++) { const dx = p[i][0] - p[i - 1][0], dy = p[i][1] - p[i - 1][1], L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, ((x - p[i - 1][0]) * dx + (y - p[i - 1][1]) * dy) / L)) : 0; d = Math.min(d, Math.hypot(x - p[i - 1][0] - dx * t, y - p[i - 1][1] - dy * t)); }
    if (d > worst) worst = d;
  }
}
console.log(`tracciati raddrizzati: ${broken.length} · fermata più lontana dal suo tracciato: ${Math.round(worst * 1000)} m`);
if (worst > 0.2) { console.error('fermate fuori dai tracciati: non scrivo'); process.exit(1); }

// Nomi degli autobus: le abbreviazioni del Comune per esteso; tra parentesi solo note, salvo quando i due capi sono lo stesso comune.
const LONG = [[/\bQ\.?\s?RE\b/g, 'QUARTIERE'], [/\bQ\.?\s?TO\b/g, 'QUARTO'], [/\bC\.\s?NA\b/g, 'CASCINA'], [/\bC GRANDA/g, "CA' GRANDA"], [/\bVARE'/g, 'VARÈ'], [/\bC\.\s?BOSCONE/g, 'CESANO BOSCONE'], [/\bPESCHIERA B\b\.?/g, 'PESCHIERA BORROMEO'], [/\bSESTO S\.\s?G\./g, 'SESTO SAN GIOVANNI'], [/\bS\.\s?DONATO/g, 'SAN DONATO'], [/\bS\.\s?GIULIANO M\b(\.\s?SE)?\.?/g, 'SAN GIULIANO MILANESE'], [/\bF\.\s?N\./g, 'FN'], [/\bPIEVE E\.?(?= |$)/g, 'PIEVE EMANUELE'], [/\bSETTIMO M\./g, 'SETTIMO MILANESE'], [/\bCUSANO M\./g, 'CUSANO MILANINO'], [/\bTREZZANO S\.\s?N\./g, 'TREZZANO']];
const lineName = raw => {
  const up = LONG.reduce((a, [re, v]) => a.replace(re, v), raw.replace(/Ã\s?/g, 'à').replace(/^\d+\/\s*/, '').toUpperCase());
  const ends = up.replace(/\(([^)]*)(\)|$)/g, (_, x) => `(${x.replace(/\s*-\s*/g, ' ')})`).split(/\s*[-–]\s*/).map(x => x.trim()).filter(Boolean);
  const bare = ends.map(x => x.replace(/\(.*?\)/g, '').replace(/\s+/g, ' ').replace(/ E ?$/, '').trim());
  return titleCase((new Set(bare).size < bare.length ? ends.map((x, i) => x.match(/\((.+?)\)/)?.[1].trim() || bare[i]) : bare).join(' – '));
};
// Una linea ha tanti percorsi quasi uguali: si tengono il più lungo e quelli che aggiungono strada (almeno 250 m a più di 25 m).
const lineOf = r => {
  const all = r.shapes.map(s => { const c = s.pts.sort((a, b) => a[0] - b[0]).map(q => [q[1], q[2]]); return { s, c, p: c.map(q => project(...q)) }; }).map(o => ({ ...o, km: km(o.p) })).sort((a, b) => b.km - a.km);
  const kept = [], grid = new Set(), G = 0.025;
  const walk = (p, fn) => { for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.ceil(L / 0.01)); for (let j = 0; j < n; j++) fn(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * j / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * j / n, L / n); } };
  for (const o of all) {
    let fresh = 0;
    walk(o.p, (x, y, d) => { if (!grid.has(`${Math.round(x / G)},${Math.round(y / G)}`)) fresh += d; });
    if (kept.length && fresh < 0.25) continue;
    kept.push(o);
    walk(o.p, (x, y) => { for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) grid.add(`${Math.round(x / G) + a},${Math.round(y / G) + b}`); });
  }
  const ends = o => o.s.seq.sort((a, b) => a[0] - b[0]).map(q => q[1]);
  const seq = ends(all[0]), name = r.k === 'M' ? `${info[seq[0]].name} – ${info[seq.at(-1)].name}` : r.name;
  return { k: r.k, l: r.l, n: lineName(name), f: kept.map(o => enc(simplify(o.c))), seq, all: new Set(r.shapes.flatMap(s => s.seq.map(q => q[1]))) };
};
const lines = Object.values(routes).filter(r => r.shapes.length).sort((a, b) => RANK[a.k] - RANK[b.k] || byNum(a.l, b.l)).map(lineOf);

// Fermate: stesso nome per la metro; in superficie le due banchine a meno di 70 m con una linea in comune sono una fermata sola,
// anche tra tram e autobus (la fermata è del tram se ci passa un tram).
const at = {};
lines.forEach((l, i) => { for (const id of l.all) (at[`${l.k === 'M' ? 'M' : 'S'}|${id}`] ??= new Set()).add(i); });
const stops = [], metro = {}, nodeOf = {};
for (const [key, ls] of Object.entries(at)) {
  const [kind, id] = key.split('|'), { name, lo, la } = info[id], [x, y] = project(lo, la);
  let o;
  if (kind === 'M') { const n = titleCase(name.replace(/(\s+M\d)+$/i, '')); o = metro[n]; if (!o) metro[n] = { t: 'M', n, x: '', p: [x, y], lo, la, k: 1, ls: new Set(ls) }; nodeOf[key] = o || metro[n]; }
  else {
    o = stops.find(s => Math.hypot(s.p[0] - x, s.p[1] - y) < 0.07 && [...ls].some(l => s.ls.has(l)));
    if (!o) stops.push({ ...stopName(name.toUpperCase()), p: [x, y], lo, la, k: 1, ls: new Set(ls) });
    nodeOf[key] = o || stops.at(-1);
  }
  if (o) { ls.forEach(l => o.ls.add(l)); o.k++; o.lo += (lo - o.lo) / o.k; o.la += (la - o.la) / o.k; o.p = project(o.lo, o.la); }
}
// Le fermate di ogni linea in ordine, da un capolinea all'altro: la sequenza del percorso più lungo.
for (const s of stops) s.t = [...s.ls].some(l => lines[l].k === 'T') ? 'T' : 'B';
const nodes = [...Object.values(metro), ...stops];
for (const l of lines) { l.q = l.seq.map(id => nodes.indexOf(nodeOf[`${l.k === 'M' ? 'M' : 'S'}|${id}`])).filter((n, i, a) => n !== a[i - 1]); delete l.seq; delete l.all; }
const pos = (lo, la) => [Math.round((lo - O[0]) * 1e5), Math.round((la - O[1]) * 1e5)];
const out = { src: 'Comune di Milano, ds929 (GTFS), CC BY 4.0', date, o: O, lines, stops: nodes.map(s => [s.t, s.n, s.x, ...pos(s.lo, s.la), [...s.ls].sort(byNum)]) };
writeFileSync(new URL('../map/transit.json', import.meta.url), JSON.stringify(out));
console.log(`${date} · ${lines.length} linee, ${out.stops.length} fermate, ${(JSON.stringify(out).length / 1024).toFixed(0)} KB`);
for (const l of lines) console.log(l.k + l.l, l.n, '·', l.f.length, 'percorsi ·', l.q.length, 'fermate');
