// Righe trascinabili come su iOS (grill-me del 24/12): a sinistra Fatta, Sposta, Altro (fino in fondo: Fatta),
// a destra entra nella giornata di oggi (o ne esce). La riga si sposta, le caselle stanno in un vassoio accanto: il disegno delle righe non cambia.
import { haptic } from './native.js';

const ROWS = '.mrow[data-id], .arow[data-id], .srow[data-id], .lcard[data-id], .nwr[data-id], .tcrow[data-id]';
const CELL = 64;        // larghezza di una casella
const AXIS = 10;        // quanto muoversi prima di capire se si scorre la pagina o si trascina la riga
const FULL = 0.6;       // parte della riga da superare perché valga Fatta
const START = 88;       // quanto trascinare a destra perché la missione vada in oggi
const EDGE = 24;        // a destra non si parte dal bordo: lì l'iPhone torna indietro
const EASE = 'transform .24s cubic-bezier(.2, .9, .3, 1), width .24s cubic-bezier(.2, .9, .3, 1)';

const svg = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
const ICON = {
  close: svg('<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  move: svg('<path d="M4 12h14M12.5 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  fix: svg('<path d="M4 20l1-4.6L15.6 4.8a1.6 1.6 0 0 1 2.3 0l1.3 1.3a1.6 1.6 0 0 1 0 2.3L8.6 19Z"/>'),
  more: svg('<circle cx="5" cy="12" r="2.2"/><circle cx="12" cy="12" r="2.2"/><circle cx="19" cy="12" r="2.2"/>'),
  reopen: svg('<path d="M9 5 4.5 9.5 9 14M5 9.5h9a5 5 0 0 1 0 10h-3" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>'),
  pickin: svg('<path d="M12 1.5 21.1 6.75v10.5L12 22.5 2.9 17.25V6.75Z"/><path d="M12 7.8v8.4M7.8 12h8.4" fill="none" stroke="var(--k)" stroke-width="2.6" stroke-linecap="round"/>'),
  unpick: svg('<path d="M12 1.5 21.1 6.75v10.5L12 22.5 2.9 17.25V6.75Z"/><path d="M7.8 12h8.4" fill="none" stroke="var(--k)" stroke-width="2.6" stroke-linecap="round"/>')
};

export const createSwipe = ({ root, actionsFor, optionsFor, act, label, canSwipe, onIdle }) => {
  let s = null; // { row, tray, side, acts, dx, open, w }

  // Finché una riga è spostata la pagina non si ridisegna (onIdle lo fa dopo).
  const busy = () => !!s && (s.on || s.open);

  const clean = x => {
    x.tray?.remove();
    x.row.style.transition = x.row.style.transform = '';
    x.row.classList.remove('sw-row');
    if (!s) document.documentElement.classList.remove('sw-on');
  };
  const close = (animate = true) => {
    const x = s;
    if (!x) return;
    s = null;
    if (!animate || !x.row.isConnected) clean(x);
    else {
      x.row.style.transition = EASE;
      x.row.style.transform = '';
      if (x.tray) { x.tray.style.transition = EASE; x.tray.style.width = '0px'; }
      setTimeout(() => clean(x), 250);
    }
    onIdle();
  };

  const place = (dx, animate = false) => {
    s.dx = dx;
    const tr = animate ? EASE : 'none';
    s.row.style.transition = s.tray.style.transition = tr;
    s.row.style.transform = `translate3d(${dx}px,0,0)`;
    s.tray.style.width = `${Math.max(0, Math.abs(dx) - 6)}px`;
  };

  const build = side => {
    const { row, acts } = s;
    const box = row.parentElement;
    if (getComputedStyle(box).position === 'static') box.style.position = 'relative';
    const tray = document.createElement('div');
    tray.className = `swtray ${side === 'left' ? 'sw-l' : 'sw-r'} ${[...row.classList, ...(row.querySelector('.tcdot')?.classList || [])].find(c => c.startsWith('fam-')) || ''}`;
    const names = side === 'left' ? acts.left : [acts.right];
    tray.innerHTML = names.map(n => `<button class="swc sw-${n}" data-sw="${n}" aria-label="${label(n)}">${ICON[n]}</button>`).join('');
    const top = row.offsetTop, h = row.offsetHeight;
    Object.assign(tray.style, { top: `${top}px`, height: `${h}px`, width: '0px' });
    if (side === 'left') tray.style.right = `${box.clientWidth - row.offsetLeft - row.offsetWidth}px`; else tray.style.left = `${row.offsetLeft}px`;
    box.appendChild(tray);
    row.classList.add('sw-row');
    document.documentElement.classList.add('sw-on');
    s.side = side; s.tray = tray; s.w = row.offsetWidth; s.span = names.length * CELL + 6;
  };

  // Sposta si apre lì dov'è (Pol, 24/12): la casella gialla si allarga e diventa le sue scelte, senza altre pagine.
  const expand = () => {
    const x = s, opts = optionsFor(x.id);
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    x.acts = { left: opts.map(o => o.name), full: null, right: null };
    x.span = Math.min(opts.reduce((n, o) => n + o.width, 0) + 6, x.w);
    x.tray.classList.add('sw-grow');
    haptic('soft');
    place(-x.span, !still);
    setTimeout(() => {
      if (s !== x) return;
      x.tray.innerHTML = opts.map(o => `<button class="swc sw-move sw-opt" data-sw="${o.name}" style="flex-grow:${o.width}" aria-label="${o.label}">${o.html}</button>`).join('');
      x.tray.classList.remove('sw-grow');
    }, still ? 0 : 150);
  };

  // Lasciata oltre la soglia la riga fa come a destra, che per Pol è perfetta: lo scatto secco c'è già stato, qui
  // solo un tocco leggero. Il "fatto" di iOS (un doppio colpo) resta per Fatta toccata nella casella.
  const fire = (name, { row, id }, swiped = false) => {
    if (name === 'move') { expand(); return; }
    haptic(name === 'close' && !swiped ? 'done' : 'tap');
    close(['pick', 'more', 'pickin', 'unpick'].includes(name));
    act(name, id, row);
  };

  const onMove = e => {
    if (!s || !s.finger) return;
    // Una riga dell'Agenda presa con la pressione lunga si trascina sulle colonne, non di lato (ui/app.js).
    if (!s.on && document.documentElement.classList.contains('agdragging')) { s.finger = false; if (!s.open) s = null; return; }
    const p = e.touches[0], mx = p.clientX - s.x, my = p.clientY - s.y;
    if (!s.on) {
      if (Math.abs(mx) < AXIS && Math.abs(my) < AXIS) return;
      const side = mx < 0 ? 'left' : 'right';
      const ok = Math.abs(mx) > Math.abs(my) * 1.2 && (s.open || (side === 'left' ? s.acts.left.length : s.acts.right && s.x > EDGE));
      if (!ok) { detach(); if (s.open) s.finger = false; else s = null; return; }
      if (!s.open) build(side);
      s.on = true;
      s.x0 = mx;
    }
    e.preventDefault();
    let dx = s.base + mx - s.x0;
    // Vibrazione alle soglie, come la Mail di iOS: uno scatto secco quando lasciando partirebbe Fatta (o la missione
    // entrerebbe in oggi), uno leggero tornando indietro. Lo scatto "tutte le caselle" solo dove Fatta non c'è e la riga
    // fa da elastico: con Fatta le due soglie cadono a 14 px e sul dito sarebbero un doppio ronzio (misurato il 25/12).
    if (s.side === 'left') {
      dx = Math.min(0, dx);
      if (!s.acts.full && dx < -s.span) dx = -s.span + (dx + s.span) * 0.25; // niente Fatta: elastico
      // Margine sulla soglia: accesa al 60%, si spegne solo sotto il 52%. Col dito che trema lì sopra lo scatto
      // si accendeva e spegneva di continuo (Pol, 25/12: "troppo ronzante").
      const was = s.tray.classList.contains('sw-full');
      const full = !!s.acts.full && -dx > s.w * (was ? FULL - 0.08 : FULL), all = -dx >= s.span;
      if (full !== was) haptic(full ? 'rigid' : 'tick');
      else if (all !== !!s.all && !s.acts.full) haptic('tick');
      s.all = all;
      s.tray.classList.toggle('sw-full', full);
    } else {
      dx = Math.max(0, dx);
      if (dx > START) dx = START + (dx - START) * 0.35;
      const armed = dx >= START;
      if (armed !== s.tray.classList.contains('sw-armed')) haptic(armed ? 'rigid' : 'tick');
      s.tray.classList.toggle('sw-armed', armed);
    }
    s.v = p.clientX - s.lastX; s.lastX = p.clientX;
    place(dx);
  };

  const onEnd = e => {
    detach();
    if (!s) return;
    s.finger = false;
    if (!s.on) { if (!s.open) s = null; return; }
    s.on = false;
    if (e.type === 'touchcancel') { close(); return; }
    if (s.side === 'right') {
      if (s.dx >= START) fire(s.acts.right, s, true); else close();
      return;
    }
    if (s.tray.classList.contains('sw-full')) {
      const x = s;
      s.on = true; // resta occupata finché la riga non è uscita
      place(-x.w - 20, true);
      setTimeout(() => { if (s === x) fire('close', x, true); }, 190);
      return;
    }
    const open = s.v < -2 || (s.v <= 2 && -s.dx > s.span * 0.45);
    if (!open) { close(); return; }
    s.open = true;
    if (s.acts.full || !s.all) haptic('soft'); // le caselle si assestano (senza ripetere lo scatto dell'elastico)
    place(-s.span, true);
  };

  // I movimenti si ascoltano sul punto toccato: arrivano anche se la pagina intorno cambia.
  let target = null;
  const attach = t => { target = t; t.addEventListener('touchmove', onMove, { passive: false }); t.addEventListener('touchend', onEnd); t.addEventListener('touchcancel', onEnd); };
  const detach = () => { if (!target) return; target.removeEventListener('touchmove', onMove); target.removeEventListener('touchend', onEnd); target.removeEventListener('touchcancel', onEnd); target = null; };

  let swallow = false;
  root.addEventListener('touchstart', e => {
    swallow = false;
    if (s && !s.open) return;
    if (s && e.target.closest('.swtray') === s.tray) return;
    const row = e.target.closest(ROWS);
    if (s && row !== s.row) { close(); swallow = true; return; }
    if (e.touches.length !== 1 || !row || (!s && !canSwipe(row))) return;
    const p = e.touches[0];
    if (!s) s = { row, id: row.dataset.id, acts: actionsFor(row), open: false, dx: 0 };
    Object.assign(s, { x: p.clientX, y: p.clientY, lastX: p.clientX, base: s.open ? s.dx : 0, on: false, finger: true, v: 0 });
    haptic('prep');
    attach(e.target);
  }, { passive: true });

  // Con le caselle aperte un tocco sulla casella la usa; un tocco altrove chiude e basta.
  root.addEventListener('click', e => {
    const cell = e.target.closest('.swtray [data-sw]');
    if (cell && s) { e.preventDefault(); e.stopPropagation(); fire(cell.dataset.sw, s); return; }
    if (swallow || s?.open) { swallow = false; e.preventDefault(); e.stopPropagation(); close(); }
  }, true);
  addEventListener('scroll', () => { if (s?.open && !s.on) close(); }, { passive: true });

  // Una volta sola: la riga scivola, mostra le caselle e torna a posto.
  const hint = row => {
    if (s || !row || !canSwipe(row)) return false;
    const acts = actionsFor(row);
    if (!acts.left.length) return false;
    s = { row, id: row.dataset.id, acts, dx: 0, open: false };
    build('left');
    s.on = true;
    const x = s;
    requestAnimationFrame(() => requestAnimationFrame(() => { if (s === x) place(-x.span, true); }));
    setTimeout(() => { if (s === x) close(); }, 1300);
    return true;
  };

  return { busy, close, hint };
};
