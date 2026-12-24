// Un'icona per ogni Piccola cosa (review del 24/12, docs/design.md): piene, tagliate con una maschera, stesso peso delle icone dei contatti.
let uid = 0;
const line = (d, w = 2.2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const full = d => `<path d="${d}"/>`;
// Forma piena con dei tagli trasparenti: i tagli si scrivono in nero.
const cut = (shape, cuts) => { const id = `hi${++uid}`; return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><g fill="#000" color="#000">${cuts}</g></mask></defs><g mask="url(#${id})">${shape}</g>`; };

// Esagono con la punta in alto, come i contatti e il Lad.
const hexPts = (x, y, r) => Array.from({ length: 6 }, (_, k) => { const a = (Math.PI / 180) * (-90 + 60 * k); return `${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`; });
const hex = (x, y, r) => `<path d="M${hexPts(x, y, r).join('L')}Z" stroke="currentColor" stroke-width=".8" stroke-linejoin="round"/>`;
const hexHole = (x, y, r) => `<path d="M${hexPts(x, y, r).join('L')}Z"/>`;
// Un tratto di bordo esagonale, dal vertice a al vertice b: non si chiude mai, così il centro resta attaccato.
const rim = (x, y, r, a, b, w = 1.5) => { const p = hexPts(x, y, r); return line(`M${Array.from({ length: b - a + 1 }, (_, i) => p[(a + i) % 6]).join('L')}`, w); };

// Linguaggio LAD (Pol, 24/12): sagoma unica senza stacchi, dettagli ritagliati dentro, l'esagono dove è un pezzo dell'oggetto.
const DRAW = {
  'h-letto': () => full('M2.4 4.8h1.4a1 1 0 0 1 1 1v7h1.4v-2.6a1.4 1.4 0 0 1 1.4-1.4h2.6a1.4 1.4 0 0 1 1.4 1.4v2.6h1.4V8.8a1 1 0 0 1 1-1h4.6a4 4 0 0 1 4 4v6.6a1 1 0 0 1-1 1h-.8a1 1 0 0 1-1-1v-1.6H4.8v1.6a1 1 0 0 1-1 1H2.4a1 1 0 0 1-1-1V5.8a1 1 0 0 1 1-1Z'),
  'h-camera': () => full('M8.7 2.6 3.2 5.2 1.3 10.6a.8.8 0 0 0 .5 1l3.4 1.2V20.4a1 1 0 0 0 1 1h11.6a1 1 0 0 0 1-1V12.8l3.4-1.2a.8.8 0 0 0 .5-1L20.8 5.2 15.3 2.6a3.5 3.5 0 0 1-6.6 0Z'),
  'h-casa': () => cut(full('M11.3 2.3a1 1 0 0 1 1.4 0l9 8.4a.7.7 0 0 1-.5 1.2h-1.6V20.4a1 1 0 0 1-1 1H5.4a1 1 0 0 1-1-1V11.9H2.8a.7.7 0 0 1-.5-1.2Z'), line('M8.3 13.7l2.7 2.7 4.8-5.2')),
  'h-kit': () => cut(line('M9.6 4.6V4a1.6 1.6 0 0 1 1.6-1.6h1.6a1.6 1.6 0 0 1 1.6 1.6v.6', 1.9) + full('M5.2 10.2A6 6 0 0 1 11.2 4.2h1.6a6 6 0 0 1 6 6V12.4h1.4a2 2 0 0 1 2 2V18.2a2 2 0 0 1-2 2h-1.4a1.9 1.9 0 0 1-1.9 1.7H7.1a1.9 1.9 0 0 1-1.9-1.7H3.8a2 2 0 0 1-2-2V14.4a2 2 0 0 1 2-2h1.4Z'), line('M9 8.5h6', 1.8) + line('M8.4 18.6V13.2h7.2V18.6', 1.7)),
  'h-acq': () => cut(full('M4.8 2.2h14.4a1 1 0 0 1 1 1.1L18.3 20.9a1 1 0 0 1-1 .9H6.7a1 1 0 0 1-1-.9L3.8 3.3a1 1 0 0 1 1-1.1Z'), full('M6.2 4.4h11.6l-.6 5.7c-1.9 1.3-3.4 1.3-5.2 0s-3.3-1.3-5.2 0Z')),
  'h-col': () => cut(full('M2.6 4.2h14.2v1.6h1.4L21.8 7.9v4.2l-3.6 2.1h-1.6A5.5 5.5 0 0 1 13.9 17.4H18.2a1 1 0 0 1 1 1v1.4a1 1 0 0 1-1 1H2.6a1 1 0 0 1-1-1v-1.4a1 1 0 0 1 1-1H5.5A5.9 5.9 0 0 1 2.6 12.4Z'), full('M16.8 7.9h.9l2 1.2v1.9l-2 1.2h-.9Z') + line('M7.7 7.6c-1 1.3 1 2.3 0 3.7M11.7 7.6c-1 1.3 1 2.3 0 3.7', 1.7)),
  'h-luce': () => cut(`<path d="M12 1.6L13.99 4.56L17.2 2.99L17.44 6.56L21.01 6.8L19.44 10.01L22.4 12L19.44 13.99L21.01 17.2L17.44 17.44L17.2 21.01L13.99 19.44L12 22.4L10.01 19.44L6.8 21.01L6.56 17.44L2.99 17.2L4.56 13.99L1.6 12L4.56 10.01L2.99 6.8L6.56 6.56L6.8 2.99L10.01 4.56Z" stroke="currentColor" stroke-width="1" stroke-linejoin="round"/>`, hexHole(12, 12, 4.2)),
  'h-stretch': () => hex(12, 6.3, 3.1) + line('M4.2 3 6.8 9.7 12 12l5.2-2.3L19.8 3M12 8v7.8M7 21.6l5-5.8 5 5.8', 2.7),
  'h-strum': () => cut(full('M4 3.4h16a1.8 1.8 0 0 1 1.8 1.8v13.6a1.8 1.8 0 0 1-1.8 1.8H4a1.8 1.8 0 0 1-1.8-1.8V5.2A1.8 1.8 0 0 1 4 3.4Z'), full('M7.1 6.8h3v6.7h-3ZM13.9 6.8h3v6.7h-3Z') + full('M7.950 13h1.3v8h-1.3ZM14.750 13h1.3v8h-1.3Z')),
  'h-voc': () => cut(hex(15.3, 8.3, 5.9) + full('M10.2 8.8 15 13.7 5.3 21.6a1.3 1.3 0 0 1-1.750-.1L2.5 20.450a1.3 1.3 0 0 1-.1-1.750Z'), line('M12.7 6.9l5.2 3M15.3 4.8l2.6 1.5M8.7 14.4l-1.7 2', 1.5)),
  'h-verd': () => full('M12 8.2c-2-1.7-8-1.6-8 4.9C4 17.9 7 22 9.3 22c1.1 0 1.6-.6 2.7-.6s1.6.6 2.7.6c2.3 0 5.3-4.1 5.3-8.9 0-6.5-6-6.6-8-4.9Z') + full('M10.9 9.5c-.5-4.4 1.6-7.7 6.2-8.1.4 4-1.3 6-4 6.7l-.1 1.4Z'),
  'h-cuc': () => cut(hex(12, 3.6, 2) + full('M4.4 10.4C4.4 7 7.6 5 12 5s7.6 2 7.6 5.4v1h1.7a1 1 0 0 1 1 1v1.4a1 1 0 0 1-1 1h-1.7V18.2A3 3 0 0 1 16.6 21.2H7.4a3 3 0 0 1-3-3V14.8H2.7a1 1 0 0 1-1-1v-1.4a1 1 0 0 1 1-1h1.7Z'), line('M7.3 10.8h9.4', 1.7)),
  'h-piatti': () => cut(hex(12, 12, 9.9), rim(12, 12, 6.9, 0, 2) + rim(12, 12, 6.9, 3, 5) + full('M12 7.7c1.7 2.2 2.7 3.7 2.7 5a2.7 2.7 0 0 1-5.4 0c0-1.3 1-2.8 2.7-5Z')),
  'h-scale': () => full('M2.8 21.2a1 1 0 0 1-1-1v-2.9a1 1 0 0 1 1-1h3.8v-3.5a1 1 0 0 1 1-1h3.8V8.3a1 1 0 0 1 1-1h3.8V3.8a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v16.4a1 1 0 0 1-1 1Z'),
  'h-piedi': () => cut(full('M2.7 6.7 5.7 5.3c.9 2 2.7 2.4 4.5 1.2a.8.8 0 0 1 1.1.1l4.2 4.7c.9.9 2 1.2 3.3 1.4 2.4.4 3.5 1.7 3.5 3.8v1.6a1.9 1.9 0 0 1-1.9 1.9H3.6a1.9 1.9 0 0 1-1.9-1.9V8.2a1.6 1.6 0 0 1 1-1.5Z'), line('M4.7 16.3h14.2', 1.5) + line('M10.6 10.9l1.5-1.3M12.9 13.2l1.5-1.3', 1.4)),
  'h-spazz': () => cut(full('M9.6 1.9h4.8a1 1 0 0 1 .9.6l.7 1.5h4.2a1 1 0 0 1 1 1v1.8a1 1 0 0 1-1 1h-.7l-1.1 12.5a1.9 1.9 0 0 1-1.9 1.7h-9a1.9 1.9 0 0 1-1.9-1.7L4.5 7.8h-.7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1H8l.7-1.5a1 1 0 0 1 .9-.6Z'), line('M9.7 11.2v7M14.3 11.2v7', 1.8)),
  'h-spesa': () => cut(full('M5.5 1.9h13a1 1 0 0 1 1 1V22l-2.5-1.8L14.5 22 12 20.2 9.5 22 7 20.2 4.5 22V2.9a1 1 0 0 1 1-1Z'), hexHole(12, 7.3, 3) + line('M8.3 13h7.4M8.3 16.6h4.2', 1.8)),
  'h-risp': () => cut(full('M5.2 3h13.6L22 6.2v8.6L18.8 18h-6.6L7 22.2a.5.5 0 0 1-.8-.4V18h-1L2 14.8V6.2Z'), line('M10.3 6.8 7 10l3.3 3.2M7.4 10h6.1a3 3 0 0 1 3 3v1', 1.9)),
  'h-msg': () => cut(full('M20.9 2a.9.9 0 0 1 1.2 1.1L15.7 21.3a.9.9 0 0 1-1.7.1L10.7 13.3 2.6 10a.9.9 0 0 1 .1-1.7Z'), line('M12.8 11.2l4-4', 1.6)),
  'h-mus': () => hex(7.05, 18, 3.3) + hex(17.65, 15.6, 3.3) + full('M7.6 5.6a1 1 0 0 1 .8-1L19.7 2.1a1 1 0 0 1 1.2 1V15.6h-2.7V7.9L10.3 9.6V18H7.6Z'),
  'h-alb': () => cut('<circle cx="12" cy="12" r="10.2"/>', hexHole(12, 12, 2.1) + line('M13.92 4.85A7.4 7.4 0 0 1 19.15 10.08M10.08 19.15A7.4 7.4 0 0 1 4.85 13.92M13.27 7.27A4.9 4.9 0 0 1 16.73 10.73M10.73 16.73A4.9 4.9 0 0 1 7.27 13.27', 1.4)),
  'h-read': () => cut(full('M2.5 4.2C6 3.5 9.2 3.9 12 6c2.8-2.1 6-2.5 9.5-1.8a.9.9 0 0 1 .7.9v13.2a.9.9 0 0 1-1 .9c-3.5-.5-6.6 0-9.2 2-2.6-2-5.7-2.5-9.2-2a.9.9 0 0 1-1-.9V5.1a.9.9 0 0 1 .7-.9Z'), line('M12 8.3v8.6', 1.6)),
  'h-pranzo': () => cut(full('M4 4.6h16a2 2 0 0 1 2 2v2.7a1.4 1.4 0 0 1-1 1.3V17.4a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3V10.6a1.4 1.4 0 0 1-1-1.3V6.6a2 2 0 0 1 2-2Z'), hexHole(12, 11, 2.7) + line('M5.4 10.3h2.4M16.2 10.3h2.4', 1.6)),
  'h-tel': () => cut(full('M7.5 1.8h9A2.5 2.5 0 0 1 19 4.3v15.4a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 19.7V4.3a2.5 2.5 0 0 1 2.5-2.5Z'), full('M15.8 13.4A4.7 4.7 0 0 1 10.2 7.3a4.7 4.7 0 1 0 5.6 6.1Z') + line('M10.8 19.2h2.4', 1.5))
};

export const HABIT_ICONS = Object.keys(DRAW);
export const habitIcon = id => DRAW[id] ? `<svg class="ic hi" viewBox="0 0 24 24" aria-hidden="true">${DRAW[id]()}</svg>` : '';
