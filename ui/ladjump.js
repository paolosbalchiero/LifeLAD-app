// Il Lad si tira giù il Personaggio (Pol, 25/12/2026): toccandolo si accuccia, salta in alto al centro, afferra il
// bordo del foglio e scende dritto. Resta sul bordo in basso, e da lì lo si ributta su. Non copre mai la pagina:
// in alto c'è spazio vuoto e scendendo sta dentro il foglio. Il foglio è già disegnato prima di partire (`open`).
// La discesa è una molla sola per foglio, Lad e pancia: parte da fermo, passa un po' oltre e torna. Più va veloce,
// più il bordo si incurva dove lui tira (`.mebelly`) e più lui si allunga. Si muovono solo trasformazioni.
const CROUCH = 90, UP = 300, FALL = 680, TOTAL = CROUCH + UP + FALL, G = CROUCH + UP;
const DAMP = .76, SPEED = 11.5, STEPS = 34, BELLY = 64;

// Dove sta la molla (0 in alto, 1 arrivata) e quanto corre (1 = massimo).
export const spring = ms => {
  const s = ms / 1000, w = SPEED * Math.sqrt(1 - DAMP * DAMP), k = DAMP * SPEED, e = Math.exp(-k * s);
  return { p: 1 - e * (Math.cos(w * s) + k / w * Math.sin(w * s)), v: SPEED * SPEED / w * e * Math.sin(w * s) / PEAK };
};
const PEAK = (() => {
  const w = SPEED * Math.sqrt(1 - DAMP * DAMP), k = DAMP * SPEED, t = Math.atan2(w, k) / w;
  return SPEED * SPEED / w * Math.exp(-k * t) * Math.sin(w * t);
})();

let flying = false;
export const ladFlying = () => flying;

export const ladJump = (from, { open, seat }) => {
  if (flying) return;
  const a = from.getBoundingClientRect(), x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
  open();
  const end = seat(), box = end?.closest('.msheet');
  if (!box) return;
  flying = true;
  const veil = box.parentElement;
  veil.dataset.fly = '1'; // l'entrata la fa il Lad, non ui/sheets.js
  const b = box.getBoundingClientRect(), r = end.getBoundingClientRect(), H = b.bottom + BELLY;
  const x1 = r.left + r.width / 2, y1 = r.top + r.height / 2, s0 = a.width / r.width, safe = Math.max(0, parseFloat(getComputedStyle(box.querySelector('.mescroll')).paddingTop) - 14), top = Math.max(safe + a.height * .45, y0 - 64);
  const catchAt = top - y1; // quanto è su il foglio quando il Lad ne prende il bordo
  const out = document.createElement('div'), belly = document.createElement('div'), svg = from.cloneNode(true);
  out.className = 'ladfly';
  belly.className = 'mebelly';
  belly.style.cssText = `top:${b.bottom - 1}px;left:${b.left}px;width:${b.width}px;height:${BELLY}px`;
  svg.setAttribute('class', 'lad');
  svg.setAttribute('width', r.width); svg.setAttribute('height', r.height);
  svg.style.margin = `${-r.height / 2}px 0 0 ${-r.width / 2}px`;
  out.append(svg);
  veil.append(belly);
  document.body.append(out);
  from.style.visibility = end.style.visibility = 'hidden';
  const opt = { duration: TOTAL, fill: 'both' }, y = (px, sx, sy = sx) => `translateY(${px}px) scale(${sx}, ${sy})`, sheet = px => `translateY(${px}px)`, sag = (px, k) => `translateY(${px}px) scaleY(${k})`;
  const fall = Array.from({ length: STEPS + 1 }, (_, i) => {
    const last = i === STEPS, { p, v } = last ? { p: 1, v: 0 } : spring(i / STEPS * FALL), pull = Math.max(0, v), s = s0 + (1 - s0) * Math.min(1, p), at = catchAt * (1 - p);
    return { offset: last ? 1 : (G + i / STEPS * FALL) / TOTAL, box: sheet(at), belly: sag(at, pull), lad: y(y1 + at + pull * BELLY * .8, s * (1 - .1 * v), s * (1 + .16 * v)) };
  });
  const steps = k => fall.map(f => ({ offset: f.offset, transform: f[k] }));
  const hop = CROUCH / TOTAL, up = 'cubic-bezier(.2, .7, .35, 1)';
  const grab = box.querySelector('.grab');
  const runs = [
    grab.animate([{ opacity: 0 }, { opacity: 0, offset: .8 }, { opacity: 1 }], opt),
    box.animate([{ transform: sheet(-H), offset: 0 }, { transform: sheet(-H), offset: hop, easing: up }, ...steps('box')], opt),
    belly.animate([{ transform: sag(-H, 0), offset: 0 }, { transform: sag(-H, 0), offset: hop, easing: up }, ...steps('belly')], opt),
    // Tutto il lato si fa nel salto: da quando prende il bordo la discesa è dritta.
    out.animate([{ transform: `translateX(${x0}px)`, offset: 0 }, { transform: `translateX(${x0}px)`, offset: hop, easing: 'cubic-bezier(.35, 0, .4, 1)' }, { transform: `translateX(${x1}px)`, offset: G / TOTAL }, { transform: `translateX(${x1}px)`, offset: 1 }], opt),
    svg.animate([{ transform: y(y0, s0), offset: 0, easing: 'ease-in-out' }, { transform: y(y0 + a.height * .1, s0 * 1.12, s0 * .8), offset: hop, easing: up }, ...steps('lad')], opt),
    veil.animate([{ backgroundColor: 'transparent' }, { backgroundColor: 'transparent', offset: .3 }, {}], { duration: G + 380 })
  ];
  setTimeout(() => {
    flying = false;
    from.style.visibility = '';
    const now = seat();
    for (const el of [end, now]) if (el) el.style.visibility = '';
    out.remove();
    belly.remove();
    runs.forEach(x => x.cancel());
  }, TOTAL);
};
