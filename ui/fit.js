// Il foglio degli orari (Pol, 31/12/2026): "Fino a che ora?" e "Si sovrappone a…". Solo disegno; le regole sono in core/fit.js.
import { FAMILY, missionContact, bareTitle, slotOf, slotClock } from '../core/index.js';
import { t } from './i18n.js';
import { glyph } from './draw.js';
import { esc } from './today.js';

const name = m => bareTitle(m.short || m.title);
export const hours = s => `${slotClock(s.start)}–${slotClock(s.end)}`;
const row = (i, best, label, subs) => `<button class="fitb${best ? ' on' : ''}" data-act="fitPick" data-i="${i}"><b>${esc(label)}</b>${subs.map(s => `<span class="mono">${esc(s)}</span>`).join('')}</button>`;

const shell = (m, body) => `<div class="veil ask-veil" data-act="fitShut"><div class="ask mvsheet fitsheet fam-${FAMILY[missionContact(m)]}" role="dialog" aria-modal="true" aria-labelledby="fitT" data-act="noop">${body}</div></div>`;
const top = title => `<div class="mvtop"><h2 id="fitT">${esc(title)}</h2><button class="x" data-act="fitShut" aria-label="${t('close')}">${glyph.close}</button></div>`;

export const endHtml = (missions, id, slot, ends) => shell(missions[id], `${top(t('fit.until'))}
  <div class="fitw"><b>${esc(name(missions[id]))}</b><span class="mono">${slotClock(slot.start)} –</span></div>
  <div class="fits">${ends.map((e, i) => row(i, !i, slotClock(e.end), [e.k === 'next' ? t('fit.next', { v: name(missions[e.id]) }) : t(`fit.${e.k}`)])).join('')}</div>
  <div class="fitt"><label class="fitl"><span>${t('fit.other')}</span><input id="fitEnd" type="time" aria-label="${t('fit.other')}"></label><button class="go" data-act="fitTime" disabled>${t('fit.ok')}</button></div>`);

export const clashHtml = (missions, id, { slot, hits, options }) => {
  const label = o => {
    const v = name(missions[o.id || o.redate || hits[0].id]), n = hits.length;
    if (o.k === 'end') return t('fit.end', { v: name(missions[id]), h: slotClock(o.set[0].start + o.set[0].mins) });
    if (o.k === 'after') return t('fit.after', { v: name(missions[id]), h: slotClock(o.set[0].start) });
    if (o.k === 'late') return t('fit.after', { v, h: slotClock(o.set[0].start) });
    if (o.k === 'cut') return t('fit.end', { v, h: slotClock(o.set[0].start + o.set[0].mins) });
    if (o.k === 'push') return o.set.length > 1 ? t('fit.pushAll') : t('fit.push', { v: name(missions[o.set[0].id]) });
    if (o.k === 'drop') return n > 1 ? t('fit.dropN', { n }) : t('fit.drop', { v });
    return o.k === 'date' ? t('fit.date', { v }) : t('fit.both');
  };
  const subs = o => o.k === 'drop' ? [t('fit.dropSub')] : o.k === 'date' ? [t('fit.dateSub')]
    : o.set.map(x => `${o.k === 'push' && o.set.length > 1 ? `${name(missions[x.id])} ` : ''}${hours({ start: x.start, end: x.start + x.mins })}`);
  return shell(missions[id], `${top(t('fit.clash'))}
    <div class="fitw"><b>${esc(name(missions[id]))}</b><span class="mono">${hours(slot)}</span></div>
    ${hits.map(h => `<div class="fitw hit fam-${FAMILY[missionContact(missions[h.id])]}"><b>${esc(name(missions[h.id]))}</b><span class="mono">${hours(slotOf(missions[h.id]))}</span></div>`).join('')}
    <div class="fits">${options.map((o, i) => row(i, !i, label(o), subs(o))).join('')}</div>`);
};
