// "Cosa mangio adesso" (Pol, 28/12/2026, disegno A): la scheda sopra Adesso e gli ingredienti del piatto scelto.
import { t } from './i18n.js';
import { icon, glyph } from './draw.js';
import { clock } from '../core/index.js';

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hexD = (x, y, r) => 'M' + Array.from({ length: 6 }, (_, k) => { const a = (Math.PI / 180) * (-90 + 60 * k); return `${(x + r * Math.cos(a)).toFixed(2)} ${(y + r * Math.sin(a)).toFixed(2)}`; }).join('L') + 'Z';
const line = (d, w) => `<path d="${d}" fill="none" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const hole = (x, y, r) => `<path d="${hexD(x, y, r)}" stroke="none"/>`;
const HEXBG = `<svg class="dhb" viewBox="0 0 90 100" aria-hidden="true"><path d="${hexD(45, 50, 47)}"/></svg>`;

// Icone dei piatti nel linguaggio LAD: sagoma piena, dettagli ritagliati, un esagono dentro.
const DISH = {
  pot: ['<path d="M4.4 10.4C4.4 7 7.6 5 12 5s7.6 2 7.6 5.4v1h1.7a1 1 0 0 1 1 1v1.4a1 1 0 0 1-1 1h-1.7V18.2A3 3 0 0 1 16.6 21.2H7.4a3 3 0 0 1-3-3V14.8H2.7a1 1 0 0 1-1-1v-1.4a1 1 0 0 1 1-1h1.7Z"/>' + `<path d="${hexD(12, 3.6, 2)}"/>`, line('M7.3 10.8h9.4', 1.7)],
  pasta: ['<path d="M5 11.6C5 7.4 8 4.6 12 4.6s7 2.8 7 7Z"/><path d="M2.6 11h18.8a1 1 0 0 1 1 1.1c-.4 4.1-2.7 6.8-5.9 8.2v.7a.9.9 0 0 1-.9.9H8.4a.9.9 0 0 1-.9-.9v-.7C4.3 18.9 2 16.2 1.6 12.1a1 1 0 0 1 1-1.1Z"/>', line('M8 10.4a4 4 0 0 1 8 0', 1.3) + line('M10.9 10.4a1.1 1.1 0 0 1 2.2 0', 1.3) + hole(12, 16, 2.5)],
  burger: ['<path d="M12 3.4c5.6 0 9 2.9 9 6.8v8a3 3 0 0 1-3 3H6a3 3 0 0 1-3-3v-8C3 6.3 6.4 3.4 12 3.4Z"/><path d="M2.2 11.4h19.6a1 1 0 0 1 1 1V15a1 1 0 0 1-1 1H2.2a1 1 0 0 1-1-1v-2.6a1 1 0 0 1 1-1Z"/>', line('M5 11.3h11.5', 1.2) + line('M7.5 16.2H19', 1.2) + hole(12, 7.3, 1.5)],
  toast: ['<path d="M7 3.4h10a4.2 4.2 0 0 1 2.4 7.6v8.2a2 2 0 0 1-2 2H6.600a2 2 0 0 1-2-2V11A4.2 4.2 0 0 1 7 3.400Z"/>', line('M7.4 6.300h9.2', 1.4) + hole(12, 14, 3.2)]
};
let uid = 0;
export const dishIcon = k => {
  const [shape, cuts] = DISH[k] || DISH.pot, id = `di${++uid}`;
  return `<svg class="dhi" viewBox="0 0 24 24" aria-hidden="true"><mask id="${id}" maskUnits="userSpaceOnUse" x="0" y="0" width="24" height="24"><rect width="24" height="24" fill="#fff"/><g fill="#000" stroke="#000">${cuts}</g></mask><g mask="url(#${id})">${shape}</g></svg>`;
};
const GLASS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill-rule="evenodd" d="M5 2h14v3.5L14 12l5 6.500V22H5v-3.500L10 12 5 5.500Z"/></svg>';

const FRAC = { 0.25: '¼', 0.5: '½', 0.75: '¾' };
// 90 g, 4, ½: l'unità si scrive solo per pesi e volumi.
export const qtyText = (q, u) => {
  const n = Math.floor(q), f = FRAC[Math.round((q - n) * 100) / 100];
  const v = f ? `${n || ''}${f}` : String(Math.round(q * 100) / 100).replace('.', ',');
  return ['g', 'kg', 'ml', 'l'].includes(u) ? `${v} ${u}` : v;
};

export const cookCard = v => `<article class="now cook fam-cura" aria-label="${esc(t(`cook.${v.meal}`))}">
  <div class="row1"><span class="tag">${icon('salute', 'ic')}${esc(t(`cook.${v.meal}`))}</span><span class="rbadge">${clock(v.at)}</span><button class="cookx" data-act="cookSkip" data-m="${v.meal}" aria-label="${esc(t('cook.skip'))}">${glyph.close}</button></div>
  <div class="dishes">${v.dishes.map(d => `<button class="dish" data-act="cookPick" data-id="${esc(d.id)}"><span class="dhx">${HEXBG}${dishIcon(d.ico)}${d.soon ? `<span class="dsoon mono" title="${esc(t('cook.soon'))}" aria-label="${esc(t('cook.soonN', { n: d.soon }))}">${GLASS}${d.soon}</span>` : ''}</span><b>${esc(d.t)}</b><span class="mono">${Number(d.mins) || 20} min</span></button>`).join('')}</div>
</article>`;

export const ingPills = m => !m.cook?.ing?.length ? '' : `<div class="ings">${m.cook.ing.map(i => `<span class="${i.soon ? 'isoon' : 'iok'}">${esc(i.n)} <i class="mono">${esc(qtyText(i.q, i.u))}</i></span>`).join('')}</div>`;
