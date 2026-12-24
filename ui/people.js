// Persone (review con Pol del 24/12/2026): scheda della persona, nomi toccabili, elenco in Missioni, cerchia nel Personaggio.
import { FAMILY } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, dm, tag, HEX } from './today.js';
import { missionRow } from './missions.js';

const hex = name => `<span class="phex" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${HEX}"/></svg><b>${esc(String(name).trim().charAt(0).toUpperCase())}</b></span>`;

// Un nome che si tocca: apre la scheda (data-p = il nome come compare, l'app lo risolve con gli alias).
export const personChip = name => `<button class="chip pchip" data-act="person" data-p="${esc(name)}">${icon('persone', 'ic s13')}${esc(name)}</button>`;
export const personChips = names => names.map(personChip).join('');

const NEAR = { 1: 'p.close1', 2: 'p.close2', 3: 'p.close3' };
const when = (ms) => new Date(ms).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' });

export const personSheetHtml = ({ c, missions, ctx, all }) => {
  const evRow = id => { const m = missions[id]; return `<div class="lnrow" data-act="open" data-id="${esc(id)}"><span class="mono lnt">${dm(m.when)} ${m.when.slice(11, 16)}</span><span class="lnbar"></span><span class="lnc"><b>${esc(m.title)}</b></span></div>`; };
  const lastM = c.last ? missions[c.last.missionId] : null;
  return `<div class="veil msheet-veil" data-act="shut"><div class="msheet psheet person" role="dialog" aria-modal="true" aria-label="${esc(c.name)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="shtop fam-persone">
      <div class="row1"><span class="tag">${icon(c.kind === 'org' ? 'lavoro' : 'persone', 'ic')}<span>${t(c.kind === 'org' ? 'p.org' : 'p.person')}</span></span><span class="mono due">${c.closeness ? t(NEAR[c.closeness]) : ''}</span></div>
      <div class="phead2">${hex(c.name)}<h2 class="stitle">${esc(c.name)}</h2></div>
      ${c.fullName && c.fullName !== c.name ? `<span class="mono">${esc(c.fullName)}</span>` : ''}
      ${c.role ? `<p class="how">${esc(c.role)}</p>` : `<p class="how muted">${t('p.toFill')}</p>`}
    </div>
    ${c.events.length ? `<section class="blk"><div class="sech"><h3>${t('p.next')}</h3></div>${c.events.slice(0, 3).map(evRow).join('')}</section>` : ''}
    <section class="blk"><div class="sech"><h3>${t('p.openWith', { v: c.name })}</h3><span class="mono muted">${c.open.length}</span></div>
      ${c.open.length ? c.open.slice(0, all ? c.open.length : 4).map(id => missionRow(missions[id], ctx)).join('') : `<p class="mono muted">${t('p.noneOpen')}</p>`}
      ${!all && c.open.length > 4 ? `<button class="more" data-act="morePerson">${t('map.allN', { n: c.open.length })}</button>` : ''}</section>
    ${c.stories.length || c.areas.length ? `<section class="blk"><dl class="kv">
      ${c.stories.length ? `<dt class="mono">${t('p.stories')}</dt><dd>${c.stories.map(s => `<span class="chip">${esc(s)}</span>`).join('')}</dd>` : ''}
      ${c.areas.length ? `<dt class="mono">${t('p.areas')}</dt><dd>${c.areas.map(a => `<span class="chip fam-${FAMILY[a]} achip">${tag(a)}</span>`).join('')}</dd>` : ''}
    </dl></section>` : ''}
    ${c.often.length || c.links.length ? `<section class="blk"><dl class="kv">
      ${c.links.length ? `<dt class="mono">${t('p.links')}</dt><dd class="plinks2">${c.links.map(l => `<span>${personChip(l.name)} <span class="mono">${esc(l.how)}</span></span>`).join('')}</dd>` : ''}
      ${c.often.length ? `<dt class="mono">${t('p.often')}</dt><dd>${c.often.map(o => `<button class="chip pchip" data-act="person" data-k="${esc(o.key)}">${icon('persone', 'ic s13')}${esc(o.name)}<span class="mono">${o.n}</span></button>`).join('')}</dd>` : ''}
    </dl></section>` : ''}
    ${c.places.length ? `<section class="blk"><dl class="kv"><dt class="mono">${t('p.places')}</dt><dd>${c.places.map(pl => `<button class="chip pchip" data-act="placeCard" data-id="${esc(pl.id)}">${icon('casa', 'ic s13')}${esc(pl.name)}</button>`).join('')}</dd></dl></section>` : ''}
    ${lastM ? `<section class="blk"><div class="sech"><h3>${t('p.last')}</h3><span class="mono muted">${when(c.last.t)}</span></div>${missionRow(lastM, ctx)}</section>` : ''}
    ${c.notes ? `<section class="blk"><p class="note">${esc(c.notes)}</p></section>` : ''}
    ${!c.card ? `<p class="mono muted ohint">${t('p.autoHint')}</p>` : ''}
  </div></div>`;
};

const tile = p => `<button class="ptile${p.card ? '' : ' auto'}" data-act="person" data-k="${esc(p.key)}">${hex(p.name)}<span class="ptn">${esc(p.name)}</span>${p.open ? `<span class="mono">${p.open === 1 ? t('p.openOne') : t('openN', { n: p.open })}</span>` : '<span class="mono muted">—</span>'}</button>`;

// In Missioni, sotto storyline e contatti: le persone per vicinanza, poi chi non ha ancora una scheda.
export const peopleSection = (list, { allOpen = false } = {}) => {
  const known = list.filter(p => p.card), auto = list.filter(p => !p.card && p.open);
  return `<section class="blk ppl"><div class="sech"><h3>${t('p.people')}</h3><span class="mono muted">${known.length}</span></div>
    <div class="ptiles">${known.map(tile).join('')}</div>
    ${auto.length ? `<div class="sech sub"><h3>${t('p.others')}</h3><span class="mono muted">${auto.length}</span></div><div class="ptiles">${(allOpen ? auto : auto.slice(0, 6)).map(tile).join('')}</div>${!allOpen && auto.length > 6 ? `<button class="more" data-act="morePeople">${t('moreN', { n: auto.length - 6 })}</button>` : ''}` : ''}
  </section>`;
};

// Nel Personaggio: la cerchia, cioè le persone più vicine.
export const circleSection = list => {
  const near = list.filter(p => p.card && p.closeness && p.closeness <= 2);
  return near.length ? `<section class="blk ppl"><div class="sech"><h3>${t('p.circle')}</h3><span class="mono muted">${near.length}</span></div><div class="ptiles">${near.map(tile).join('')}</div></section>` : '';
};
