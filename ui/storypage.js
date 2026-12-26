// La pagina della storyline ad albero (grill-me del 26/12/2026, docs/design.md "Storyline ad albero").
// Testata col nome → la riga delle fatte, che si apre → la main quest in cima con la data e i giorni che mancano,
// sotto i rami aperti rientrati sul sentiero (ogni ramo con quante chiuse su quante); la missione in evidenza è una
// scheda piena col prossimo passo da spuntare. La main quest e le tappe hanno il loro +: la nuova porta lì.
import { gameDay, FAMILY, missionContact, estimate, isWaitStep } from '../core/index.js';
import { t } from './i18n.js';
import { glyph, icon } from './draw.js';
import { tagTo, esc, dm, HEX } from './today.js';

const hex = (cls = '') => `<svg class="sphx${cls ? ` ${cls}` : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>`;
const DIAMOND = '<svg class="spdi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5 20.5 12 12 20.5 3.5 12Z"/></svg>';
const nm = m => m.short || m.title;
const dateOf = m => m.aim || m.when || m.due || '';
const left = (at, day) => {
  const n = Math.round((Date.parse(at.slice(0, 10)) - Date.parse(day)) / 864e5);
  return n < 0 ? `<em class="splate">${t('st.late')}</em>` : n === 0 ? t('st.today') : n === 1 ? t('st.tomorrow') : t('st.days', { n });
};
const initials = people => String(people || '').split(/,|\s+e\s+|\//).map(x => x.trim()).filter(Boolean).slice(0, 3);
const who = m => { const p = initials(m.people); return p.length ? `<span class="spwho">${p.map(x => `<i>${esc(x[0].toUpperCase())}</i>`).join('')}</span>` : ''; };
const addTo = (m, story, c) => `<button class="spplus" data-act="plusOpen" data-story="${esc(story)}" data-to="${esc(m.id)}" data-c="${esc(c)}" data-label="${esc(t('st.addTo', { v: nm(m) }))}" aria-label="${esc(t('st.addTo', { v: nm(m) }))}">${glyph.plus}</button>`;

// La missione in evidenza: titolo, durata e il prossimo passo da spuntare.
const focusCard = (m, blocked) => {
  const steps = m.steps || [], i = steps.findIndex(s => !s.done), s = steps[i];
  return `<div class="spnow" data-act="open" data-id="${esc(m.id)}" role="button" tabindex="0">
    <span class="mono spnt">${blocked ? glyph.lock : ''}${estimate(m)} min</span><b>${esc(nm(m))}</b>
    ${s ? `<span class="spns"><button class="spnb" data-act="step" data-id="${esc(m.id)}" data-i="${i}" aria-label="${esc(t('stepDone'))}">${isWaitStep(s) ? glyph.clock : ''}</button><span>${esc(s.t)}</span></span>` : ''}</div>`;
};

export const storyPageHtml = ({ p, missions, day, all }) => {
  const any = missions[p.main] || missions[p.focus] || missions[p.done.at(-1)] || missions[p.dropped[0]];
  if (!any) return null;
  const c = missionContact(any), fam = FAMILY[c], blocked = new Set(p.blocked);
  const count = n => n.total > 1 ? `<span class="spct mono">${n.done}/${n.total}</span>` : '';
  const right = (m, n) => blocked.has(m.id) && !n.kids.length ? `<span class="spr">${glyph.lock}</span>` : `<span class="spr">${count(n)}${who(m)}</span>`;
  const branch = n => {
    const m = missions[n.id], open = m.status !== 'done';
    const kids = n.kids.length ? `<ol class="sptree">${n.kids.map(branch).join('')}</ol>` : '';
    if (n.id === p.focus) return `<li class="spfoc">${hex('me')}${focusCard(m, blocked.has(m.id))}${kids}</li>`;
    const mark = m.tappa ? DIAMOND : hex(open ? '' : 'd');
    return `<li class="spn${m.tappa ? ' sptp' : ''}${blocked.has(m.id) && !n.kids.length ? ' splk' : ''}"><div class="sprow" data-act="open" data-id="${esc(m.id)}">${mark}<span class="sptt">${esc(nm(m))}</span>${right(m, n)}${m.tappa && open ? addTo(m, p.name, c) : ''}</div>${kids}</li>`;
  };
  const root = n => {
    const m = missions[n.id];
    if (n.id !== p.main) return `<ol class="sptree sptop">${branch(n)}</ol>`;
    const d = dateOf(m);
    return `<div class="spmain" data-act="open" data-id="${esc(m.id)}" role="button" tabindex="0">
        <span class="spmi">${icon('boss', 'ic')}</span><b>${esc(nm(m))}</b>
        ${d ? `<span class="spmd mono"><b>${dm(d)}</b>${left(d, day)}</span>` : ''}${m.status !== 'done' ? addTo(m, p.name, c) : ''}</div>
      ${n.kids.length ? `<ol class="sptree sptop">${n.kids.map(branch).join('')}</ol>` : ''}`;
  };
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
    ${p.roots.map(root).join('')}
    ${p.main ? '' : `<button class="spadd" data-act="plusOpen" data-story="${esc(p.name)}" data-c="${esc(c)}" data-label="${esc(t('plus.ctxStory', { v: p.name }))}" aria-label="${esc(t('plus.newIn', { v: p.name }))}">${glyph.plus}</button>`}
  </div></div>`;
};
