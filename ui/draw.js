import { ICONS, ACCESSORIES, LAD } from './art.js';

let uid = 0;

export const icon = (name, cls = 'ic') => {
  const spec = ICONS[name];
  const id = `m${++uid}`;
  const cuts = spec.cut.map(d => `<path d="${d}" fill="#000"/>`).join('');
  const mask = cuts ? `<defs><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/>${cuts}</mask></defs>` : '';
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${mask}<g${cuts ? ` mask="url(#${id})"` : ''}>${spec.add.map(d => `<path d="${d}"/>`).join('')}</g></svg>`;
};

const hex = (cx, cy, r) => Array.from({ length: 6 }, (_, k) => {
  const a = (Math.PI / 180) * (-90 + 60 * k);
  return `${(cx + r * Math.cos(a)).toFixed(2)} ${(cy + r * Math.sin(a)).toFixed(2)}`;
}).join(' L');

export const glyph = {
  gear: `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" fill="currentColor" d="M${hex(12, 12, 10)}Z M${hex(12, 12, 3.6)}Z"/></svg>`,
  back: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  close: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
  warning: `<svg class="gl warn" viewBox="0 0 24 24" aria-hidden="true"><path d="M${hex(12, 12, 10.5)}Z" fill="#FFC21A"/><path d="M12 7v6.2" stroke="#141518" stroke-width="2.4" stroke-linecap="round"/><circle cx="12" cy="16.8" r="1.4" fill="#141518"/></svg>`,
  play: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5a.8.8 0 0 0-1.2.7Z" fill="currentColor"/></svg>',
  check: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  clock: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7v5l3 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  search: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M15 15l5 5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  plus: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
  lock: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M8 10V7.5a4 4 0 0 1 8 0V10" fill="none" stroke="currentColor" stroke-width="2.2"/><rect x="5" y="10" width="14" height="10" rx="2.5" fill="currentColor"/></svg>',
  pin: `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7Zm0 4.2 2.4 1.4v2.8L12 11.8 9.6 10.4V7.6Z"/></svg>`,
  pen: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-4.6L15.6 4.8a1.6 1.6 0 0 1 2.3 0l1.3 1.3a1.6 1.6 0 0 1 0 2.3L8.6 19Z" fill="currentColor"/></svg>',
  dice: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" fill="currentColor" d="M7.5 3.5h9a4 4 0 0 1 4 4v9a4 4 0 0 1-4 4h-9a4 4 0 0 1-4-4v-9a4 4 0 0 1 4-4Zm1 3.4a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Zm7 7a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Zm-3.5-3.5a1.6 1.6 0 1 0 0 3.2 1.6 1.6 0 0 0 0-3.2Z"/></svg>',
  chev: '<svg class="gl chev" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  star: `<svg class="star" viewBox="0 0 24 24" aria-hidden="true"><path d="M${hex(12, 12, 10)}Z" fill="currentColor"/></svg>`
};

export const STATE_ANIM = { pronto: 'hop', meta: 'sway', ricercato: 'look' };
export const FAMILY_ANIM = { musica: 'bob', making: 'thud', doveri: 'tie', cura: 'grow', persone: 'wave' };
const EYES = { pronto: 'open', meta: 'half', ricercato: 'wide' };
const EYE_FILL = { pronto: 'var(--eye, var(--background))', meta: 'var(--yellow)', ricercato: 'var(--red)' };

const mouth = state => state === 'meta'
  ? '<rect x="22.6" y="36.2" width="6.8" height="1.9" rx=".95"/>'
  : `<circle cx="26" cy="37" r="${state === 'ricercato' ? 3.4 : 2.9}"/>`;

export const lad = ({ state = 'pronto', family = null, anim = null, size = 96, label = '' } = {}) => {
  const acc = family ? ACCESSORIES[family] : null;
  const extraLeaf = family === 'cura' ? '<path class="leaf2" d="M34.4 11.6C36.8 9 40.4 8.6 43.4 10.2C41.4 12.8 37.8 13.6 34.4 11.6Z"/>' : '';
  return `<svg class="lad${anim ? ' ' + anim : ''}" width="${size}" height="${size}" viewBox="-2 -2 56 56" role="img" aria-label="${label}" style="--mark: var(--${family ?? 'none'}-mark, var(--ink))">
  <g class="all">
    <g class="body">${LAD.heads.map(d => `<path d="${d}"/>`).join('')}${mouth(state)}</g>
    ${acc && acc.under ? `<g class="acc under">${acc.under}</g>` : ''}
    <g class="eyes" style="fill:${EYE_FILL[state]}">${LAD.eyes[EYES[state]].map(d => `<path d="${d}"/>`).join('')}</g>
    ${acc && (acc.over || extraLeaf) ? `<g class="acc over">${acc.over}${extraLeaf}</g>` : ''}
  </g>
</svg>`;
};
