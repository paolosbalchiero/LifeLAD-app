// Trascina giù per aggiornare. Il Lad compare dall'alto con la bocca ferma al suo posto finché si tira (Pol, 24/12);
// lasciando, la bocca sale fino all'occhio destro, passa dietro (si vede solo negli occhi), esce dal sinistro e
// torna giù, e gira finché i dati non sono arrivati; poi il saltino. Ripresa dall'animazione del logo sull'OLED del satellite
// della cucina di HomeLAD (JARVIS, esphome/cucina.yaml), riportata sulle misure del Lad.
import { haptic } from './native.js';
import { LAD } from './art.js';

const MOUTH = { x: 26, y: 37, r: 2.9 };
const EYE_R = { x: 34.33, y: 24 };
const EYE_L = { x: 17.67, y: 24 };
const SMALL = 2.2; // dentro l'occhio (lato 3,5)

const smooth = q => (q <= 0 ? 0 : q >= 1 ? 1 : q * q * (3 - 2 * q));
const span = (f, a, b) => smooth((f - a) / (b - a));
const bez = (q, p0, p1, p2) => (1 - q) * (1 - q) * p0 + 2 * q * (1 - q) * p1 + q * q * p2;

// Fasi del giro, in frazioni (0 = bocca a riposo, 1 = di nuovo a riposo).
export const UP_END = 0.3;
const BEHIND = [0.32, 0.62];
const DOWN = [0.65, 1];

// Dove sta la bocca a una frazione del giro: { x, y, r, front } (front = davanti alla maschera).
export const mouthAt = f => {
  if (f <= UP_END) {
    const q = smooth(f / UP_END);
    return { x: bez(q, MOUTH.x, 41.8, EYE_R.x), y: bez(q, MOUTH.y, 34.1, EYE_R.y), r: MOUTH.r + (SMALL - MOUTH.r) * q, front: true };
  }
  if (f < DOWN[0]) {
    const q = span(f, ...BEHIND);
    return { x: EYE_R.x + (EYE_L.x - EYE_R.x) * q, y: EYE_R.y, r: SMALL, front: false };
  }
  const q = span(f, ...DOWN);
  return { x: bez(q, EYE_L.x, 10.2, MOUTH.x), y: bez(q, EYE_L.y, 34.1, MOUTH.y), r: SMALL + (MOUTH.r - SMALL) * q, front: true };
};

const SVG = `<svg class="ptrlad" viewBox="-2 -2 56 56" aria-hidden="true">
  <defs><clipPath id="ptrEyes">${LAD.eyes.open.map(d => `<path d="${d}"/>`).join('')}</clipPath></defs>
  <g class="ptrhead">${LAD.heads.map(d => `<path d="${d}"/>`).join('')}</g>
  <g class="ptreyes">${LAD.eyes.open.map(d => `<path d="${d}"/>`).join('')}</g>
  <circle class="ptrback" clip-path="url(#ptrEyes)" cx="${MOUTH.x}" cy="${MOUTH.y}" r="${MOUTH.r}"/>
  <circle class="ptrfront" cx="${MOUTH.x}" cy="${MOUTH.y}" r="${MOUTH.r}"/>
</svg>`;

const MAX = 140;      // quanto si può tirare, in px
const HOLD = 84;      // soglia per aggiornare, e dove resta il contenuto mentre aggiorna
const SHOWN = 36;     // da qui il Lad si vede tutto
const CYCLE = 1300;   // un giro mentre aggiorna, in ms
const resist = dy => MAX * (1 - Math.exp(-Math.max(0, dy) / 190));

export const createPull = ({ canStart, refresh, content, held = () => false }) => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const el = document.createElement('div');
  el.className = 'ptr';
  el.innerHTML = SVG;
  document.body.appendChild(el);
  const back = el.querySelector('.ptrback'), front = el.querySelector('.ptrfront'), svg = el.querySelector('svg');
  back.style.display = 'none';

  let state = 'idle'; // idle | pulling | refreshing | closing
  let start = null, pull = 0, armed = false;

  const place = (d, anim = false) => {
    pull = d;
    const main = content();
    for (const n of [main, el]) if (n) n.style.transition = anim ? 'transform .28s cubic-bezier(.2,.8,.2,1), opacity .28s' : 'none';
    if (main) main.style.transform = d ? `translateY(${d}px)` : '';
    el.style.transform = `translate(-50%, ${d - 70}px) scale(${0.55 + 0.45 * Math.min(1, d / HOLD)})`;
    el.style.opacity = String(Math.min(1, d / SHOWN));
  };

  const mouth = f => {
    const m = reduced.matches ? mouthAt(0) : mouthAt(f);
    for (const c of [back, front]) { c.setAttribute('cx', m.x.toFixed(2)); c.setAttribute('cy', m.y.toFixed(2)); c.setAttribute('r', m.r.toFixed(2)); }
    back.style.display = m.front ? 'none' : '';
    front.style.display = m.front ? '' : 'none';
  };

  const finish = ok => {
    state = 'closing';
    // Il saltello del Lad quando i dati arrivano; l'avviso se non arrivano.
    haptic(ok ? 'soft' : 'warn');
    el.classList.toggle('ko', !ok);
    svg.classList.remove('ptrhop');
    if (ok && !reduced.matches) { void svg.getBoundingClientRect(); svg.classList.add('ptrhop'); }
    setTimeout(() => {
      place(0, true);
      setTimeout(() => { state = 'idle'; el.classList.remove('ko', 'on'); svg.classList.remove('ptrhop'); mouth(0); }, 300);
    }, ok ? 460 : 900);
  };

  const run = () => {
    state = 'refreshing';
    place(HOLD, true);
    let done = null;
    Promise.resolve().then(refresh).then(r => { done = r !== false; }, () => { done = false; });
    const t0 = performance.now(); // parte dalla bocca
    const frame = now => {
      const turns = (now - t0) / CYCLE;
      // si ferma solo a bocca a posto, dopo almeno il primo giro
      if (done !== null && turns >= 1 && turns % 1 < 0.06) { mouth(0); finish(done); return; }
      mouth(turns % 1);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };

  // I movimenti si ascoltano anche sul punto toccato (come in ui/swipe.js): se intanto la pagina si ridisegna
  // quel punto esce dal documento e da lì i movimenti non risalgono più fino a document; il gesto si congelava.
  let target = null;
  const listen = t => { target = t; t.addEventListener('touchmove', move, { passive: false }); t.addEventListener('touchend', end); t.addEventListener('touchcancel', end); };
  const unlisten = () => { if (!target) return; target.removeEventListener('touchmove', move); target.removeEventListener('touchend', end); target.removeEventListener('touchcancel', end); target = null; };

  document.addEventListener('touchstart', e => {
    if (state !== 'idle' || e.touches.length !== 1 || window.scrollY > 0 || !canStart(e.target)) return;
    start = { x: e.touches[0].clientX, y: e.touches[0].clientY };
    unlisten(); listen(e.target);
    haptic('prep');
  }, { passive: true });

  // Ogni movimento arriva una volta sola: da document finché il punto toccato è nel documento, altrimenti dal punto.
  function move(e) {
    if (e.currentTarget === document && target && !target.isConnected) return;
    if (e.currentTarget !== document && target?.isConnected) return;
    // Una tessera presa con la pressione lunga: il dito porta lei, non la pagina.
    if (state === 'idle' && held()) start = null;
    if (!start) return;
    const dx = e.touches[0].clientX - start.x, dy = e.touches[0].clientY - start.y;
    if (state === 'idle') {
      if (dy > 8 && dy > Math.abs(dx) * 1.5 && window.scrollY <= 0) { state = 'pulling'; el.classList.add('on'); }
      else {
        if (dy < -4 || Math.abs(dx) > 12) { start = null; return; }
        // in cima alla pagina un gesto verso il basso non ha niente da scorrere: lo si tiene subito,
        // altrimenti il browser se lo prende (rimbalzo) e i movimenti dopo non si possono più fermare
        if (dy > 0 && dy >= Math.abs(dx)) e.preventDefault();
        return;
      }
    }
    if (state !== 'pulling') return;
    e.preventDefault();
    place(resist(dy - 8));
    const now = pull >= HOLD;
    // Lasciando aggiornerebbe: scatto secco; tornando sotto la soglia: scatto leggero (come iOS).
    if (now !== armed) { armed = now; el.classList.toggle('armed', armed); haptic(armed ? 'rigid' : 'tick'); }
  }
  document.addEventListener('touchmove', move, { passive: false });

  function end() {
    unlisten();
    if (!start) return;
    start = null;
    if (state !== 'pulling') return;
    el.classList.remove('armed');
    if (armed) { armed = false; run(); return; }
    state = 'closing';
    place(0, true);
    setTimeout(() => { state = 'idle'; el.classList.remove('on'); mouth(0); }, 300);
  }
  document.addEventListener('touchend', end);
  document.addEventListener('touchcancel', end);
};
