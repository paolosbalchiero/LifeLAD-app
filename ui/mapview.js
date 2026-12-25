// Disegno della Mappa su canvas, due mappe in una (docs/design.md, "Mappa: Esplora e Mezzi"):
// - Esplora: strade percorse accese (core/heat.js), macchie delle Scoperte, posti da vicino, metro leggera;
// - Mezzi: metro, tram e autobus coi numeri, fermate, linea o fermata scelta accesa.
// La città (il fondo) si disegna su un canvas più grande dello schermo e trascinando si sposta quello:
// si ridisegna solo quando si esce dal bordo, quando cambia l'ingrandimento e a dito fermo. Trascina, pizzica, rotella.
import { clusterPins, kindShown, lineTags, stopAt, lineAt } from '../core/index.js';
import { PLACE_ICONS, HOME_ICON } from './placeicons.js';

const MCOL = { M1: '--m-m1', M2: '--m-m2', M3: '--m-m3', M4: '--m-m4', M5: '--m-m5' };
const VARS = ['bg', 'q', 'g', 'w', 'r', 'c', 'b', 'a', 'ac', 'p', 'l', 'trk', 'h1', 'h2', 'h3', 'h4', 'h5', 'm1', 'm2', 'm3', 'm4', 'm5', 'tr', 'trt', 'bus', 'bust'];
const MIN_W = 0.35, MAX_W = 26;
const MARGIN = 0.25;         // bordo del fondo, in frazioni di schermo per lato
const TRAM_STOPS_FROM = 4;   // km nello schermo: da più lontano le fermate del tram non si vedono
const BUS_FROM = 5, BUS_STOPS_FROM = 2.2; // autobus: insieme agli altri mezzi si vedono solo da vicino, da soli sempre
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const icons = new Map();
const pathOf = d => icons.get(d) || icons.set(d, new Path2D(d)).get(d);

const hexPath = (x, X, Y, R) => {
  x.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 180 * (-90 + 60 * k);
    const px = X + R * Math.cos(a), py = Y + R * Math.sin(a);
    k ? x.lineTo(px, py) : x.moveTo(px, py);
  }
  x.closePath();
};
const drawIcon = (x, parts, X, Y, size, col) => {
  x.save();
  x.translate(X - size / 2, Y - size / 2);
  x.scale(size / 24, size / 24);
  x.fillStyle = x.strokeStyle = col;
  x.lineCap = x.lineJoin = 'round';
  for (const p of parts) if (p.w) { x.lineWidth = p.w; x.stroke(pathOf(p.d)); } else x.fill(pathOf(p.d), 'evenodd');
  x.restore();
};
const trace = (x, f) => { x.moveTo(f[0], f[1]); for (let i = 2; i < f.length; i += 2) x.lineTo(f[i], f[i + 1]); };

export const createMapView = (wrap, { onPick, onTransit, insets }) => {
  const cv = wrap.querySelector('canvas');
  const back = document.createElement('canvas'), glow = document.createElement('canvas');
  let data = null, v = null, C = null, tween = 0, idle = 0, touched = false;
  let base = null, tagCache = { key: '', list: [] }, groups = [], shownTags = [];
  const pts = new Map();
  let drag = null, pinch = 0;

  // Il centro della vista sta a metà della parte di mappa che si vede, tra i comandi in alto e il foglio in basso.
  const size = () => [cv.clientWidth, cv.clientHeight];
  const midY = H => { const i = insets(); return (H + i.top - i.bottom) / 2; };
  const scale = () => cv.clientWidth / v.w;
  const toS = ([X, Y]) => { const [W, H] = size(), s = scale(); return [(X - v.cx) * s + W / 2, (Y - v.cy) * s + midY(H)]; };
  const toMap = (ex, ey) => { const b = cv.getBoundingClientRect(), s = scale(); return [v.cx + (ex - b.left - b.width / 2) / s, v.cy + (ey - b.top - midY(b.height)) / s]; };
  const colors = () => {
    const st = getComputedStyle(wrap), get = n => st.getPropertyValue(n).trim();
    C = Object.fromEntries(VARS.map(k => [k, get(`--m-${k}`)]));
    Object.assign(C, { ink: get('--ink'), bgp: get('--background'), yellow: get('--yellow') });
  };
  const lineCol = l => (l.k === 'M' ? C[l.id.toLowerCase()] : l.k === 'B' ? C.bus : C.tr);
  // Un solo mezzo acceso: gli altri hanno i percorsi vuoti (onlyTransit).
  const onlyBus = () => !data.transit?.lines.some(l => l.k !== 'B' && l.paths.length);
  const lineShown = l => l.k !== 'B' || v.w <= BUS_FROM || onlyBus() || picked().includes(l.i);
  const stopShown = o => o.k === 'M' || v.w <= (o.k === 'B' ? BUS_STOPS_FROM : TRAM_STOPS_FROM) || (data.line != null && o.lines.includes(data.line));
  const picked = () => (data.line != null ? [data.line] : data.stop ? data.stop.lines : []);

  // ---------- fondo ----------
  const baseKey = () => [data.mode, data.streets, data.heat, data.transit, data.focus, data.line, data.stop, C.bg, C.h1].map((o, i) => (typeof o === 'object' && o ? ids(o) : `${i}${o}`)).join('|');
  const known = new WeakMap(); let nid = 0;
  const ids = o => known.get(o) || known.set(o, ++nid).get(o);

  const renderBase = () => {
    const [W, H] = size(), dpr = Math.min(2, devicePixelRatio || 1), s = scale(), px = 1 / s, z = v.w;
    const BW = Math.round(W * (1 + 2 * MARGIN)), BH = Math.round(H * (1 + 2 * MARGIN));
    const cw = Math.round(BW * dpr), ch = Math.round(BH * dpr);
    if (back.width !== cw || back.height !== ch) { back.width = cw; back.height = ch; }
    const x = back.getContext('2d');
    // Centro del fondo: il centro dello schermo, non quello spostato dal foglio.
    const cx = v.cx, cy = v.cy + (H / 2 - midY(H)) / s;
    const vx0 = cx - BW / 2 * px, vx1 = cx + BW / 2 * px, vy0 = cy - BH / 2 * px, vy1 = cy + BH / 2 * px;
    const vis = b => b[2] >= vx0 && b[0] <= vx1 && b[3] >= vy0 && b[1] <= vy1;
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalAlpha = 1;
    x.fillStyle = C.bg;
    x.fillRect(0, 0, cw, ch);
    x.setTransform(dpr * s, 0, 0, dpr * s, dpr * (BW / 2 - cx * s), dpr * (BH / 2 - cy * s));
    x.lineJoin = x.lineCap = 'round';
    // Da lontano: niente punte tonde (costano) e niente pezzi più piccoli di un paio di pixel.
    const far = z > 9, tiny = b => far && b[2] - b[0] < 2 * px && b[3] - b[1] < 2 * px;
    if (far) { x.lineCap = 'butt'; x.lineJoin = 'bevel'; }
    const poly = (arr, col) => { x.beginPath(); for (const o of arr) if (vis(o.b) && !tiny(o.b)) { trace(x, o.f); x.closePath(); } x.fillStyle = col; x.fill(); };
    const line = (arr, col, wpx) => { x.beginPath(); for (const o of arr) if (vis(o.b) && !tiny(o.b)) trace(x, o.f); x.strokeStyle = col; x.lineWidth = wpx * px; x.stroke(); };
    const S = data.streets;
    poly(S.g, C.g);
    poly(S.w.filter(o => o.n === '~'), C.w);
    line(S.w.filter(o => o.n !== '~'), C.w, z < 3 ? 6 : 3);
    line(S.r, C.r, 1.3);
    if (z < 9) line(S.p, C.p, z < 2 ? 6 : 2.5);
    if (z < 9) line(S.c, C.c, z < 1.5 ? 7 : z < 3 ? 3.5 : 1.6);
    line(S.b, C.b, z < 1.5 ? 10 : z < 3 ? 5 : z < 13 ? 2.4 : 1.1);
    line(S.a, C.ac, z < 1.5 ? 15 : z < 3 ? 8 : z < 13 ? 4.6 : 3);
    line(S.a, C.a, z < 1.5 ? 12 : z < 3 ? 6 : z < 13 ? 3.4 : 2);
    x.lineJoin = x.lineCap = 'round';
    const L = data.transit?.lines || [];
    if (data.mode === 'transit') {
      const sel = picked(), quiet = sel.length > 0, wide = z < 3;
      const other = L.filter(l => !sel.includes(l.i)), mine = L.filter(l => sel.includes(l.i));
      const metro = other.filter(l => l.k === 'M'), tram = other.filter(l => l.k === 'T'), bus = other.filter(l => l.k === 'B' && lineShown(l));
      x.globalAlpha = quiet ? (data.line != null ? 0.18 : 0.32) : 1;
      if (bus.length) line(bus.flatMap(l => l.paths), C.bus, z < 2 ? 2.4 : z < 8 ? 1.4 : 0.9);
      for (const l of metro) line(l.paths, C.bg, wide ? 9 : 7);
      for (const l of metro) line(l.paths, lineCol(l), wide ? 6 : 4.5);
      line(tram.flatMap(l => l.paths), C.tr, z < 2 ? 3 : z < 8 ? 1.8 : 1.2);
      x.globalAlpha = 1;
      for (const l of mine) line(l.paths, C.bg, 9);
      for (const l of mine) line(l.paths, data.line != null && l.k !== 'M' ? C.trk : lineCol(l), l.k === 'M' ? 6 : data.line != null ? 5 : 4);
    } else {
      x.globalAlpha = 0.28;
      for (const l of L) if (l.k === 'M') line(l.paths, lineCol(l), z < 3 ? 4 : 3);
      x.globalAlpha = 1;
      // Il quartiere scelto in "Da scoprire".
      const fq = data.focus && data.quarters.find(q => q.n === data.focus);
      if (fq) {
        x.beginPath();
        for (const r of fq.rings) { trace(x, r); x.closePath(); }
        x.fillStyle = C.trk; x.globalAlpha = 0.14; x.fill(); x.globalAlpha = 1;
        x.strokeStyle = C.trk; x.lineWidth = 2.4 * px; x.stroke();
      }
      if (data.heat?.length) {
        // Più passaggi, più luce. L'alone si disegna pieno a parte e si posa trasparente, così non fa macchie dove le strade si toccano.
        const k = z < 1.2 ? 2.2 : z < 3 ? 1.7 : z < 9 ? 1 : 0.7;
        const levels = [1, 2, 3, 4, 5].map(lv => ({ lv, col: C[`h${lv}`], on: data.heat.filter(o => o.lv === lv && vis(o.b)) })).filter(o => o.on.length);
        const light = (c, width) => { for (const o of levels) { c.beginPath(); for (const { f } of o.on) trace(c, f); c.strokeStyle = o.col; c.lineWidth = width(o.lv) * k * px; c.stroke(); } };
        if (z < 6) { // da lontano l'alone non si vede e costa
          if (glow.width !== cw || glow.height !== ch) { glow.width = cw; glow.height = ch; }
          const gx = glow.getContext('2d');
          gx.setTransform(1, 0, 0, 1, 0, 0);
          gx.clearRect(0, 0, cw, ch);
          gx.setTransform(x.getTransform());
          gx.lineJoin = gx.lineCap = 'round';
          light(gx, lv => 5 + lv * 1.7);
          x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 0.24; x.drawImage(glow, 0, 0); x.restore();
        }
        light(x, lv => 1.7 + lv * 0.45);
      }
    }
    base = { cx, cy, w: v.w, W, H, BW, BH, dpr, key: baseKey() };
  };
  // Il fondo va ancora bene per questa vista? A dito fermo deve essere anche nitido (stesso ingrandimento).
  const baseOk = sharp => {
    const [W, H] = size();
    if (!base || base.W !== W || base.H !== H || base.key !== baseKey()) return false;
    const k = base.w / v.w;
    if (sharp ? Math.abs(k - 1) > 1e-4 : k < 0.72 || k > 1.5) return false;
    const s = scale(), cy = v.cy + (H / 2 - midY(H)) / s;
    return Math.abs(v.cx - base.cx) * s + W / 2 <= base.BW / 2 * k + 1 && Math.abs(cy - base.cy) * s + H / 2 <= base.BH / 2 * k + 1;
  };

  // ---------- quello che sta sopra ----------
  const draw = () => {
    if (!data || !v) return;
    const [W, H] = size();
    if (!W || !H) return;
    if (!C) colors();
    if (!baseOk(false)) renderBase();
    clearTimeout(idle);
    if (!baseOk(true)) idle = setTimeout(() => { if (!baseOk(true)) { renderBase(); draw(); } }, 140);
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const x = cv.getContext('2d'), s = scale(), k = base.w / v.w;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.globalAlpha = 1;
    x.fillStyle = C.bg;
    x.fillRect(0, 0, W, H);
    const cy = v.cy + (H / 2 - midY(H)) / s;
    x.drawImage(back, W / 2 + (base.cx - v.cx) * s - base.BW / 2 * k, H / 2 + (base.cy - cy) * s - base.BH / 2 * k, base.BW * k, base.BH * k);
    // Sotto i pulsanti a destra niente scritte.
    const boxes = [[W - 72, H - insets().bottom - (insets().bottom ? 180 : 170), 72, 180]];
    const free = (bx, by, bw, bh) => { for (const b of boxes) if (bx < b[0] + b[2] && bx + bw > b[0] && by < b[1] + b[3] && by + bh > b[1]) return false; boxes.push([bx, by, bw, bh]); return true; };
    const inside = (X, Y, m) => X > -m && Y > -m && X < W + m && Y < H + m;
    if (data.mode === 'transit') drawTransit(x, free, inside);
    else drawExplore(x, free, inside, boxes);
    // Dove sei.
    if (data.me) {
      const [X, Y] = toS(data.me);
      if (inside(X, Y, 20)) {
        x.beginPath(); x.arc(X, Y, 16, 0, Math.PI * 2); x.fillStyle = '#2F86FF'; x.globalAlpha = 0.2; x.fill(); x.globalAlpha = 1;
        x.beginPath(); x.arc(X, Y, 7.5, 0, Math.PI * 2); x.fill(); x.lineWidth = 2.6; x.strokeStyle = '#fff'; x.stroke();
      }
    }
  };
  const label = (x, text, X, Y, col, edge) => { x.font = '700 12px "DM Sans", sans-serif'; x.textAlign = 'start'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.lineWidth = 3.5; x.strokeStyle = edge; x.strokeText(text, X, Y); x.fillStyle = col; x.fillText(text, X, Y); };
  const drawHome = (x, X, Y, n = 0) => {
    hexPath(x, X, Y, 17); x.fillStyle = C.ink; x.fill(); x.lineWidth = 2; x.strokeStyle = C.bgp; x.lineJoin = 'round'; x.stroke();
    drawIcon(x, HOME_ICON, X, Y, 17, C.bgp);
    if (n) badge(x, X + 13, Y - 12, `+${n}`);
  };
  const badge = (x, X, Y, text) => {
    x.font = '500 10px "DM Mono", monospace';
    const w = Math.max(17, x.measureText(text).width + 8);
    x.beginPath(); x.roundRect(X - w / 2, Y - 8.5, w, 17, 8.5); x.fillStyle = C.bgp; x.fill(); x.lineWidth = 1.5; x.strokeStyle = C.ink; x.stroke();
    x.fillStyle = C.ink; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, X, Y + 0.5); x.textAlign = 'start';
  };

  const drawExplore = (x, free, inside, boxes) => {
    const z = v.w, s = scale(), shown = data.pins.filter(p => p.home || (data.sel && data.sel.k === p.k && data.sel.id === p.id) || (p.k === 'p' ? kindShown(data.kinds, p.g, z) : data.kinds === 'all'));
    const isSel = p => data.sel && data.sel.k === p.k && data.sel.id === p.id;
    // Scoperte da trovare: solo una macchia gialla sulla zona, senza bordo né segni (Pol, 24/12).
    for (const p of shown) if (p.k === 'c' || (p.k === 'd' && p.todo)) {
      const [X, Y] = toS(p.xy), r = Math.max(12, (p.halo || 0) * s);
      if (!inside(X, Y, r)) continue;
      x.beginPath(); x.arc(X, Y, r, 0, Math.PI * 2);
      x.fillStyle = C.yellow; x.globalAlpha = isSel(p) ? 0.5 : 0.24; x.fill(); x.globalAlpha = 1;
    }
    // Prima si prenota il posto degli esagoni, così nessun nome ci finisce sotto.
    groups = clusterPins(shown.filter(p => p.k === 'p' || p.k === 'm' || (p.k === 'd' && !p.todo)), 30 / s);
    const on = groups.map(g => ({ g, at: toS(g.xy) })).filter(o => inside(...o.at, 24));
    for (const { at: [X, Y] } of on) boxes.push([X - 17, Y - 17, 34, 34]);
    if (z > 2.4) {
      x.font = '600 9px "DM Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (const q of data.quarters) {
        const [X, Y] = toS(q.c);
        if (!inside(X, Y, 0)) continue;
        const name = q.n.toUpperCase(), tw = x.measureText(name).width, on = q.n === data.focus;
        if (!free(X - tw / 2 - 4, Y - 9, tw + 8, 18) && !on) continue;
        x.fillStyle = on ? C.trk : C.l; x.globalAlpha = on ? 1 : 0.75;
        x.fillText(name, X, Y);
      }
      x.globalAlpha = 1; x.textAlign = 'start';
    }
    for (const { g, at: [X, Y] } of [...on].reverse()) {
      const p = g.list[0], sel = g.list.some(isSel);
      if (g.home) drawHome(x, X, Y, g.list.length - 1);
      else {
        const star = g.list.length === 1 && p.k === 'd';
        hexPath(x, X, Y, sel ? 19 : 16);
        x.fillStyle = star ? C.yellow : C.ink; x.fill(); x.lineWidth = 1.8; x.lineJoin = 'round'; x.strokeStyle = C.bgp; x.stroke();
        if (g.list.length > 1) { x.fillStyle = C.bgp; x.font = '500 14px "DM Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(g.list.length), X, Y + 1); x.textAlign = 'start'; }
        else if (star) { hexPath(x, X, Y, 6); x.fillStyle = '#141518'; x.fill(); }
        else if (p.k === 'm') { x.beginPath(); x.arc(X, Y, 4, 0, Math.PI * 2); x.fillStyle = C.bgp; x.fill(); }
        else drawIcon(x, PLACE_ICONS[p.g] || PLACE_ICONS.persone, X, Y, 16, C.bgp);
        const todo = g.list.reduce((a, q) => a + (q.n || 0), 0);
        if (todo) badge(x, X + 13, Y - 12, String(todo));
      }
      if (sel) { hexPath(x, X, Y, 23); x.lineWidth = 2.4; x.strokeStyle = C.trk; x.stroke(); }
      if (z < 2.4 && g.list.length === 1 && !g.home && p.label) {
        x.font = '700 12px "DM Sans", sans-serif';
        const text = p.label.length > 20 ? `${p.label.slice(0, 19).trim()}…` : p.label;
        // A destra dell'esagono, o a sinistra se esce dal bordo.
        const tw = x.measureText(text).width, W = cv.clientWidth, right = X + 21 + tw < W - 6;
        if (right ? free(X + 20, Y - 9, tw + 6, 18) : X - 21 - tw > 6 && free(X - 26 - tw, Y - 9, tw + 6, 18)) label(x, text, right ? X + 21 : X - 21 - tw, Y, C.ink, C.bgp);
      }
    }
  };

  const drawTransit = (x, free, inside) => {
    const tr = data.transit;
    shownTags = [];
    if (!tr) return;
    const z = v.w, s = scale(), sel = picked(), one = data.line != null ? tr.lines[data.line] : null;
    // Fermate.
    const dot = (st, X, Y) => {
      const mine = !sel.length || st.lines.some(i => sel.includes(i));
      x.globalAlpha = mine ? 1 : 0.3;
      x.beginPath();
      if (st.k === 'M') { const r = z < 3 ? 6 : z < 8 ? 3.6 : 2.4; x.roundRect(X - r, Y - r, 2 * r, 2 * r, r / 2); x.lineWidth = z < 8 ? 2.2 : 1.6; x.strokeStyle = lineCol(tr.lines[st.lines.find(i => sel.includes(i)) ?? st.lines[0]]); }
      else { x.arc(X, Y, z < 2 ? 4.5 : z < TRAM_STOPS_FROM ? 3 : 2.4, 0, Math.PI * 2); x.lineWidth = z < 2 ? 2.2 : 1.5; x.strokeStyle = one ? C.trk : st.k === 'B' ? C.bus : C.tr; }
      x.fillStyle = C.bgp; x.fill(); x.stroke();
      x.globalAlpha = 1;
    };
    const seen = [];
    for (const st of tr.stops) {
      if (!stopShown(st)) continue;
      if (st.k !== 'M' && sel.length && !st.lines.some(i => sel.includes(i))) continue;
      const [X, Y] = toS(st.p);
      if (!inside(X, Y, 10)) continue;
      dot(st, X, Y);
      if (st.k === 'M') seen.push([st, X, Y]);
    }
    if (data.stop) {
      const [X, Y] = toS(data.stop.p);
      x.beginPath(); x.arc(X, Y, 12, 0, Math.PI * 2); x.fillStyle = C.trk; x.fill(); x.lineWidth = 3; x.strokeStyle = C.bgp; x.stroke();
      free(X - 15, Y - 15, 30, 30);
    }
    if (data.home) { const [X, Y] = toS(data.home); if (inside(X, Y, 20)) { drawHome(x, X, Y); free(X - 18, Y - 18, 36, 36); } }
    // Numeri delle linee: posti fissi per scatto d'ingrandimento, così trascinando non ballano.
    const step = 2 ** (Math.round(Math.log2(1 / s) * 2) / 2), withBus = sel.length || z <= BUS_FROM || onlyBus(), key = `${step}|${sel.join()}|${withBus}`;
    if (tagCache.key !== key || tagCache.tr !== tr) tagCache = { key, tr, list: lineTags((sel.length ? tr.lines.filter(l => sel.includes(l.i)) : tr.lines.filter(l => withBus || l.k !== 'B')), step, { every: one ? 260 : 190, gap: 34 }) };
    x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '500 13px "DM Mono", monospace';
    for (const { i, p } of tagCache.list) {
      const [X, Y] = toS(p), l = tr.lines[i];
      if (!inside(X, Y, 20)) continue;
      const w = Math.max(20, x.measureText(l.id).width + 10);
      if (!free(X - w / 2, Y - 10, w, 20)) continue;
      const lit = one && l.k !== 'M';
      x.beginPath(); x.roundRect(X - w / 2, Y - 10, w, 20, 6); x.fillStyle = lit ? C.trk : lineCol(l); x.fill(); x.lineWidth = 1.5; x.strokeStyle = C.bgp; x.stroke();
      x.fillStyle = lit || l.id === 'M3' ? '#141518' : l.k === 'M' ? '#fff' : l.k === 'B' ? C.bust : C.trt; x.fillText(l.id, X, Y + 1);
      shownTags.push({ i, X, Y, w });
    }
    x.textAlign = 'start';
    if (z < 2.6) for (const [st, X, Y] of seen) {
      x.font = '700 12px "DM Sans", sans-serif';
      if (free(X + 9, Y - 8, x.measureText(st.n).width + 6, 16)) label(x, st.n, X + 11, Y, C.ink, C.bg);
    }
  };

  // ---------- movimento ----------
  const clampW = w => Math.min(MAX_W, Math.max(MIN_W, w));
  const glide = (to, dur = 700) => {
    cancelAnimationFrame(tween);
    to = { ...to, w: clampW(to.w) };
    if (reduce() || !v) { v = to; draw(); return; }
    const a = { ...v }, t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      v = { cx: a.cx + (to.cx - a.cx) * e, cy: a.cy + (to.cy - a.cy) * e, w: a.w + (to.w - a.w) * e };
      draw();
      if (k < 1) tween = requestAnimationFrame(step);
    };
    tween = requestAnimationFrame(step);
  };
  const zoomAt = (f, mx, my) => {
    const nw = clampW(v.w * f), k = nw / v.w;
    v = { cx: mx - (mx - v.cx) * k, cy: my - (my - v.cy) * k, w: nw };
    soon();
  };
  let frame = 0;
  const soon = () => { frame ||= requestAnimationFrame(() => { frame = 0; draw(); }); };

  const tapAt = (ex, ey) => {
    const b = cv.getBoundingClientRect(), x = ex - b.left, y = ey - b.top, m = toMap(ex, ey), s = scale();
    if (data.mode === 'transit') {
      const tr = data.transit;
      if (!tr) return;
      const tagged = shownTags.find(o => Math.abs(o.X - x) < o.w / 2 + 6 && Math.abs(o.Y - y) < 16);
      if (tagged) return onTransit({ line: tagged.i });
      const stops = tr.stops.filter(stopShown);
      const st = stopAt({ stops }, m, 20 / s);
      if (st) return onTransit({ stop: st });
      const l = lineAt({ lines: tr.lines.filter(lineShown) }, m, 14 / s);
      return onTransit(l ? { line: l.i } : null);
    }
    let best = null, bd = 24;
    for (const g of groups) { const [X, Y] = toS(g.xy), d = Math.hypot(X - x, Y - y); if (d < bd) { bd = d; best = g; } }
    if (best?.list.length > 1 && v.w > MIN_W * 1.5) { touched = true; glide({ cx: best.xy[0], cy: best.xy[1], w: v.w / 2.4 }, 450); return; }
    if (best) return onPick(best.list[0]);
    if (data.kinds === 'all') for (const p of data.pins) if (p.k === 'c' || (p.k === 'd' && p.todo)) { const [X, Y] = toS(p.xy), d = Math.hypot(X - x, Y - y), r = Math.max(22, (p.halo || 0) * s); if (d < r && (!best || d < bd)) { bd = d; best = p; } }
    onPick(best);
  };

  cv.addEventListener('pointerdown', e => {
    if (!v) return;
    cancelAnimationFrame(tween);
    cv.setPointerCapture?.(e.pointerId);
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, v: { ...v }, moved: false };
    else { const [a, c] = [...pts.values()]; pinch = Math.hypot(a[0] - c[0], a[1] - c[1]); drag = null; }
  });
  cv.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId) || !v) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pts.size === 2 && pinch) {
      const [a, c] = [...pts.values()], d = Math.hypot(a[0] - c[0], a[1] - c[1]);
      touched = true;
      if (d > 0) { const [mx, my] = toMap((a[0] + c[0]) / 2, (a[1] + c[1]) / 2); zoomAt(pinch / d, mx, my); pinch = d; }
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = touched = true;
    if (drag.moved) { const s = cv.clientWidth / drag.v.w; v = { ...v, cx: drag.v.cx - dx / s, cy: drag.v.cy - dy / s }; soon(); }
  });
  const up = e => {
    const tap = drag && !drag.moved && pts.size === 1;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = 0;
    drag = null;
    if (tap) tapAt(e.clientX, e.clientY);
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); drag = null; pinch = 0; });
  cv.addEventListener('wheel', e => {
    if (!v) return;
    e.preventDefault();
    touched = true;
    if (e.ctrlKey || Math.abs(e.deltaY) >= 50) { const [mx, my] = toMap(e.clientX, e.clientY); zoomAt(Math.exp(Math.max(-0.25, Math.min(0.25, e.deltaY * (e.ctrlKey ? 0.008 : 0.0016)))), mx, my); }
    else { const s = scale(); v = { ...v, cx: v.cx + e.deltaX / s, cy: v.cy + e.deltaY / s }; soon(); }
  }, { passive: false });
  const ro = new ResizeObserver(() => draw());
  ro.observe(cv);
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const recolor = () => { C = null; draw(); };
  dark.addEventListener?.('change', recolor);
  document.fonts?.ready.then(() => draw());

  return {
    set: (next, start) => { if (data?.mode !== next.mode) C = null; data = next; if (!v && start) v = { ...start, w: clampW(start.w) }; draw(); },
    me: xy => { if (data) { data.me = xy; soon(); } },
    refresh: () => soon(),
    get view() { return v; },
    get touched() { return touched; },
    keep: () => { touched = true; },
    glide,
    center: (xy, w = v.w) => { touched = true; glide({ cx: xy[0], cy: xy[1], w }); },
    fit: ([x0, y0, x1, y1]) => { const [W, H] = size(), i = insets(), room = Math.max(120, H - i.top - i.bottom); touched = true; glide({ cx: (x0 + x1) / 2, cy: (y0 + y1) / 2, w: Math.max((x1 - x0) * 1.2, (y1 - y0) * 1.2 * W / room, 1) }); },
    destroy: () => { ro.disconnect(); dark.removeEventListener?.('change', recolor); cancelAnimationFrame(tween); cancelAnimationFrame(frame); clearTimeout(idle); }
  };
};
