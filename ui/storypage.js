// La pagina della storyline: testata col contatto, il conto e il nome, poi la stessa vista per rami di Missioni
// (ui/branches.js, grill-me del 26/12/2026 "Missioni: cosa posso fare ora"), con le fatte nella riga che si apre.
import { FAMILY, missionContact } from '../core/index.js';
import { t } from './i18n.js';
import { glyph } from './draw.js';
import { tagTo, esc } from './today.js';
import { branchView } from './branches.js';

export const storyPageHtml = ({ p, missions, day, all, nowMs = Date.now() }) => {
  const any = missions[p.main] || missions[p.focus] || missions[p.done.at(-1)] || missions[p.dropped[0]];
  if (!any) return null;
  const c = missionContact(any), fam = FAMILY[c];
  return `<div class="veil msheet-veil mxv" data-act="shut"><div class="msheet msx spg fam-${fam}" role="dialog" aria-modal="true" aria-label="${esc(p.name)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <header class="sphead"><div class="row1">${tagTo(c)}<span class="mono spsum">${p.done.length}/${p.total}</span></div><h2 class="spname">${esc(p.name)}</h2></header>
    ${branchView(p.name, { missions, nowMs, day, doneOpen: !!all, doneAct: 'storyFold' })}
    ${p.main ? '' : `<button class="spadd" data-act="plusOpen" data-story="${esc(p.name)}" data-c="${esc(c)}" data-label="${esc(t('plus.ctxStory', { v: p.name }))}" aria-label="${esc(t('plus.newIn', { v: p.name }))}">${glyph.plus}</button>`}
  </div></div>`;
};
