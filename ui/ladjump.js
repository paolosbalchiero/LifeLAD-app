// Il Lad si tira giù il Personaggio (Pol, 25/12/2026): toccandolo si accuccia, fa un balzetto in alto, afferra il
// bordo del foglio e ci si butta giù. Resta sul bordo in basso, e da lì lo si ributta su. Non copre mai la pagina:
// in alto c'è spazio vuoto e scendendo sta dentro il foglio. Il foglio è già disegnato prima di partire (`open`),
// così durante il volo si muovono solo due strati.
const CROUCH = 70, UP = 150, FALL = 330, BOUNCE = 170, TOTAL = CROUCH + UP + FALL + BOUNCE;
const at = ms => ms / TOTAL;
const PULL = 'cubic-bezier(.45, 0, .75, .65)';

let flying = false;
export const ladFlying = () => flying;

export const ladJump = (from, { open, seat }) => {
  if (flying) return;
  const a = from.getBoundingClientRect(), x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
  open();
  const end = seat(), box = end?.closest('.msheet');
  if (!box) return;
  flying = true;
  box.parentElement.dataset.fly = '1'; // l'entrata la fa il Lad, non ui/sheets.js
  const b = box.getBoundingClientRect(), r = end.getBoundingClientRect(), H = b.bottom;
  const x1 = r.left + r.width / 2, y1 = r.top + r.height / 2, s0 = a.width / r.width, top = Math.max(a.height * .55, y0 - 44);
  const catchAt = top - y1; // quanto è su il foglio quando il Lad ne prende il bordo
  const out = document.createElement('div'), svg = from.cloneNode(true);
  out.className = 'ladfly';
  svg.setAttribute('class', 'lad');
  svg.setAttribute('width', r.width); svg.setAttribute('height', r.height);
  svg.style.margin = `${-r.height / 2}px 0 0 ${-r.width / 2}px`;
  out.append(svg);
  document.body.append(out);
  from.style.visibility = end.style.visibility = 'hidden';
  const opt = { duration: TOTAL, fill: 'both' }, y = (px, sx, sy = sx) => `translateY(${px}px) scale(${sx}, ${sy})`, sheet = px => `translateY(${px}px)`;
  const G = CROUCH + UP, L = G + FALL;
  const runs = [
    box.animate([
      { transform: sheet(-H), offset: 0 }, { transform: sheet(-H), offset: at(CROUCH + UP * .35), easing: 'ease-out' },
      { transform: sheet(catchAt), offset: at(G), easing: PULL }, { transform: sheet(0), offset: at(L), easing: 'ease-out' },
      { transform: sheet(-12), offset: at(L + BOUNCE * .45), easing: 'ease-in' }, { transform: sheet(0), offset: 1 }], opt),
    out.animate([
      { transform: `translateX(${x0}px)`, offset: 0 }, { transform: `translateX(${x0}px)`, offset: at(G), easing: 'ease-in-out' },
      { transform: `translateX(${x1}px)`, offset: at(L) }, { transform: `translateX(${x1}px)`, offset: 1 }], opt),
    svg.animate([
      { transform: y(y0, s0), offset: 0, easing: 'ease-out' },
      { transform: y(y0 + a.height * .1, s0 * 1.14, s0 * .78), offset: at(CROUCH), easing: 'cubic-bezier(.2, .7, .4, 1)' },
      { transform: y(top, s0 * .94, s0 * 1.1), offset: at(G), easing: PULL },
      { transform: y(y1, 1.12, .84), offset: at(L), easing: 'ease-out' },
      { transform: y(y1 - 12, .97, 1.06), offset: at(L + BOUNCE * .45), easing: 'ease-in' },
      { transform: y(y1, 1), offset: 1 }], opt),
    box.parentElement.animate([{ backgroundColor: 'rgb(0 0 0 / 0)' }, {}], { duration: L })
  ];
  setTimeout(() => {
    flying = false;
    from.style.visibility = '';
    const now = seat();
    for (const el of [end, now]) if (el) el.style.visibility = '';
    out.remove();
    runs.forEach(x => x.cancel());
  }, TOTAL);
};
