// Il Lad salta (Pol, 25/12/2026): toccandolo si accuccia, salta al centro dello schermo, atterra, e mentre il
// foglio sale dal basso rimbalza al suo posto lì dentro. Il volo è una copia: `onLand` apre il foglio, `seat` dà il
// posto d'arrivo. Tutto in meno di un secondo.
const BIG = 168, CROUCH = 80, UP = 150, DOWN = 210, REST = 90, HOP = 320;
const GO = CROUCH + UP + DOWN;

let flying = false;
export const ladFlying = () => flying;

// Il posto d'arrivo quando il foglio avrà finito di salire: adesso è ancora in movimento.
const seatRect = el => {
  const box = el.closest('.msheet'), b = box.getBoundingClientRect(), r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top - b.top + (innerHeight - b.height) + r.height / 2, w: r.width };
};

export const ladJump = (from, { onLand, seat }) => {
  if (flying) return;
  flying = true;
  const a = from.getBoundingClientRect(), x0 = a.left + a.width / 2, y0 = a.top + a.height / 2, s0 = a.width / BIG;
  const cx = innerWidth / 2, cy = innerHeight / 2, apex = Math.max(BIG / 2, Math.min(y0, cy) - 70);
  // Due strati: quello fuori va da una parte all'altra, quello dentro sale, cade e si schiaccia.
  const out = document.createElement('div'), svg = from.cloneNode(true);
  out.className = 'ladfly';
  svg.setAttribute('class', 'lad');
  svg.setAttribute('width', BIG); svg.setAttribute('height', BIG);
  out.append(svg);
  document.body.append(out);
  from.style.visibility = 'hidden';
  let end = null;
  const at = (y, sx, sy = sx) => `translateY(${y}px) scale(${sx}, ${sy})`;
  const done = () => {
    flying = false;
    out.remove();
    from.style.visibility = '';
    if (end) end.style.visibility = '';
  };
  const total = GO + REST, k = ms => ms / total;
  out.animate([{ transform: `translateX(${x0}px)`, offset: 0 }, { transform: `translateX(${x0}px)`, offset: k(CROUCH) }, { transform: `translateX(${cx}px)`, offset: k(GO) }, { transform: `translateX(${cx}px)`, offset: 1 }], { duration: total, fill: 'forwards' });
  const mid = s0 + (1 - s0) * .45;
  svg.animate([
    { transform: at(y0, s0), offset: 0, easing: 'ease-out' },
    { transform: at(y0 + a.height * .1, s0 * 1.14, s0 * .78), offset: k(CROUCH), easing: 'cubic-bezier(.2, .7, .4, 1)' },
    { transform: at(apex, mid * .94, mid * 1.1), offset: k(CROUCH + UP), easing: 'cubic-bezier(.6, 0, .9, .5)' },
    { transform: at(cy, 1.12, .84), offset: k(GO), easing: 'ease-out' },
    { transform: at(cy, 1), offset: 1 }
  ], { duration: total, fill: 'forwards' });
  setTimeout(() => {
    if (onLand() === false) { done(); return; }
    end = seat();
    if (end) end.style.visibility = 'hidden';
    setTimeout(() => {
      const el = seat();
      if (!el) { done(); return; }
      if (end !== el) { end = el; end.style.visibility = 'hidden'; }
      const s = seatRect(el), k1 = s.w / BIG, top = Math.min(s.y, cy) - 34;
      out.animate([{ transform: `translateX(${cx}px)` }, { transform: `translateX(${s.x}px)` }], { duration: HOP, fill: 'forwards' });
      svg.animate([
        { transform: at(cy, 1), easing: 'cubic-bezier(.2, .7, .4, 1)' },
        { transform: at(top, k1 * 1.05, k1 * 1.18), offset: .68, easing: 'ease-in' },
        { transform: at(s.y + 2, k1 * 1.1, k1 * .86), offset: .88, easing: 'ease-out' },
        { transform: at(s.y, k1) }
      ], { duration: HOP, fill: 'forwards' });
      setTimeout(done, HOP);
    }, REST);
  }, GO);
};
