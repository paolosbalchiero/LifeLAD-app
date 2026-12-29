// CookLAD, la sezione (grill-me del 29/12/2026, docs/design.md "CookLAD: l'app dentro l'app"). Prima versione con i dati
// che ci sono già: i pasti dei giorni e la dispensa. Lista della spesa e ricettario arrivano vuoti, nessun dato inventato.
// In cima "Oggi a tavola", poi dispensa, lista, ricettario, andamento (Pol, 29/12).
import { t } from './i18n.js';
import { glyph } from './draw.js';
import { esc } from './today.js';
import { ladLogo } from './ladlogos.js';
import { MEAL_SLOTS } from '../core/index.js';

const HEXE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19.79 7.5v9L12 21 4.21 16.5v-9Z" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-dasharray="4 3"/></svg>';
const qty = p => `${Number(p.qty).toLocaleString(t('tl.loc'))} ${esc(p.unit || '')}`.trim();
const wd = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(t('tl.loc'), { weekday: 'narrow', timeZone: 'UTC' }).toUpperCase();

export const cookPage = ({ today, week, pantry }) => {
  const extra = today.list.filter(m => !m.slot);
  const meal = s => { const list = today.list.filter(m => m.slot === s);
    return `<div class="cklm${list.length ? ' on' : ''}"><i class="mono">${esc(t(`ck.slot.${s}`))}</i>${list.length ? list.map(m => `<b>${esc(m.what)}</b>${m.kcal != null ? `<span class="mono">${m.kcal}</span>` : ''}`).join('') : `<button class="cklp" data-act="plusOpen" aria-label="${esc(t('ck.add'))}">${glyph.plus}</button>`}</div>`; };
  const top = Math.max(1, ...week.map(d => d.kcal || 0));
  return `<div class="veil msheet-veil mc-veil" data-act="ladShut"><div class="msheet mcard tcard ckl fam-musica" role="dialog" aria-modal="true" aria-label="CookLAD" data-act="noop">
  <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="ladShut" aria-label="${t('close')}">${glyph.close}</button></div>
  <div class="cklhead">${ladLogo('cook', 56, 'ckl')}<h2>CookLAD</h2></div>
  <section class="cklb"><h3>${t('ck.today')}</h3>
    <div class="cklbig"><b>${today.kcal ?? today.slots.filter(Boolean).length}</b><small>${today.kcal != null ? 'kcal' : '/3'}</small></div>
    <div class="cklms">${MEAL_SLOTS.map(meal).join('')}${extra.map(m => `<div class="cklm on"><i class="mono">${esc(m.t)}</i><b>${esc(m.what)}</b>${m.kcal != null ? `<span class="mono">${m.kcal}</span>` : ''}</div>`).join('')}</div></section>
  <section class="cklb"><h3>${t('ck.pantry')}</h3>
    ${pantry.length ? pantry.map(g => `<div class="cklg"><i class="mono">${esc(t(`ck.place.${g.where}`))} · ${g.items.length}</i><div class="cklc">${g.items.map(p => `<span><b>${esc(p.name)}</b><span class="mono">${qty(p)}</span></span>`).join('')}</div></div>`).join('') : `<div class="ckle">${HEXE}<span class="mono">${t('ck.empty')}</span></div>`}</section>
  <section class="cklb"><h3>${t('ck.list')}</h3><div class="ckle">${HEXE}<span class="mono">${t('ck.empty')}</span></div></section>
  <section class="cklb"><h3>${t('ck.book')}</h3><div class="ckle">${HEXE}<span class="mono">${t('ck.empty')}</span></div></section>
  <section class="cklb"><h3>${t('ck.trend')}</h3><div class="cklw">${week.map(d => `<div><span class="cklbar" style="height:${d.kcal ? Math.max(6, Math.round(60 * d.kcal / top)) : 0}px"></span><span class="tmls">${d.slots.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span><i class="mono">${wd(d.day)}</i></div>`).join('')}</div></section>
</div></div>`;
};
