// Il foglio fisso della Mappa: chiuso mostra la prima cosa, tirandolo su il resto. Non è un velo: la mappa sotto si usa sempre.
// Stesso dito degli altri fogli: segue, e lasciandolo va dove stava andando. Sul computer è la colonna di destra, sempre aperta.
import { speedOf } from './fling.js';
import { motionOk } from './sheets.js';

export const createMapSheet = (box, { onMove }) => {
  const inner = box.querySelector('.mpin'), peek = box.querySelector('#mapPeek'), grab = box.querySelector('.mpgrab');
  const wide = matchMedia('(min-width: 900px)');
  let open = false, drag = null, peekH = 0;
  const shut = () => Math.max(0, box.offsetHeight - peekH);
  const put = (y, motion) => {
    box.style.transition = motion && motionOk() ? 'transform .32s cubic-bezier(.2, .8, .2, 1)' : 'none';
    box.style.transform = wide.matches ? '' : `translateY(${y}px)`;
  };
  let settled = 0, later = 0;
  const sync = (motion = false) => {
    // Quanto resta fuori da chiuso: barretta, prima cosa e lo spazio della barra in basso. Da aperto vale la misura di prima.
    if (wide.matches) peekH = 0;
    else if (!open || !peekH) peekH = grab.offsetHeight + peek.offsetHeight + parseFloat(getComputedStyle(inner).paddingBottom);
    if (!drag?.on && (motion || performance.now() > settled)) put(open ? 0 : shut(), motion);
    onMove(peekH);
  };
  const set = on => {
    open = on;
    box.classList.toggle('up', open);
    grab.setAttribute('aria-expanded', String(open));
    if (!open) inner.scrollTop = 0;
    settled = performance.now() + 340;
    sync(true);
  };
  // Il contenuto cambia misura: ci si rimette a posto, ma non durante lo scatto.
  const resized = () => { clearTimeout(later); const wait = settled - performance.now(); if (wait > 0) later = setTimeout(() => sync(), wait + 10); else sync(); };
  box.addEventListener('touchstart', e => {
    if (wide.matches || e.touches.length !== 1) return;
    drag = { y: e.touches[0].clientY, x: e.touches[0].clientX, on: false, from: open ? 0 : shut(), at: 0, pts: [] };
  }, { passive: true });
  box.addEventListener('touchmove', e => {
    if (!drag) return;
    const dy = e.touches[0].clientY - drag.y, dx = e.touches[0].clientX - drag.x;
    if (!drag.on) {
      if (Math.abs(dx) > Math.max(8, Math.abs(dy)) || (open && (dy < -4 || inner.scrollTop > 0))) { drag = null; return; }
      if (Math.abs(dy) < 6) return;
      drag.on = true;
      box.classList.add('mdrag');
    }
    if (e.cancelable) e.preventDefault();
    drag.at = Math.max(0, Math.min(shut(), drag.from + dy));
    drag.pts = [...drag.pts.slice(-9), { y: dy, t: e.timeStamp }];
    put(drag.at, false);
  }, { passive: false });
  const end = e => {
    if (!drag) return;
    const d = drag;
    drag = null;
    box.classList.remove('mdrag');
    if (!d.on) return;
    const down = speedOf(d.pts, e.timeStamp), upw = speedOf(d.pts.map(p => ({ ...p, y: -p.y })), e.timeStamp);
    set(down > 0.4 ? false : upw > 0.4 ? true : d.at < shut() / 2);
  };
  box.addEventListener('touchend', end);
  box.addEventListener('touchcancel', end);
  const ro = new ResizeObserver(resized);
  ro.observe(peek);
  ro.observe(box);
  const onWide = () => sync();
  wide.addEventListener?.('change', onWide);
  return { sync, set, toggle: () => set(!open), get open() { return open; }, get peek() { return peekH; }, destroy: () => { ro.disconnect(); clearTimeout(later); wide.removeEventListener?.('change', onWide); } };
};
