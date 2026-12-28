import { ACCESSORIES, LAD } from './art.js';

// Il Lad che reagisce (Pol, 28/12/2026): di base è neutro, si anima con quello che si apre e indossa qualcosa solo durante
// gli impegni (core/ladmood.js decide cosa). Ogni umore ha un peso da 0 a 1 mosso da una molla. La posa è la somma degli umori per il loro peso: a zero è il Lad neutro,
// quindi qualsiasi passaggio è continuo e ogni accessorio se ne va per la strada da cui è arrivato.
const TAU = Math.PI * 2, S = Math.sin, C = Math.cos, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const hx = (r, cx = 0, cy = 0) => 'M' + Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 180 * (60 * k - 90); return `${(cx + r * C(a)).toFixed(2)} ${(cy + r * S(a)).toFixed(2)}`; }).join('L') + 'Z';
const at = (x, y, s = 1, r = 0, sy = s) => `translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${r.toFixed(2)}) scale(${s.toFixed(3)} ${sy.toFixed(3)})`;
const about = (x, y, dx, dy, s, r = 0, sy = s) => `translate(${(x + dx).toFixed(2)} ${(y + dy).toFixed(2)}) rotate(${r.toFixed(2)}) scale(${s.toFixed(3)} ${sy.toFixed(3)}) translate(${-x} ${-y})`;
const Z = '<path d="M-3 -3.4H3L-3 3.4H3" fill="none" stroke="var(--making-mark)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>';
const smooth = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };
// add: parti dell'accessorio; pose(t, k, a): t secondi, k vivacità (cala dopo qualche secondo), a argomento (es. energia 1-5)
//  → r gira, x/y sposta, sx/sy schiaccia, ex/ey sguardo, eo palpebre (−1 chiuse), m bocca. put(t, w, k): trasformazioni delle parti.
export const MOODS = {
  sonno: { parts: [Z, Z, Z], steady: true,
    pose: t => ({ r: -7 + 1.5 * S(t * 1.3), y: 2 + .8 * S(t * 1.3), sx: .02 * S(t * 1.3), sy: -.035 + .035 * S(t * 1.3), eo: -.9, m: -.25 + .3 * S(t * 1.3) }),
    put: (t, w) => [0, 1, 2].map(i => { const p = (t / 3 + i / 3) % 1; return [at(41 + 11 * p + 1.6 * S(p * 9), 13 - 21 * p, w * (.45 + .75 * p), 8 * S(p * 7)), w * S(Math.PI * p)]; }) },
  energia: { parts: ['<path d="M1.6 -9L-5.6 1.2H-.8L-1.8 9L6 -2.4H.8Z" fill="var(--musica-mark)"/>'],
    pose: (t, k, a = 4) => { const e = (a - 1) / 4, j = Math.abs(S(t * (2 + 4 * e))); return { y: 4 * (1 - e) - 6.5 * e * j * k, sy: -.09 * (1 - e) + (e * .09 * j - .03 * e) * k, sx: .05 * (1 - e) - .05 * e * j * k, r: (1 - e) * 5 * S(t * .9), eo: -.62 * (1 - e) + .18 * e, m: .25 * e }; },
    put: (t, w, k, a = 4) => { const e = (a - 1) / 4; return [[at(47, 8 + 4 * (1 - e), w * (.55 + .5 * e) * (1 + .14 * e * S(t * 9) * k), 8 * S(t * 3) * k), w * (.45 + .55 * e)]]; } },
  allenamento: { parts: ['<g fill="var(--cura-mark)"><rect x="-25" y="-1.3" width="50" height="2.6" rx="1.3"/><rect x="-23" y="-7.5" width="5" height="15" rx="2"/><rect x="-28" y="-5" width="4" height="10" rx="1.8"/><rect x="18" y="-7.5" width="5" height="15" rx="2"/><rect x="24" y="-5" width="4" height="10" rx="1.8"/></g>'],
    lift: t => smooth(.5 + .75 * S(t * 3)),
    pose(t, k) { const l = this.lift(t); return { y: (2.5 * (1 - l) - 1.5 * l) * (.4 + .6 * k), sx: .05 * (1 - l), sy: -.07 * (1 - l) + .05 * l, eo: -.6 * S(Math.PI * l) - .1, m: .3 * l }; },
    put(t, w, k) { const l = this.lift(t); return [[at(26, 41 - (34 * l) + 26 * (1 - w), clamp(w, 0, 1.2), 2.5 * S(t * 6) * k), clamp(w * 2, 0, 1)]]; } },
  passi: { parts: ['<ellipse rx="4.4" ry="2.7" fill="var(--doveri-mark)"/>', '<ellipse rx="4.4" ry="2.7" fill="var(--doveri-mark)"/>'],
    pose: (t, k) => ({ r: 5.5 * S(t * 6) * k, y: -1.5 - 2 * Math.abs(S(t * 6)) * k, x: 1.2 * S(t * 6) * k, ex: 1.6 }),
    put: (t, w, k) => [0, 1].map(i => { const f = S(t * 6 + i * Math.PI); return [at(18.5 + 15 * i + 2.5 * C(t * 6 + i * Math.PI) * k, 47.5 - 4 * Math.max(0, f) * k - 6 * (1 - w), w, -10 * Math.max(0, f) * k), clamp(w * 1.6, 0, 1)]; }) },
  sole: { parts: [`<g fill="var(--shade)"><path d="${hx(8.2, 17.67, 24)}"/><path d="${hx(8.2, 34.33, 24)}"/><rect x="8" y="19.4" width="36" height="2.6" rx="1.3"/></g><path d="M13.5 24.5l4-4M30.2 24.5l4-4" stroke="#fff" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>`],
    pose: (t, k) => ({ r: 3 * S(t * 1.8) * k, y: -1 * k * Math.abs(S(t * 1.8)), m: .15 }),
    put: (t, w) => [[about(26, 24, 0, -26 * (1 - w), 1, 14 * (1 - w)), clamp(w * 2.2, 0, 1)]] },
  pioggia: { parts: ['<g><path d="M-23 0A23 17 0 0 1 23 0Q19 -4 15.3 0Q11.5 -4 7.6 0Q3.8 -4 0 0Q-3.8 -4 -7.6 0Q-11.5 -4 -15.3 0Q-19 -4 -23 0Z" fill="var(--sky)"/><rect x="-.9" y="-19.5" width="1.8" height="4" rx=".9" fill="var(--sky)"/></g>', ...Array(5).fill('<rect x="-.8" y="-2.4" width="1.6" height="4.8" rx=".8" fill="var(--sky)"/>')],
    pose: (t, k) => ({ y: 2.5 + .5 * S(t * 2), sy: -.04, ey: -1.6, ex: 1.2 * S(t * 1.1), m: -.2 }),
    put: (t, w, k) => [[at(26, 11 + 14 * (1 - w), clamp(w, 0, 1.1), 3 * S(t * 2) * k, clamp(w, 0, 1.1)), clamp(w * 2, 0, 1)], ...[-1, 8, 27, 46, 54].map((x, i) => { const p = (t * 1.3 + i * .37) % 1; return [at(x, -12 + 58 * p, w), (i > 0 && i < 4 && p > .1 ? 0 : 1) * clamp(w, 0, 1) * clamp(S(Math.PI * p) * 1.6, 0, 1)]; })] },
  giornata: { parts: Array(3).fill(`<path d="${hx(4.3)}" fill="var(--yellow)"/>`),
    pose: (t, k) => ({ ex: 1.7 * S(t * 3.4) * k, ey: -1.4, y: -1 * Math.abs(S(t * 5)) * k, m: .25 }),
    put: (t, w, k) => [0, 1, 2].map(i => { const a = t * 3.4 * (.35 + .65 * 1) + i * TAU / 3; return [at(26 + 20 * S(a) * w, 9 - 9 * C(a) * w - 3 * Math.abs(C(a)), clamp(w, 0, 1.2), a * 40), clamp(w * 1.6, 0, 1)]; }) },
  scadenze: { parts: [`<g><path d="M-6.5 -7.500l-3 2.600M6.5 -7.500l3 2.6" stroke="var(--yellow)" stroke-width="3" stroke-linecap="round"/><circle r="8.2" fill="var(--yellow)"/><circle r="5.6" fill="var(--eye, var(--background))"/></g>`, '<path d="M0 0V-4.2" stroke="var(--ladb, var(--ink))" stroke-width="1.8" stroke-linecap="round"/>', '<path d="M0 0H3" stroke="var(--ladb, var(--ink))" stroke-width="1.8" stroke-linecap="round"/>'],
    ring: t => (t % 2.2) < .8 ? S(t * 46) * S(Math.PI * (t % 2.2) / .8) : 0,
    pose(t, k) { const q = this.ring(t); return { ex: 2.3, ey: -1.3, y: -2.2 * Math.abs(q) * k, r: 2 + 1.2 * q * k, eo: .12, m: .1 + .35 * Math.abs(q) }; },
    put(t, w, k) { const q = 14 * this.ring(t) * k, s = clamp(w, 0, 1.2); return [[at(48, 7, s, q), clamp(w * 2, 0, 1)], [at(48, 7, s, q + t * 160), clamp(w * 2, 0, 1)], [at(48, 7, s, q + t * 22), clamp(w * 2, 0, 1)]]; } },
  nuvole: { parts: ['<path d="M-7.5 5H6.5a4.6 4.6 0 0 0 .5-9.2A6.6 6.6 0 0 0-5.6-2.6 3.9 3.9 0 0 0-7.5 5Z" fill="var(--sky)"/>'],
    pose: (t, k) => ({ ex: 1.8 * S(t * .9), ey: -1.9, r: 2.5 * S(t * .9) * k }),
    put: (t, w) => [[at(26 + 15 * S(t * .9), 2 - 8 * (1 - w), clamp(w, 0, 1.15)), clamp(w * 1.6, 0, 1)]] },
  cielo: { parts: [`<g fill="#FFB52E"><circle r="4.6"/>${Array.from({ length: 6 }, (_, i) => `<rect x="-.9" y="-9" width="1.8" height="2.8" rx=".9" transform="rotate(${i * 60})"/>`).join('')}</g>`, '<path d="M4.6 3.4A6.6 6.6 0 0 1-3.6-4.8 6.6 6.6 0 1 0 4.6 3.4Z" fill="var(--moon)"/>'],
    way: t => .5 + .5 * S(t * .9 - 1.2),
    pose(t) { const p = this.way(t); return { ex: -3 + 6 * p, ey: -1.8 * S(Math.PI * p), r: -4 + 8 * p }; },
    // Di giorno il sole, di notte la luna.
    put(t, w, k, moon) { const p = this.way(t), a = Math.PI * (1 - p), tr = r => at(26 + 29 * C(a), 17 - 21 * S(a) + 10 * (1 - w), clamp(w, 0, 1.2), r), o = clamp(w * 1.6, 0, 1); return [[tr(t * 40), moon ? 0 : o], [tr(12 * S(t)), moon ? o : 0]]; } },
  musica: { acc: 'musica', pose: (t, k) => ({ r: 7 * S(t * 5.2) * k, y: 1.2 * Math.abs(S(t * 5.2)) * k, eo: -.35 * k }), put: (t, w) => [[about(26, 25, 0, -22 * (1 - w), .9 + .1 * w, 0), clamp(w * 2, 0, 1)]] },
  making: { acc: 'making', pose: (t, k) => { const h = Math.pow(Math.abs(S(t * 3.4)), 6); return { y: 3 * h * k, sx: .05 * h * k, sy: -.11 * h * k, ey: 1 }; }, put: (t, w, k) => [[about(26, 20, 0, -26 * (1 - w) - 2.2 * Math.pow(Math.abs(S(t * 3.4 - .35)), 6) * k, 1, -18 * (1 - w)), clamp(w * 2, 0, 1)]] },
  doveri: { acc: 'doveri', pose: (t, k) => ({ r: -3 * S(t * 2.6) * k, eo: -.12, ey: .6 * k * Math.max(0, S(t * 2.6)) }), put: (t, w, k) => [[about(26, 39, 0, 0, clamp(w, 0, 1.15), 11 * S(t * 2.6) * k, clamp(w, 0, 1.3)), clamp(w * 2, 0, 1)]] },
  cura: { acc: 'cura', pose: (t, k) => ({ sy: .05 * S(t * 2.4) * k, sx: -.03 * S(t * 2.4) * k, ey: -1.2, m: .15 }), put: (t, w, k) => [[about(34.3, 15, 0, 0, clamp(w, 0, 1.3), 7 * S(t * 2.4) * k), clamp(w * 2, 0, 1)]] },
  persone: { acc: 'persone', pose: (t, k) => ({ r: 7 * S(t * 4) * k, m: .3 }), put: (t, w, k) => [[about(44, 36, 0, 0, clamp(w, 0, 1.3) * (1 + .22 * Math.max(0, S(t * 8)) * k), 0), clamp(w * 2, 0, 1)]] }
};
// `el` è uno solo per tutta la vita dell'app: si sposta di posto (testata, schermata aperta) senza ricominciare.
const EYE_FILL = { pronto: 'var(--eye, var(--background))', meta: 'var(--yellow)', ricercato: 'var(--red)' };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const createLad = (size = 78) => {
  const parts = m => m.acc ? [`<g fill="var(--${m.acc}-mark)">${ACCESSORIES[m.acc].over}</g>`] : m.parts;
  const keys = Object.keys(MOODS), onHead = k => !!MOODS[k].acc || k === 'sole';
  const group = k => parts(MOODS[k]).map(p => `<g data-p="${k}" opacity="0">${p}</g>`).join('');
  const tmp = document.createElement('div');
  tmp.innerHTML = `<svg class="lad" viewBox="-2 -2 56 56" role="img" aria-label="Lad"><g class="all"><g data-b><g class="body">${LAD.heads.map(d => `<path d="${d}"/>`).join('')}<circle data-m cx="26" cy="37" r="2.9"/><rect data-n x="22.6" y="36.2" width="6.8" height="1.9" rx=".95"/></g><g class="eyes"></g>${keys.filter(onHead).map(group).join('')}</g>${keys.filter(k => !onHead(k)).map(group).join('')}</g></svg>`;
  const el = tmp.firstChild, q = s => el.querySelector(s), body = q('[data-b]'), mouth = q('[data-m]'), line = q('[data-n]'), eyesBox = q('.eyes');
  const st = Object.fromEntries(keys.map(k => [k, { w: 0, v: 0, t: 0, arg: undefined, els: [...el.querySelectorAll(`[data-p="${k}"]`)] }]));
  let mood = null, rest = false, last = 0, raf = 0, face = null, mouthR = 2.9;
  const pose = p => {
    body.setAttribute('transform', `translate(${(26 + p.x).toFixed(2)} ${(34 + p.y).toFixed(2)}) rotate(${p.r.toFixed(2)}) scale(${(1 + p.sx).toFixed(3)} ${(1 + p.sy).toFixed(3)}) translate(-26 -34)`);
    mouth.setAttribute('r', (mouthR * clamp(1 + p.m, .5, 1.6)).toFixed(2));
    [...eyesBox.children].forEach((e, i) => { const cx = i ? 34.33 : 17.67; e.setAttribute('transform', `translate(${(cx + p.ex).toFixed(2)} ${(24 + p.ey).toFixed(2)}) scale(1 ${clamp(1 + p.eo, .1, 1.2).toFixed(3)}) translate(${-cx} -24)`); });
  };
  const draw = now => {
    const dt = clamp((now - last) / 1000, .001, .034), calm = still();
    last = now;
    const p = { r: 0, x: 0, y: 0, sx: 0, sy: 0, ex: 0, ey: 0, eo: 0, m: 0 };
    let busy = false;
    for (const k of keys) {
      const s = st[k], M = MOODS[k], goal = k === mood ? 1 : 0;
      if (!goal && s.w === 0) continue;
      if (calm) { s.w = goal; s.v = 0; s.t = .8; }
      else for (let i = 0; i < 2; i++) { const h = dt / 2; s.v += ((goal - s.w) * 150 - s.v * (goal ? 17 : 23)) * h; s.w += s.v * h; }
      if (!goal && s.w < .004) { s.w = s.v = 0; for (const e of s.els) e.setAttribute('opacity', 0); continue; }
      if (!calm) s.t += dt;
      // Dopo qualche secondo si calma; con `rest` (gli impegni, che durano ore) si ferma del tutto e non consuma.
      const live = M.steady ? 1 : rest && goal ? smooth(1 - (s.t - 6) / 2) : .3 + .7 * smooth(1 - (s.t - 6) / 2), o = M.pose(s.t, live, s.arg);
      if (!calm && !(goal && rest && live === 0 && Math.abs(1 - s.w) < .002)) busy = true;
      for (const f in o) p[f] += o[f] * s.w;
      M.put(s.t, s.w, live, s.arg).forEach(([tr, op], i) => { s.els[i].setAttribute('transform', tr); s.els[i].setAttribute('opacity', clamp(op, 0, 1).toFixed(3)); });
    }
    pose(p);
    raf = busy ? requestAnimationFrame(draw) : 0;
  };
  // Il gesto (saltello, sbadiglio…) sta nella classe solo finché dura: spostando il Lad non deve ripartire.
  let gesture = null;
  const play = anim => {
    clearTimeout(gesture);
    el.setAttribute('class', 'lad');
    void el.getBoundingClientRect();
    el.setAttribute('class', `lad ${anim}`);
    gesture = setTimeout(() => el.setAttribute('class', 'lad'), 2200);
  };
  const run = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(draw); } };
  const lad = {
    el,
    get mood() { return mood; },
    resting: () => !raf,
    play,
    size: n => { el.setAttribute('width', n); el.setAttribute('height', n); },
    // Lo stato della giornata si vede solo negli occhi e nella bocca, insieme a qualsiasi umore.
    state: (s, anim) => {
      if (s === face) return;
      face = s;
      eyesBox.innerHTML = LAD.eyes[{ pronto: 'open', meta: 'half', ricercato: 'wide' }[s]].map(d => `<path d="${d}"/>`).join('');
      eyesBox.style.fill = EYE_FILL[s];
      mouthR = s === 'ricercato' ? 3.4 : 2.9;
      mouth.style.display = s === 'meta' ? 'none' : '';
      line.style.display = s === 'meta' ? '' : 'none';
      play(anim);
      run();
    },
    set: (k, arg, calmly = false) => {
      k ||= null;
      if (k === mood && calmly === rest && (!k || st[k].arg === arg)) return;
      if (k && k !== mood && (st[k].w === 0 || st[k].t > 6)) st[k].t = 0;
      if (k) st[k].arg = arg;
      mood = k;
      rest = calmly;
      run();
    }
  };
  lad.size(size);
  return lad;
};
