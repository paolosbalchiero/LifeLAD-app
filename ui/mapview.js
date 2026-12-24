// Disegno della Mappa su canvas (come dashbored, che disegnava così per restare fluido sul telefono):
// città, quartieri attraversati, strade percorse accese (core/heat.js), puntini toccabili. Trascina, pizzica, rotella, +/−/Casa.
const MCOL = { M1: '#d63a2f', M2: '#3a8f4c', M3: '#e0ac1e', M4: '#1f3f8f', M5: '#8b62a8' };
const FAM_MARK = { musica: '--musica-mark', making: '--making-mark', doveri: '--doveri-mark', cura: '--cura-mark', persone: '--persone-mark' };
const MIN_W = 0.35, MAX_W = 16;
const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const hexPath = (x, X, Y, R) => {
  x.beginPath();
  for (let k = 0; k < 6; k++) {
    const a = Math.PI / 180 * (-90 + 60 * k);
    const px = X + R * Math.cos(a), py = Y + R * Math.sin(a);
    k ? x.lineTo(px, py) : x.moveTo(px, py);
  }
  x.closePath();
};

export const createMapView = (wrap, { onPick, family }) => {
  const cv = wrap.querySelector('canvas');
  const glow = document.createElement('canvas');
  let data = null;
  let v = null;
  let tween = 0;
  const pts = new Map();
  let drag = null, pinch = 0;

  const size = () => [cv.clientWidth, cv.clientHeight];
  const scale = () => { const [W] = size(); return W / v.w; };
  const toS = ([X, Y]) => { const [W, H] = size(), s = scale(); return [(X - v.cx) * s + W / 2, (Y - v.cy) * s + H / 2]; };
  const toMap = (ex, ey) => { const b = cv.getBoundingClientRect(), s = scale(); return [v.cx + (ex - b.left - b.width / 2) / s, v.cy + (ey - b.top - b.height / 2) / s]; };
  const css = name => getComputedStyle(wrap).getPropertyValue(name).trim();

  const draw = () => {
    if (!data || !v) return;
    const [W, H] = size();
    if (!W || !H) return;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    const C = { bg: css('--m-bg'), q: css('--m-q'), g: css('--m-g'), w: css('--m-w'), r: css('--m-r'), t: css('--m-t'), c: css('--m-c'), b: css('--m-b'), a: css('--m-a'), ac: css('--m-ac'), p: css('--m-p'), l: css('--m-l'), ink: css('--ink'), bgp: css('--background'), trk: css('--m-trk'), yellow: css('--yellow') };
    const x = cv.getContext('2d');
    const s = scale(), px = 1 / s, z = v.w;
    const vx0 = v.cx - W / 2 * px, vx1 = v.cx + W / 2 * px, vy0 = v.cy - H / 2 * px, vy1 = v.cy + H / 2 * px;
    const vis = b => b[2] >= vx0 && b[0] <= vx1 && b[3] >= vy0 && b[1] <= vy1;
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.fillStyle = C.bg;
    x.fillRect(0, 0, W, H);
    x.setTransform(dpr * s, 0, 0, dpr * s, dpr * (W / 2 - v.cx * s), dpr * (H / 2 - v.cy * s));
    x.lineJoin = 'round';
    x.lineCap = 'round';
    const trace = f => { x.moveTo(f[0], f[1]); for (let i = 2; i < f.length; i += 2) x.lineTo(f[i], f[i + 1]); };
    const poly = (arr, col) => { x.beginPath(); for (const o of arr) if (vis(o.b)) { trace(o.f); x.closePath(); } x.fillStyle = col; x.fill(); };
    const line = (arr, col, wpx) => { x.beginPath(); for (const o of arr) if (vis(o.b)) trace(o.f); x.strokeStyle = col; x.lineWidth = wpx * px; x.stroke(); };
    const S = data.streets;
    const Q = data.quarters;
    // Quartieri attraversati, appena tinti.
    if (data.explored?.size) {
      x.beginPath();
      for (const q of Q) if (data.explored.has(q.n) && vis(q.b)) for (const r of q.rings) { trace(r); x.closePath(); }
      x.fillStyle = C.trk; x.globalAlpha = 0.08; x.fill(); x.globalAlpha = 1;
    }
    poly(S.g, C.g);
    poly(S.w.filter(o => o.n === '~'), C.w);
    line(S.w.filter(o => o.n !== '~'), C.w, z < 3 ? 6 : 3);
    line(S.r, C.r, 1.4);
    if (z < 4) line(S.t, C.t, 1);
    if (z < 9) line(S.p, C.p, z < 2 ? 6 : 2.5);
    if (z < 9) line(S.c, C.c, z < 1.5 ? 7 : z < 3 ? 3.5 : 1.6);
    line(S.b, C.b, z < 1.5 ? 10 : z < 3 ? 5 : 2.4);
    line(S.a, C.ac, z < 1.5 ? 15 : z < 3 ? 8 : 4.6);
    line(S.a, C.a, z < 1.5 ? 12 : z < 3 ? 6 : 3.4);
    // Confini dei quartieri, tratteggiati.
    x.beginPath();
    for (const q of Q) if (vis(q.b)) for (const r of q.rings) { trace(r); x.closePath(); }
    x.strokeStyle = C.q; x.lineWidth = 1.2 * px; x.setLineDash([4 * px, 3 * px]); x.stroke(); x.setLineDash([]);
    // Metro.
    x.globalAlpha = data.heat ? 0.28 : 0.5;
    for (const [k, col] of Object.entries(MCOL)) line(S.m.filter(o => o.n === k), col, z < 3 ? 4 : 3);
    x.globalAlpha = 1;
    // Il quartiere scelto in "Da scoprire".
    const fq = data.focus && Q.find(q => q.n === data.focus);
    if (fq) {
      x.beginPath();
      for (const r of fq.rings) { trace(r); x.closePath(); }
      x.fillStyle = C.trk; x.globalAlpha = 0.14; x.fill(); x.globalAlpha = 1;
      x.strokeStyle = C.trk; x.lineWidth = 2.4 * px; x.stroke();
    }
    // Strade percorse: più passaggi, più luce. L'alone si disegna pieno a parte e si posa trasparente, così non fa macchie dove le strade si toccano.
    if (data.heat?.length) {
      const k = z < 1.2 ? 2.2 : z < 3 ? 1.7 : z < 9 ? 1 : 0.7;
      const levels = [1, 2, 3, 4, 5].map(lv => ({ lv, col: css(`--m-h${lv}`), on: data.heat.filter(o => o.lv === lv && vis(o.b)) })).filter(o => o.on.length);
      const light = (c, width) => { for (const o of levels) { c.beginPath(); for (const { f } of o.on) { c.moveTo(f[0], f[1]); for (let i = 2; i < f.length; i += 2) c.lineTo(f[i], f[i + 1]); } c.strokeStyle = o.col; c.lineWidth = width(o.lv) * k * px; c.stroke(); } };
      if (z < 6) { // da lontano l'alone non si vede e costa
        if (glow.width !== cv.width || glow.height !== cv.height) { glow.width = cv.width; glow.height = cv.height; }
        const gx = glow.getContext('2d');
        gx.setTransform(1, 0, 0, 1, 0, 0);
        gx.clearRect(0, 0, glow.width, glow.height);
        gx.setTransform(x.getTransform());
        gx.lineJoin = gx.lineCap = 'round';
        light(gx, lv => 5 + lv * 1.7);
        x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 0.24; x.drawImage(glow, 0, 0); x.restore();
      }
      light(x, lv => 1.7 + lv * 0.45);
    }
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    const boxes = [];
    const free = (bx, by, bw, bh) => { for (const b of boxes) if (bx < b[0] + b[2] && bx + bw > b[0] && by < b[1] + b[3] && by + bh > b[1]) return false; boxes.push([bx, by, bw, bh]); return true; };
    // Fermate della metro.
    for (const st of S.s) {
      const [X, Y] = toS(st.p);
      if (X < -10 || Y < -10 || X > W + 10 || Y > H + 10 || z >= 6) continue;
      const r = z < 2.5 ? 5 : 3.5;
      x.fillStyle = '#d63a2f';
      x.beginPath(); x.roundRect(X - r, Y - r, 2 * r, 2 * r, 1.5); x.fill();
      if (z < 2) {
        x.font = '500 10px "DM Mono", monospace'; x.textBaseline = 'middle';
        const tw = x.measureText(st.n).width;
        if (free(X + r + 3, Y - 7, tw + 4, 14)) { x.fillStyle = C.l; x.fillText(st.n, X + r + 4, Y); }
      }
    }
    // Nomi dei quartieri quando si guarda la città da lontano.
    if (z > 2.4) {
      x.font = '600 9px "DM Mono", monospace'; x.textAlign = 'center'; x.textBaseline = 'middle';
      for (const q of Q) {
        const [X, Y] = toS(q.c);
        if (X < 0 || Y < 0 || X > W || Y > H) continue;
        const name = q.n.toUpperCase(), tw = x.measureText(name).width;
        const on = q.n === data.focus;
        if (!on && !free(X - tw / 2, Y - 7, tw, 14)) continue;
        x.fillStyle = on ? C.trk : C.l; x.globalAlpha = on ? 1 : (data.explored?.has(q.n) ? 0.9 : 0.55);
        x.fillText(name, X, Y);
      }
      x.globalAlpha = 1; x.textAlign = 'start';
    }
    // Puntini.
    const edge = C.bgp;
    for (const p of [...data.pins].sort((a, b) => (b.k === 'c') - (a.k === 'c'))) {
      const [X, Y] = toS(p.xy);
      if (X < -20 || Y < -20 || X > W + 20 || Y > H + 20) continue;
      const sel = data.sel && data.sel.k === p.k && data.sel.id === p.id;
      if (p.home) {
        hexPath(x, X, Y, 12); x.fillStyle = C.ink; x.fill(); x.lineWidth = 2; x.strokeStyle = edge; x.stroke();
        x.beginPath(); x.moveTo(X, Y - 5.5); x.lineTo(X + 5.5, Y - 0.5); x.lineTo(X + 4, Y - 0.5); x.lineTo(X + 4, Y + 5); x.lineTo(X - 4, Y + 5); x.lineTo(X - 4, Y - 0.5); x.lineTo(X - 5.5, Y - 0.5); x.closePath();
        x.fillStyle = edge; x.fill();
        continue;
      }
      if (p.k === 'c') {
        // Scoperta da trovare: solo una macchia gialla sulla zona, senza bordo né segni (Pol, 24/12).
        x.beginPath(); x.arc(X, Y, Math.max(12, p.halo * scale()), 0, Math.PI * 2);
        x.fillStyle = C.yellow; x.globalAlpha = sel ? 0.45 : 0.2; x.fill(); x.globalAlpha = 1;
        continue;
      }
      if (p.k === 'd') {
        const R = sel ? 10.5 : 9;
        hexPath(x, X, Y, R);
        x.fillStyle = p.todo ? edge : C.yellow; x.fill();
        x.lineWidth = 1.6; x.strokeStyle = C.ink; if (p.todo) x.setLineDash([3, 2]); x.stroke(); x.setLineDash([]);
        x.fillStyle = C.ink; x.font = '800 10px "DM Sans", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(p.todo ? '?' : '★', X, Y + 0.5); x.textAlign = 'start';
      } else {
        const fam = family(p.c);
        const col = css(FAM_MARK[fam] || '--ink');
        const R = (p.k === 'm' ? 6.5 : 8) + (sel ? 2 : 0);
        x.globalAlpha = p.blocked ? 0.5 : 1;
        if (p.k === 'm') { x.beginPath(); x.arc(X, Y, R, 0, Math.PI * 2); } else hexPath(x, X, Y, R);
        x.fillStyle = col; x.fill(); x.lineWidth = 1.8; x.strokeStyle = edge; x.stroke();
        x.globalAlpha = 1;
      }
      if (sel) { x.beginPath(); x.arc(X, Y, 15, 0, Math.PI * 2); x.lineWidth = 2; x.strokeStyle = C.ink; x.stroke(); }
      if (z < 1.6 && p.label) {
        x.font = '600 11px "DM Sans", sans-serif'; x.textBaseline = 'middle';
        const tw = x.measureText(p.label).width;
        if (free(X + 12, Y - 8, tw + 4, 16)) { x.lineWidth = 3; x.strokeStyle = edge; x.strokeText(p.label, X + 13, Y); x.fillStyle = C.ink; x.fillText(p.label, X + 13, Y); }
      }
    }
  };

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
    draw();
  };

  const hit = (ex, ey) => {
    const b = cv.getBoundingClientRect();
    let best = null, bd = 22;
    for (const p of data?.pins || []) {
      const [X, Y] = toS(p.xy);
      const d = Math.hypot(X - (ex - b.left), Y - (ey - b.top));
      const reach = p.k === 'c' ? Math.max(22, p.halo * scale()) : 22;
      if (d < reach && d < (best ? bd : Infinity)) { bd = d; best = p; }
    }
    return best;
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
      if (d > 0) { const [mx, my] = toMap((a[0] + c[0]) / 2, (a[1] + c[1]) / 2); zoomAt(pinch / d, mx, my); pinch = d; }
      return;
    }
    if (!drag) return;
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 5) drag.moved = true;
    if (drag.moved) { const s = cv.clientWidth / drag.v.w; v = { ...v, cx: drag.v.cx - dx / s, cy: drag.v.cy - dy / s }; draw(); }
  });
  const up = e => {
    const tap = drag && !drag.moved && pts.size === 1;
    pts.delete(e.pointerId);
    if (pts.size < 2) pinch = 0;
    if (tap) onPick(hit(e.clientX, e.clientY));
    drag = null;
  };
  cv.addEventListener('pointerup', up);
  cv.addEventListener('pointercancel', e => { pts.delete(e.pointerId); drag = null; pinch = 0; });
  cv.addEventListener('wheel', e => {
    if (!v) return;
    e.preventDefault();
    if (e.ctrlKey || Math.abs(e.deltaY) >= 50) { const [mx, my] = toMap(e.clientX, e.clientY); zoomAt(Math.exp(Math.max(-0.25, Math.min(0.25, e.deltaY * (e.ctrlKey ? 0.008 : 0.0016)))), mx, my); }
    else { const s = scale(); v = { ...v, cx: v.cx + e.deltaX / s, cy: v.cy + e.deltaY / s }; draw(); }
  }, { passive: false });
  const ro = new ResizeObserver(() => draw());
  ro.observe(cv);
  const dark = matchMedia('(prefers-color-scheme: dark)');
  dark.addEventListener?.('change', draw);

  return {
    set: (next, start) => { data = next; if (!v && start) v = { ...start, w: clampW(start.w) }; draw(); },
    get view() { return v; },
    glide,
    zoom: f => glide({ ...v, w: v.w * f }, 300),
    center: (xy, w = v.w) => glide({ cx: xy[0], cy: xy[1], w }),
    destroy: () => { ro.disconnect(); dark.removeEventListener?.('change', draw); cancelAnimationFrame(tween); }
  };
};
