// Il passaggio tra settimana e pile dell'Agenda (Pol, 28/12): ogni tessera scivola dal suo posto in una vista a quello
// nell'altra. Si misurano le due viste e si muovono delle copie; la vista vera compare quando sono arrivate.
const LONG = 340, EASE = 'cubic-bezier(.3,1,.4,1)';

// Dove stanno colonne e tessere adesso (solo i giorni vicini a `day`).
export const snapAgenda = (box, days) => {
  const o = {}, a = box.getBoundingClientRect();
  for (const c of box.querySelectorAll('[data-box]')) {
    const day = c.dataset.box;
    if (!days.has(day)) continue;
    const r = c.getBoundingClientRect(), tiles = {};
    for (const e of c.querySelectorAll('[data-key]')) {
      const q = e.getBoundingClientRect(), s = getComputedStyle(e);
      tiles[e.dataset.key] = { l: q.left - r.left, t: q.top - r.top, w: q.width, h: q.height, rad: s.borderRadius, bg: s.backgroundColor, op: s.opacity, ink: s.color, html: e.innerHTML };
    }
    o[day] = { l: r.left - a.left, t: r.top - a.top, w: r.width, h: r.height, rad: getComputedStyle(c).borderRadius, tiles };
  }
  return { cols: o, width: a.width };
};

const px = q => ({ left: `${q.l}px`, top: `${q.t}px`, width: `${q.w}px`, height: `${q.h}px`, borderRadius: q.rad });
const copy = (cls, kids = '') => { const e = document.createElement('div'); e.className = cls; e.innerHTML = kids; return e; };

// `open`: dalla settimana alle pile. Ritorna una promessa che si chiude a movimento finito.
export const morphAgenda = (box, from, to, open) => {
  const opt = { duration: LONG, easing: EASE, fill: 'both' }, ghosts = [], W = to.width;
  const seen = q => q && q.l < W && q.l + q.w > 0;
  // Chi in una delle due viste non c'è entra (o esce) dal lato in cui si trova.
  const side = q => ({ ...q, l: q.l + q.w / 2 < W / 2 ? -q.w - 20 : W + 20 });
  for (const day of new Set([...Object.keys(from.cols), ...Object.keys(to.cols)])) {
    const a0 = from.cols[day], b0 = to.cols[day];
    if (!seen(a0) && !seen(b0)) continue;
    const a = a0 || side(b0), b = b0 || side(a0), g = copy('gvghost');
    for (const k of new Set([...Object.keys(a.tiles), ...Object.keys(b.tiles)])) {
      const p = a.tiles[k], q = b.tiles[k], big = open ? q : p, small = open ? p : q;
      const e = copy('', `${small ? `<span class="gvg1">${small.html}</span>` : ''}${big ? `<span class="gvp gvg2" style="width:${big.w}px;height:${big.h}px;color:${big.ink}">${big.html}</span>` : ''}`);
      const f = p || { ...q, op: 0 }, z = q || { ...p, op: 0 };
      e.animate([{ ...px(f), backgroundColor: f.bg, opacity: f.op }, { ...px(z), backgroundColor: z.bg, opacity: z.op }], opt);
      e.querySelector('.gvg1')?.animate({ opacity: open ? [1, 0, 0] : [0, 0, 1] }, opt);
      e.querySelector('.gvg2')?.animate({ opacity: open ? [0, 0, 1] : [1, 0, 0] }, opt);
      g.append(e);
    }
    ghosts.push([g, g.animate([px(a), px(b)], opt)]);
  }
  box.classList.add('gvmoving');
  box.append(...ghosts.map(([g]) => g));
  for (const e of box.querySelectorAll('.gvdh, .gvax')) e.animate({ opacity: [0, 1] }, { duration: 260 });
  return Promise.allSettled(ghosts.map(([, an]) => an.finished)).then(() => { for (const [g] of ghosts) g.remove(); box.classList.remove('gvmoving'); });
};
