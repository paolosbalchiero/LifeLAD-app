// Scorrere tra i giorni dalla barra di Oggi (Pol, 25/12/2026): la barra segue il dito, quella del giorno accanto entra di lato.
import { haptic } from './native.js';
const AXIS = 10, EDGE = 24, GAP = 36;

// slot: il contenitore della barra; near(n): barra del giorno accanto (-1 prima, 1 dopo) o null; peek(n): titolo mentre si
// trascina; settle(n): si passa a quel giorno.
export const createDaySwipe = ({ root, slot, canStart, near, peek, settle, done }) => {
  let s = null, raf = 0;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const put = (x, anim = false) => { s.box.style.transition = anim ? 'transform .24s cubic-bezier(.2,.8,.2,1)' : 'none'; s.box.style.transform = x ? `translate3d(${x}px,0,0)` : ''; };
  const clear = () => {
    if (!s) return;
    cancelAnimationFrame(raf);
    s.box.querySelectorAll('.dnear').forEach(n => n.remove());
    s.box.style.transition = s.box.style.transform = '';
    s.box.closest('.head')?.classList.remove('dsw');
    s = null;
  };
  const build = () => {
    s.on = true; s.box = slot(); s.w = s.box.clientWidth + GAP; s.has = {};
    s.box.closest('.head').classList.add('dsw');
    for (const n of [-1, 1]) {
      const html = near(n);
      if (!html) continue;
      s.has[n] = true;
      const d = document.createElement('div');
      d.className = 'dnear'; d.setAttribute('aria-hidden', 'true'); d.style.left = `${n * s.w}px`; d.innerHTML = html;
      s.box.append(d);
    }
  };
  const land = n => {
    s.closing = true;
    const end = () => { clear(); if (n) { haptic('soft'); settle(n); } else { peek(0); done(); } };
    if (reduced.matches) { end(); return; }
    put(-n * s.w, true);
    setTimeout(end, 250);
  };
  root.addEventListener('touchstart', e => {
    if (s?.closing) return;
    if (s) { if (s.on) land(0); else s = null; return; }
    const p = e.touches[0];
    if (e.touches.length !== 1 || p.clientX < EDGE || !e.target.closest('#lineSlot, .htl') || !canStart()) return;
    s = { x: p.clientX, y: p.clientY, last: p.clientX, t: e.timeStamp, v: 0, dx: 0, side: 0 };
    haptic('prep');
  }, { passive: true });
  root.addEventListener('touchmove', e => {
    if (!s || s.closing) return;
    const p = e.touches[0], dx = p.clientX - s.x, dy = p.clientY - s.y;
    if (!s.on) {
      if (Math.abs(dx) < AXIS && Math.abs(dy) < AXIS) return;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) { s = null; return; }
      build(); s.x = p.clientX;
    }
    e.preventDefault();
    const dt = Math.max(1, e.timeStamp - s.t);
    s.v = 0.6 * s.v + 0.4 * ((p.clientX - s.last) / dt); s.last = p.clientX; s.t = e.timeStamp;
    const raw = p.clientX - s.x, n = raw > 0 ? -1 : 1;
    s.dx = s.has[n] ? raw : raw * 0.25; // in fondo: elastico
    const side = s.has[n] && Math.abs(s.dx) > s.w / 2 ? n : 0;
    // Passata la metà, lasciando si va al giorno accanto: uno scatto, come girare una pagina.
    if (side !== s.side) { s.side = side; peek(side); haptic('tick'); }
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => { if (s?.on && !s.closing) put(s.dx); });
  }, { passive: false });
  const end = e => {
    if (!s || s.closing) return;
    if (!s.on) { s = null; return; }
    cancelAnimationFrame(raf);
    const n = s.dx > 0 ? -1 : 1, fast = Math.abs(s.v) > 0.22 && e.timeStamp - s.t < 80;
    const go = e.type !== 'touchcancel' && s.has[n] && (fast ? Math.sign(s.v) === -n : Math.abs(s.dx) > s.w * 0.33);
    land(go ? n : 0);
  };
  root.addEventListener('touchend', end);
  root.addEventListener('touchcancel', end);
  return { busy: () => Boolean(s?.on) };
};
