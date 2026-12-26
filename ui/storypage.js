// La pagina della storyline (grill-me del 26/12/2026, docs/design.md "Missioni come archivio"): testata col nome →
// la riga delle fatte e tolte, che si apre → la main quest in cima con la data e i giorni che mancano → i rami come
// linee della metro, più grandi che in Missioni, col titolo sotto ogni fermata. Niente missione evidenziata.
// Ogni linea finisce col suo +: la missione nuova porta alla testa del ramo.
import { gameDay, FAMILY, missionContact, branchStrips, hotDate } from '../core/index.js';
import { t } from './i18n.js';
import { glyph, icon, lad } from './draw.js';
import { tagTo, esc, dm, HEX } from './today.js';

const hex = (cls = '') => `<svg class="sphx${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>`;
const DIAMOND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 21.5 12 12 21.5 2.5 12Z"/></svg>';
const HEXSVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>`;
const CHECK = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.5 4.5 8.5-9.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const nm = m => m.short || m.title;
const dateOf = m => m.aim || m.when || m.due || '';
const left = (at, day) => {
  const n = Math.round((Date.parse(at.slice(0, 10)) - Date.parse(day)) / 864e5);
  return n < 0 ? `<em class="splate">${t('st.late')}</em>` : n === 0 ? t('st.today') : n === 1 ? t('st.tomorrow') : t('st.days', { n });
};
const addTo = (m, story, c) => `<button class="spplus" data-act="plusOpen" data-story="${esc(story)}" data-to="${esc(m.id)}" data-c="${esc(c)}" data-label="${esc(t('st.addTo', { v: nm(m) }))}" aria-label="${esc(t('st.addTo', { v: nm(m) }))}">${glyph.plus}</button>`;

export const storyPageHtml = ({ p, missions, day, all, picks = new Set() }) => {
  const any = missions[p.main] || missions[p.focus] || missions[p.done.at(-1)] || missions[p.dropped[0]];
  if (!any) return null;
  const c = missionContact(any), fam = FAMILY[c], blocked = new Set(p.blocked);
  const b = branchStrips(missions, p.name, day);
  const fstop = id => {
    const m = missions[id], d = hotDate(m, day);
    return `<button class="spst${d ? ' hot' : ''}${m.tappa ? ' tp' : ''}" data-act="open" data-id="${esc(id)}" data-pick="${esc(id)}"><span class="spsm">${m.tappa ? DIAMOND : HEXSVG}${blocked.has(id) ? `<i>${glyph.lock}</i>` : ''}${picks.has(id) ? `<s class="lpk">${CHECK}</s>` : ''}</span><b lang="${t('tl.loc').slice(0, 2)}">${esc(nm(m))}</b>${d ? `<em class="mono">${dm(d)}</em>` : ''}</button>`;
  };
  const dstop = id => `<button class="spsd" data-act="open" data-id="${esc(id)}" aria-label="${esc(missions[id].title)}">${HEXSVG}</button>`;
  const line = (st, last) => {
    const h = missions[st.head];
    return `<div class="splr${last ? ' last' : ''}"><span class="spll">${esc(nm(h))}</span><div class="splx">${st.done.map(dstop).join('')}${st.open.length ? `<span class="spme">${lad({ family: fam, size: 30, label: '' })}</span>` : ''}${st.open.map(fstop).join('')}${h.status !== 'done' ? addTo(h, p.name, c) : ''}</div><i class="splj"></i></div>`;
  };
  const mq = missions[b.main], d = mq && dateOf(mq);
  const top = mq ? `<div class="spmain${b.strips.length ? '' : ' alone'}" data-act="open" data-id="${esc(mq.id)}" role="button" tabindex="0">
        <span class="spmd0">${b.done.map(dstop).join('')}</span><b>${esc(nm(mq))}</b>
        ${d ? `<span class="spmd mono"><b>${dm(d)}</b>${left(d, day)}</span>` : ''}${mq.status !== 'done' ? addTo(mq, p.name, c) : ''}<span class="splj"><span class="spmi">${icon('boss', 'ic')}</span></span></div>` : '';
  const doneAt = id => missions[id].doneAt ? gameDay(missions[id].doneAt) : '';
  const range = [...new Set([p.done[0], p.done.at(-1)].filter(Boolean).map(doneAt).filter(Boolean).map(dm))].join('–');
  const fold = p.done.length || p.dropped.length ? `<button class="spfold" data-act="storyFold" aria-expanded="${!!all}">
      <span class="spmini">${p.done.length ? p.done.slice(-8).map(() => hex('d')).join('') : hex()}</span><b>${p.done.length || `− ${p.dropped.length}`}</b><span class="mono spfr">${range}</span>${glyph.chev}</button>
    ${all ? `<ol class="spold">${p.done.map(id => `<li class="sprow spd" data-act="open" data-id="${esc(id)}">${hex('d')}<span class="sptt">${esc(nm(missions[id]))}</span><span class="spr mono">${doneAt(id) ? dm(doneAt(id)) : ''}</span></li>`).join('')}
      ${p.dropped.map(id => `<li class="sprow spx" data-act="open" data-id="${esc(id)}">${hex()}<span class="sptt">${esc(nm(missions[id]))}</span><span class="spr mono">−</span></li>`).join('')}</ol>` : ''}` : '';
  return `<div class="veil msheet-veil mxv" data-act="shut"><div class="msheet msx spg fam-${fam}" role="dialog" aria-modal="true" aria-label="${esc(p.name)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <header class="sphead"><div class="row1">${tagTo(c)}<span class="mono spsum">${p.done.length}/${p.total}</span></div><h2 class="spname">${esc(p.name)}</h2></header>
    ${fold}
    <div class="splw">${top}${b.strips.map((st, i) => line(st, i === b.strips.length - 1)).join('')}</div>
    ${p.main ? '' : `<button class="spadd" data-act="plusOpen" data-story="${esc(p.name)}" data-c="${esc(c)}" data-label="${esc(t('plus.ctxStory', { v: p.name }))}" aria-label="${esc(t('plus.newIn', { v: p.name }))}">${glyph.plus}</button>`}
  </div></div>`;
};
