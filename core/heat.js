// Strade percorse (Mappa): aggancia i percorsi GPS alle strade della città e conta i passaggi. Calcolo puro, in km.
// Ogni strada è tagliata in pezzi da 30 m; un percorso sceglie la fila di strade più sensata (Viterbi):
// vicina al GPS, nella stessa direzione, senza saltare da una parallela all'altra.
const PIECE = 0.03, STEP = 0.02, REACH = 0.04, CELL = 0.08;
const OFF_COST = 9, MAX_CAND = 8, NEAR_JOIN = 0.05;
const LAYERS = ['a', 'b', 'c', 'p'];

export const streetNet = streets => {
  const pcs = [], grid = new Map();
  let way = 0;
  for (const k of LAYERS) for (const o of streets[k] || []) {
    let n = 0;
    for (let i = 0; i + 3 < o.f.length; i += 2) {
      const x0 = o.f[i], y0 = o.f[i + 1], dx = o.f[i + 2] - x0, dy = o.f[i + 3] - y0, L = Math.hypot(dx, dy);
      if (!L) continue;
      const m = Math.max(1, Math.ceil(L / PIECE));
      for (let j = 0; j < m; j++) {
        const p = { way, n: n++, x: x0 + dx * j / m, y: y0 + dy * j / m, X: x0 + dx * (j + 1) / m, Y: y0 + dy * (j + 1) / m, ux: dx / L, uy: dy / L, L: L / m };
        const id = pcs.push(p) - 1;
        const key = `${Math.floor((p.x + p.X) / 2 / CELL)},${Math.floor((p.y + p.Y) / 2 / CELL)}`;
        (grid.get(key) || grid.set(key, []).get(key)).push(id);
      }
    }
    way++;
  }
  return { pcs, grid };
};

const resample = f => {
  const out = [];
  let left = 0;
  for (let i = 0; i + 3 < f.length; i += 2) {
    const dx = f[i + 2] - f[i], dy = f[i + 3] - f[i + 1], L = Math.hypot(dx, dy);
    if (!L) continue;
    let d = left;
    for (; d < L; d += STEP) out.push([f[i] + dx * d / L, f[i + 1] + dy * d / L, dx / L, dy / L]);
    left = d - L;
  }
  return out;
};

const candidates = ({ pcs, grid }, [x, y, ux, uy]) => {
  const best = new Map(), gx = Math.floor(x / CELL), gy = Math.floor(y / CELL);
  for (let a = gx - 1; a <= gx + 1; a++) for (let b = gy - 1; b <= gy + 1; b++) for (const id of grid.get(`${a},${b}`) || []) {
    const p = pcs[id], t = Math.max(0, Math.min(p.L, (x - p.x) * p.ux + (y - p.y) * p.uy));
    const sx = p.x + p.ux * t, sy = p.y + p.uy * t, d = Math.hypot(x - sx, y - sy);
    if (d > REACH) continue;
    const c = (d / 0.014) ** 2 + 5 * (1 - Math.abs(ux * p.ux + uy * p.uy));
    const o = best.get(p.way);
    if (!o || c < o.c) best.set(p.way, { id, way: p.way, c, sx, sy });
  }
  return [...best.values()].sort((p, q) => p.c - q.c).slice(0, MAX_CAND);
};

const span = (a, b, add) => { const d = a <= b ? 1 : -1; for (let i = a; i !== b + d; i += d) add(i); };

// Cambio di strada: ognuna delle due si accende fino al punto in cui si avvicinano di più, così l'angolo non resta spezzato.
const join = (pcs, a, b, add) => {
  const around = id => { const out = []; for (let i = id - 4; i <= id + 4; i++) if (pcs[i]?.way === pcs[id].way) out.push(i); return out; };
  let best = null;
  for (const i of around(a)) for (const j of around(b)) {
    const p = pcs[i], q = pcs[j];
    for (const [px, py] of [[p.x, p.y], [p.X, p.Y]]) for (const [qx, qy] of [[q.x, q.y], [q.X, q.Y]]) {
      const d = Math.hypot(px - qx, py - qy), c = d + 0.004 * (Math.abs(i - a) + Math.abs(j - b));
      if (!best || c < best.c) best = { c, d, i, j, l: [px, py, qx, qy] };
    }
  }
  if (!best || best.d > NEAR_JOIN) return null;
  span(a, best.i, add); span(b, best.j, add);
  return best.d > 0.001 ? best.l : null;
};

// Un percorso → pezzi di strada accesi (una volta sola a percorso) e tratti senza strada (parchi, piazze).
export const matchTrack = (net, f) => {
  const pts = resample(f), ids = new Set(), off = [];
  if (pts.length < 2) return { ids: [], off };
  const rows = pts.map(p => [...candidates(net, p), { id: -1, way: -1, c: OFF_COST, sx: p[0], sy: p[1] }]);
  for (const s of rows[0]) s.t = s.c;
  for (let i = 1; i < rows.length; i++) for (const s of rows[i]) {
    s.t = Infinity;
    for (const q of rows[i - 1]) {
      const jump = Math.abs(Math.hypot(s.sx - q.sx, s.sy - q.sy) - STEP) / 0.012;
      const c = q.t + (s.way === q.way ? (s.way < 0 ? 0 : Math.min(jump, 4)) : 3 + Math.min(jump, 6));
      if (c < s.t) { s.t = c; s.from = q; }
    }
    s.t += s.c;
  }
  const path = [];
  for (let s = rows.at(-1).reduce((a, b) => (b.t < a.t ? b : a)); s; s = s.from) path.push(s);
  path.reverse();
  const add = id => ids.add(id);
  let run = null;
  path.forEach((s, i) => {
    const q = path[i - 1];
    if (s.id < 0) { run ??= q ? [q.sx, q.sy] : []; run.push(s.sx, s.sy); return; }
    if (run) { run.push(s.sx, s.sy); off.push(run); run = null; }
    if (!q || q.id < 0) add(s.id);
    else if (q.way === s.way && Math.abs(q.id - s.id) < 6) span(q.id, s.id, add);
    else {
      add(s.id);
      const l = join(net.pcs, q.id, s.id, add);
      if (l) off.push(l);
    }
  });
  if (run?.length > 2) off.push(run);
  return { ids: [...ids], off };
};

// Quante volte → livello di luce, da 1 a 5.
export const heatLevel = n => (n < 1 ? 0 : n < 2 ? 1 : n < 3 ? 2 : n < 5 ? 3 : n < 8 ? 4 : 5);

const boxed = (lv, f) => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < f.length; i += 2) { x0 = Math.min(x0, f[i]); x1 = Math.max(x1, f[i]); y0 = Math.min(y0, f[i + 1]); y1 = Math.max(y1, f[i + 1]); }
  return { lv, f: Float32Array.from(f), b: [x0, y0, x1, y1] };
};

// Linee accese pronte da disegnare, dalle meno alle più percorse.
export const heatLines = (net, matches) => {
  const { pcs } = net, cnt = new Uint16Array(pcs.length), lines = [];
  for (const m of matches) { for (const i of m.ids) cnt[i]++; for (const f of m.off) if (f.length > 3) lines.push(boxed(1, f)); }
  // Buchi e cali fino a due pezzi lungo la stessa strada: il GPS ha mancato un tratto, la strada è continua.
  const at = (i, w) => (pcs[i]?.way === w ? cnt[i] : 0);
  const lv = Array.from(cnt, (n, i) => {
    const w = pcs[i].way;
    return heatLevel(Math.max(n, Math.min(Math.max(at(i - 1, w), at(i - 2, w)), Math.max(at(i + 1, w), at(i + 2, w)))));
  });
  for (let i = 0; i < pcs.length; i++) {
    if (!lv[i]) continue;
    const f = [pcs[i].x, pcs[i].y, pcs[i].X, pcs[i].Y], l = lv[i];
    while (i + 1 < pcs.length && pcs[i + 1].way === pcs[i].way && lv[i + 1] === l) {
      i++;
      // Sul dritto basta spostare la fine: i pezzi da 30 m servono al conto, non al disegno.
      const p = pcs[i], q = pcs[i - 1];
      if (p.ux === q.ux && p.uy === q.uy) f.splice(-2);
      f.push(p.X, p.Y);
    }
    lines.push(boxed(l, f));
  }
  return lines.sort((a, b) => a.lv - b.lv);
};

// La mappa arriva ai paesi intorno: si tagliano a pezzi solo le strade nei riquadri da 500 m toccati dai percorsi (e quelli accanto).
const NEAR = 0.5;
const nearStreets = (streets, tracks) => {
  const seen = new Set();
  for (const { f } of tracks) for (const [x, y] of resample(f)) seen.add(`${Math.floor(x / NEAR)},${Math.floor(y / NEAR)}`);
  const on = new Set([...seen].flatMap(k => { const [a, b] = k.split(',').map(Number); return [-1, 0, 1].flatMap(i => [-1, 0, 1].map(j => `${a + i},${b + j}`)); }));
  const near = ({ f }) => { for (let i = 0; i + 1 < f.length; i += 2) { const [x, y, X = x, Y = y] = f.subarray(i, i + 4); for (let a = Math.floor(Math.min(x, X) / NEAR); a <= Math.floor(Math.max(x, X) / NEAR); a++) for (let b = Math.floor(Math.min(y, Y) / NEAR); b <= Math.floor(Math.max(y, Y) / NEAR); b++) if (on.has(`${a},${b}`)) return true; } return false; };
  return Object.fromEntries(LAYERS.map(k => [k, (streets[k] || []).filter(near)]));
};

// Le tre viste della Mappa: tutti, a piedi (camminate e corse), in bici.
export const streetHeat = (streets, walks, rides) => {
  const net = streetNet(nearStreets(streets, [...walks, ...rides])), w = walks.map(o => matchTrack(net, o.f)), b = rides.map(o => matchTrack(net, o.f));
  return { all: heatLines(net, [...w, ...b]), w: heatLines(net, w), b: heatLines(net, b) };
};
