// Un'icona per ogni Piccola cosa (review del 24/12, docs/design.md): piene, tagliate con una maschera, stesso peso delle icone dei contatti.
let uid = 0;
const line = (d, w = 2.2) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const full = d => `<path d="${d}"/>`;
const dot = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}"/>`;
// Forma piena con dei tagli trasparenti: i tagli si scrivono in nero.
const cut = (shape, cuts) => { const id = `hi${++uid}`; return `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><g fill="#000" color="#000">${cuts}</g></mask></defs><g mask="url(#${id})">${shape}</g>`; };

const DRAW = {
  'h-letto': () => full('M1.8 5.5h2.6v7.7h17.8V19h-2.6v-2.4H4.4V19H1.8Z') + full('M5.8 8.6h3a1.6 1.6 0 0 1 1.6 1.6v1.6H5.8Z') + full('M11.8 7.6h6.4a4 4 0 0 1 4 4v.2H11.8Z'),
  'h-camera': () => full('M8.4 3 3 5.8 1.6 11l3.8 1.1V21h13.2v-8.9l3.8-1.1L21 5.8 15.6 3a3.7 3.7 0 0 1-7.2 0Z'),
  'h-casa': () => cut(full('M12 2.2 22 10.6h-2.6V21H4.6V10.6H2Z'), line('M8.4 13.6l2.7 2.7 4.8-5.2')),
  'h-kit': () => cut(line('M9 5.4V4.6A2.6 2.6 0 0 1 11.6 2h.8A2.6 2.6 0 0 1 15 4.6v.8', 2) + full('M4.5 11.5A6.5 6.5 0 0 1 11 5h2a6.5 6.5 0 0 1 6.5 6.5V20a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2Z'), line('M8.4 10h7.2', 1.8) + line('M7.6 21.5v-6h8.8v6', 1.8)),
  'h-acq': () => line('M5 3.2h14L17.2 21H6.8Z') + full('M6.4 10.4c2-1.4 3.6-1.4 5.6 0s3.6 1.4 5.6 0L16.6 20H7.4Z'),
  'h-col': () => full('M3 9.5h13.4V16a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5Z') + line('M16.4 11.4h1.4a2.9 2.9 0 0 1 0 5.8h-1.6', 2) + line('M7.2 6.4V3.2M12.2 6.4V3.2', 2),
  'h-luce': () => full('M12 6.6 16.7 9.3v5.4L12 17.4l-4.7-2.7V9.3Z') + line('M12 1.8v1.8M12 20.4v1.8M3.2 6.9l1.5.9M19.3 16.2l1.5.9M3.2 17.1l1.5-.9M19.3 7.8l1.5-.9'),
  'h-stretch': () => dot(12, 6.6, 2.5) + line('M4.6 3.2 7.4 9.4 12 11.8l4.6-2.4 2.8-6.2M12 11.8v4.4M7.4 21.6 12 16.2l4.6 5.4', 2.5),
  'h-strum': () => cut(full('M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Z'), full('M7.1 4h3v8h-3ZM13.9 4h3v8h-3Z') + full('M8 11h1.2v9H8ZM14.8 11H16v9h-1.2Z')),
  'h-voc': () => full('M12 1.8a4.2 4.2 0 0 1 4.2 4.2v5a4.2 4.2 0 0 1-8.4 0V6A4.2 4.2 0 0 1 12 1.8Z') + line('M4.8 11a7.2 7.2 0 0 0 14.4 0M12 18.4v3.4M8.6 21.8h6.8'),
  'h-verd': () => full('M12 8.2c-2-1.7-8-1.6-8 4.9C4 17.9 7 22 9.3 22c1.1 0 1.6-.6 2.7-.6s1.6.6 2.7.6c2.3 0 5.3-4.1 5.3-8.9 0-6.5-6-6.6-8-4.9Z') + full('M11.8 6.6c-.1-3.1 1.9-5 5-5.2.1 3.2-1.9 5.2-5 5.2Z'),
  'h-cuc': () => full('M4.4 11h15.2v7a3 3 0 0 1-3 3H7.4a3 3 0 0 1-3-3Z') + line('M1.8 13h1.4M20.8 13h1.4') + full('M4.4 9.2a7.6 5 0 0 1 15.2 0Z') + dot(12, 3.3, 1.5),
  'h-piatti': () => cut(dot(10, 13, 8.6), '<circle cx="10" cy="13" r="4.9" fill="none" stroke="#000" stroke-width="1.8"/>') + full('M19.6 2c1.7 2.3 2.6 3.7 2.6 4.9a2.6 2.6 0 0 1-5.2 0c0-1.2.9-2.6 2.6-4.9Z'),
  'h-scale': () => full('M2 21.5v-4.8h5V12h5V7.2h5V2.5h5v19Z'),
  'h-piedi': () => full('M2 7.6 6 5.8c.8 2 2.6 2.5 4.4 1.2l4.8 5c1 .9 2.2 1.2 3.5 1.4 2.2.4 3.3 1.4 3.3 3.4H2Z') + full('M2 18.2h20a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2Z'),
  'h-spazz': () => cut(full('M4.8 8h14.4l-1.2 12.2a2 2 0 0 1-2 1.8H8a2 2 0 0 1-2-1.8Z'), line('M9.7 11.5v7M14.3 11.5v7', 1.8)) + full('M9 2h6l.8 2H20a1 1 0 0 1 1 1v1.4H3V5a1 1 0 0 1 1-1h4.2Z'),
  'h-spesa': () => cut(full('M4.5 2h15v20l-2.5-1.8L14.5 22 12 20.2 9.5 22 7 20.2 4.5 22Z'), line('M8.3 7h7.4M8.3 11h7.4M8.3 15h3.7', 1.9)),
  'h-risp': () => cut(full('M5 3h14a3 3 0 0 1 3 3v9a3 3 0 0 1-3 3h-7l-5.5 4v-4H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3Z'), line('M10.3 6.8 7 10l3.3 3.2M7.4 10h6.1a3 3 0 0 1 3 3v1', 1.9)),
  'h-msg': () => full('M22 2 1.8 10l6.9 3.1L18 6l-7.1 9.3L14 22Z'),
  'h-mus': () => full('M8 4.8 20.5 2v14.5h-2.4V7.7L10.4 9.4V19H8Z') + full('M7 15.2l3.4 1.9v3.3L7 22.3l-3.4-1.9v-3.3Z') + full('M17.1 12.7l3.4 1.9v3.3l-3.4 1.9-3.4-1.9v-3.3Z'),
  'h-alb': () => cut(dot(14.6, 12, 7.6), full('M0 0h12.6v24H0Z') + dot(15.6, 12, 1.7)) + full('M3 3.8h8.2v16.4H3a1.4 1.4 0 0 1-1.4-1.4V5.2A1.4 1.4 0 0 1 3 3.8Z'),
  'h-read': () => full('M1.8 4.5c3.6-.9 6.8-.5 9.3 1.5v14.8c-2.5-1.9-5.7-2.3-9.3-1.4Z') + full('M22.2 4.5c-3.6-.9-6.8-.5-9.3 1.5v14.8c2.5-1.9 5.7-2.3 9.3-1.4Z'),
  'h-pranzo': () => full('M3.5 5h17A1.5 1.5 0 0 1 22 6.5V9H2V6.5A1.5 1.5 0 0 1 3.5 5Z') + cut(full('M3 10.7h18V17a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3Z'), full('M9.5 10h5v3.2a1 1 0 0 1-1 1h-3a1 1 0 0 1-1-1Z')),
  'h-tel': () => cut(full('M7.5 1.8h9A2.5 2.5 0 0 1 19 4.3v15.4a2.5 2.5 0 0 1-2.5 2.5h-9A2.5 2.5 0 0 1 5 19.7V4.3a2.5 2.5 0 0 1 2.5-2.5Z'), full('M15.8 13.4A4.7 4.7 0 0 1 10.2 7.3a4.7 4.7 0 1 0 5.6 6.1Z') + line('M10.8 19.2h2.4', 1.5))
};

export const HABIT_ICONS = Object.keys(DRAW);
export const habitIcon = id => DRAW[id] ? `<svg class="ic hi" viewBox="0 0 24 24" aria-hidden="true">${DRAW[id]()}</svg>` : '';
