// Regola unica dei fogli (Pol, 24/12/2026): tutto quello che sale dal basso entra, si trascina e si chiude allo stesso modo.
// Un foglio è il primo figlio di un `.veil`; il `data-act` del velo è la sua chiusura. Chi segue questa forma ha tutto
// senza scrivere altro: barretta, trascina giù, uscita accelerata, Esc, entrata dalla cosa toccata.
// Un velo con `data-top` ha il foglio appeso in alto (Personaggio): stesse regole al contrario, si ributta su. Lì scorre
// `.mescroll`, e si può spingere dalla maniglia `.mebar` o quando il contenuto è arrivato in fondo.
// Mai due fogli uno sopra l'altro (Pol, 29/12/2026): se se ne apre un altro, quello sotto scende e torna su alla chiusura.
// Le schermate intere (scheda, tessere, Personaggio) restano: sotto un foglio fanno da pagina.
// Dentro un foglio, chi usa il dito per altro (una barra, una rotella) porta `data-nodrag`.
import { haptic } from './native.js';
import { fling, speedOf } from './fling.js';

const DRAG_CLOSE = 110;
const HOLD = 'input, select, textarea, [data-nodrag]';
const wide = () => matchMedia('(min-width: 900px)').matches;
export const motionOk = () => !matchMedia('(prefers-reduced-motion: reduce)').matches;

// Il colore del velo sta in `--veil` e `--veil-a`: nero di solito, quello della pagina per il Personaggio.
const tint = (veil, k) => { const s = getComputedStyle(veil); return `rgb(${s.getPropertyValue('--veil').trim()} / ${Math.max(0, k) * Number(s.getPropertyValue('--veil-a'))})`; };
const dirOf = box => (box.parentElement.matches('[data-top]') ? -1 : 1);

// Esce continuando alla velocità del dito e accelerando; lo sfondo si schiarisce insieme.
export const sheetOut = (box, { from = 0, speed = 0 } = {}) => new Promise(done => {
  const end = box.offsetHeight + 20, { ms, ease } = fling(end - from, speed);
  box.style.transition = `transform ${ms}ms ${ease}`;
  box.style.transform = `translateY(${end * dirOf(box)}px)`;
  box.parentElement.style.transition = `background-color ${ms}ms linear`;
  box.parentElement.style.backgroundColor = tint(box.parentElement, 0);
  setTimeout(done, ms + 10);
});

// La scheda missione (`.msx`) e le schermate delle tessere (`.tcard`) hanno la loro entrata e la loro uscita: `own` le gestisce.
export const createSheets = ({ root, own, sourceOf, grow }) => {
  let passing = false, leaving = null, source = null;

  // Chi sta sotto si riconosce dal `data-act`, così vale anche se intanto la pagina lo ha ridisegnato.
  const full = box => box.offsetHeight >= innerHeight - 1 && box.offsetWidth >= innerWidth - 1;
  const ordered = () => [...root.querySelectorAll('.veil')].sort((a, b) => (Number(getComputedStyle(a).zIndex) || 0) - (Number(getComputedStyle(b).zIndex) || 0));
  let below = new Set();
  const stack = () => {
    const veils = ordered().filter(v => v.firstElementChild && v.dataset.act !== leaving), over = veils.at(-1), now = new Set();
    for (const veil of veils) {
      const box = veil.firstElementChild, key = veil.dataset.act;
      const under = veil !== over && !veil.matches('[data-top]') && !full(box) && !full(over.firstElementChild);
      if (under) now.add(key);
      veil.classList.toggle('under', under);
      veil.inert = under;
      if (under === below.has(key) || !motionOk()) continue;
      const down = { transform: 'translateY(105%)' }, up = { transform: 'none' };
      box.animate(under ? [up, down] : [down, up], { duration: under ? 240 : 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      veil.animate(under ? [{ backgroundColor: tint(veil, 1) }, { backgroundColor: tint(veil, 0) }] : [{ backgroundColor: tint(veil, 0) }, { backgroundColor: tint(veil, 1) }], { duration: 240 });
    }
    below = now;
  };

  const close = (veil, motion) => {
    const box = veil.firstElementChild, act = veil.dataset.act;
    if (box.matches('.msx, .tcard')) { own(motion, box); return; }
    if (leaving) return;
    leaving = act;
    stack();
    // Se intanto la pagina si è ridisegnata si chiude il foglio che ha preso il suo posto.
    (motionOk() ? sheetOut(box, motion) : Promise.resolve()).then(() => {
      leaving = null;
      passing = true;
      try { root.querySelector(`.veil[data-act="${act}"]`)?.click(); } finally { passing = false; }
    });
  };
  const top = () => ordered().at(-1) || null;

  // X e tocco fuori: stessa uscita del trascinamento.
  root.addEventListener('click', e => {
    if (passing) return;
    const el = e.target.closest('[data-act]'), veil = el?.closest('.veil');
    if (!veil) { source = el ? sourceOf(el) : null; return; }
    if (el.dataset.act !== veil.dataset.act || el.matches('a')) { source = sourceOf(el); return; }
    if (e.target.closest('[data-stop]') && !e.target.closest('.iconbtn')) return;
    e.preventDefault();
    e.stopPropagation();
    close(veil);
  }, true);

  // Entrata: cresce dalla cosa toccata se sta nel suo spazio, altrimenti sale. Solo quando compare, non a ogni ridisegno.
  let open = new Set();
  new MutationObserver(() => {
    const now = new Set();
    for (const veil of root.querySelectorAll('.veil')) {
      const box = veil.firstElementChild, key = veil.dataset.act;
      now.add(key);
      if (open.has(key) || !box || box.matches('.msx, .plus, .tcard') || !motionOk()) continue;
      const b = box.getBoundingClientRect();
      if (veil.dataset.fly) continue;
      if (veil.matches('[data-top]')) box.animate([{ transform: 'translateY(-100%)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      else if (source && source.top >= b.top && source.bottom <= b.bottom) grow(box, source);
      else box.animate([{ transform: wide() ? 'translateY(24px)' : 'translateY(100%)' }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      veil.animate([{ backgroundColor: tint(veil, 0) }, {}], { duration: 240 });
    }
    open = now;
    stack();
  }).observe(root, { childList: true, subtree: true });

  let drag = null;
  root.addEventListener('touchstart', e => {
    const veil = e.target.closest('.veil'), box = veil?.firstElementChild;
    if (!box || !box.contains(e.target) || e.touches.length !== 1 || wide() || leaving) return;
    const dir = dirOf(box), sc = box.querySelector('.mescroll');
    if (e.target.closest(HOLD) || (dir > 0 ? box.scrollTop > 0 : !e.target.closest('.mebar') && sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1)) return;
    drag = { veil, box, dir, y: e.touches[0].clientY, x: e.touches[0].clientX, t: e.timeStamp, dy: 0, on: false, pts: [], past: false };
  }, { passive: true });
  root.addEventListener('touchmove', e => {
    if (!drag) return;
    const dy = (e.touches[0].clientY - drag.y) * drag.dir, dx = e.touches[0].clientX - drag.x;
    if (!drag.on) {
      if (dy < -4 || Math.abs(dx) > Math.max(10, dy)) { drag = null; return; }
      if (dy < 8) return;
      drag.on = true;
      drag.box.style.transition = 'none';
    }
    e.preventDefault();
    drag.dy = Math.max(0, dy);
    // Oltre questo punto lasciando la scheda si chiude: uno scatto quando lo passi, uno quando torni indietro.
    const past = drag.dy > DRAG_CLOSE;
    if (past !== drag.past) { drag.past = past; haptic('tick'); }
    drag.pts = [...drag.pts.slice(-9), { y: drag.dy, t: e.timeStamp }];
    drag.box.style.transform = `translateY(${drag.dy * drag.dir}px)`;
    if (drag.box.matches('.msx, .tcard')) drag.box.style.borderRadius = `${Math.min(28, drag.dy / 4)}px ${Math.min(28, drag.dy / 4)}px 0 0`;
    if (drag.dir < 0) drag.box.style.borderRadius = `0 0 ${Math.min(28, drag.dy / 3)}px ${Math.min(28, drag.dy / 3)}px`;
    drag.veil.style.backgroundColor = tint(drag.veil, 1 - drag.dy / (drag.dir > 0 ? 400 : 700));
  }, { passive: false });
  const end = e => {
    if (!drag) return;
    const { veil, box, dy, on, t, pts } = drag;
    drag = null;
    if (!on) return;
    const fast = dy / Math.max(1, e.timeStamp - t) > 0.5;
    if (e.type !== 'touchcancel' && (dy > DRAG_CLOSE || (fast && dy > 30))) { haptic('soft'); close(veil, { from: dy, speed: speedOf(pts, e.timeStamp) }); return; }
    box.style.transition = box.parentElement.matches('[data-top]') ? 'transform .42s cubic-bezier(.3, 1.35, .5, 1), border-radius .3s' : 'transform .18s ease-out';
    box.style.transform = box.style.borderRadius = '';
    veil.style.backgroundColor = '';
  };
  root.addEventListener('touchend', end);
  root.addEventListener('touchcancel', end);

  document.addEventListener('keydown', e => { const veil = e.key === 'Escape' && top(); if (veil) close(veil); });
  return { close: act => { const veil = root.querySelector(`.veil[data-act="${act}"]`); if (veil) close(veil); } };
};
