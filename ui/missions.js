// Schermata Missioni (docs/design.md, tavola 6, A con "manca 1"). Solo disegno: le azioni le fa app.js.
import { FAMILY, missionContact, estimate, closeXp, isBlocked, perWeek, weekRuns } from '../core/index.js';
import { t } from './i18n.js';
import { icon, glyph, lad } from './draw.js';
import { followBtn } from './tiles.js';
import { esc, dm, HEX, tag, weightMark } from './today.js';

const star = glyph.star;
const hexes = (n, d, max = 14) => {
  const shown = Math.min(n, max);
  const filled = Math.round(d * shown / n);
  return `<span class="hexrow" aria-hidden="true">${Array.from({ length: shown }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < filled ? 'd' : 't'}"><path d="${HEX}"/></svg>`).join('')}</span>`;
};
const dueText = (due, day, long = true) => !due ? '' : due < day
  ? `<span class="late">${long ? t('overdue', { d: dm(due) }) : dm(due)}</span>`
  : long ? t('dueBy', { d: dm(due) }) : dm(due);

export const missionRow = (m, { day, missions, nowMs, wanted }) => {
  const c = missionContact(m);
  const blocked = isBlocked(m, missions, nowMs);
  const steps = m.steps || [];
  const bits = [
    m.due && m.status !== 'done' ? dueText(m.due, day) : '',
    perWeek(m) && m.status !== 'done' ? `<span class="wkn" aria-label="${esc(t('weekN', { a: weekRuns(m, day), b: perWeek(m) }))}">${hexes(perWeek(m), Math.min(perWeek(m), weekRuns(m, day)))}${t('weekN', { a: weekRuns(m, day), b: perWeek(m) })}</span>` : '',
    steps.length ? t('stepsN', { a: steps.filter(s => s.done).length, b: steps.length }) : '',
    `${estimate(m)} min`, `+${closeXp(m)} XP`
  ].filter(Boolean);
  const why = blocked ? (missions[m.prereqId]?.status !== 'done' && missions[m.prereqId] ? t('sheet.blockedPrereq', { v: missions[m.prereqId].title }) : m.prereqText ? t('sheet.blockedText', { v: m.prereqText }) : t('blocked')) : '';
  return `<div class="mrow fam-${FAMILY[c]}${blocked ? ' lock' : ''}${m.status === 'done' ? ' closed' : ''}" data-act="open" data-id="${esc(m.id)}">
    <span class="mbar"></span>
    <span class="mc"><b>${wanted.has(m.id) ? `<span class="wst">${star}</span>` : ''}${esc(m.title)}</b><span class="mono meta">${weightMark(m)}${bits.map(x => `<span>${x}</span>`).join('')}</span>${why ? `<span class="mono lk">${glyph.lock}<span>${esc(why)}</span></span>` : ''}</span>
    ${blocked || m.status === 'done' ? '' : `<button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button>`}
  </div>`;
};

// Percorso a esagoni (review del 24/12; niente persone sulla copertina, Pol 24/12): un esagono per missione, pieni i fatti, il prossimo è il Lad con
// l'accessorio della famiglia, lucchetto sulle bloccate; ogni passo si tocca e apre la sua scheda.
const blockWhy = (m, missions) => missions[m.prereqId] && missions[m.prereqId].status !== 'done'
  ? t('sheet.blockedPrereq', { v: missions[m.prereqId].title }) : m.prereqText ? t('sheet.blockedText', { v: m.prereqText }) : t('blocked');
const storyPath = (s, { missions, nowMs }) => {
  const list = s.ids.map(id => missions[id]).filter(Boolean);
  const open = list.filter(m => m.status !== 'done');
  const blocked = open.filter(m => isBlocked(m, missions, nowMs));
  const next = open.find(m => m.id === s.next);
  // Stesso ordine della scheda (core/story.js): le bloccate restano al loro posto sulla strada.
  const steps = list.map(m => [m, m.status === 'done' ? 'd' : m === next ? 'n' : blocked.includes(m) ? 'b' : 't']);
  const fam = FAMILY[s.contact];
  return { steps, blocked: blocked.filter(m => m !== next), html: `<div class="spath" role="list">${steps.map(([m, k]) => `<button class="sp ${k}" role="listitem" data-act="open" data-id="${esc(m.id)}" aria-label="${esc(`${m.title} · ${t(`sp.${k}`)}`)}">${k === 'n'
    ? lad({ family: fam, size: 30, label: '' })
    : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>${k === 'b' ? `<span class="splk">${glyph.lock}</span>` : ''}`}</button>`).join('')}</div>` };
};

const storyCard = (s, { day, missions, nowMs, network }, big) => {
  const next = s.next && missions[s.next];
  const left = s.left ? `<span class="left">${s.left === 1 ? t('missingOne') : t('missingN', { n: s.left })}</span>` : '';
  return `<div class="scard fam-${FAMILY[s.contact]}${big ? '' : ' mini'}"${next ? ` data-act="openStory" data-id="${esc(next.id)}"` : ''} role="button" tabindex="0" aria-label="${esc(s.name)}">
    <div class="srow1">${tag(s.contact, 'tc')}<span class="mono">${s.wanted ? `<span class="wst">${star}</span>${s.wanted} · ` : ''}${dueText(s.due, day, big)}</span></div>
    <div class="sname"><b>${esc(s.name)}</b><span class="mono">${s.done}/${s.total}</span>${followBtn(s.name, !!s.followed)}</div>
    ${big ? (() => {
      const p = storyPath(s, { missions, nowMs });
      const b0 = p.blocked[0];
      return `${p.html}${left ? `<div class="sprog">${left}</div>` : ''}
    ${next ? `<button class="snext" data-act="open" data-id="${esc(next.id)}"><span class="mono">${t('nextOne')}</span><b>${esc(next.title)}</b><span class="mono meta">${weightMark(next)}<span>${estimate(next)} min</span><span>+${closeXp(next)} XP</span></span></button>` : ''}
    ${b0 ? `<button class="sblk" data-act="open" data-id="${esc(b0.id)}"><span class="mono">${glyph.lock}${p.blocked.length > 1 ? t('sp.blockedN', { n: p.blocked.length }) : t('sp.blockedOne')}</span><b>${esc(b0.title)}</b><span class="mono">${esc(blockWhy(b0, missions))}</span></button>` : ''}
`;
    })() : `<div class="sprog">${hexes(s.total, s.done, 10)}${left}</div>`}
  </div>`;
};

const tiles = contacts => `<div class="tiles">${contacts.map(c =>
  `<button class="tile fam-${FAMILY[c.id]}" data-act="contact" data-c="${c.id}" aria-label="${esc(t('contactTile', { name: t(`contact.${c.id}`), n: c.open, s: c.stories }))}">
    <span class="tn">${icon(c.id, 'ic s13')}${esc(t(`contact.${c.id}`))}</span>
    <span class="mono lv">${t('openN', { n: c.open })}</span>
    <span class="mono lv">${t('storiesN', { n: c.stories })}</span>
  </button>`).join('')}</div>`;

// Titolo e numeri stanno sopra il Cerca; il resto (missionsTop) sotto, e sparisce mentre si cerca.
export const missionsHead = b => {
  // Caselle con icona e numero (Pol, 24/12: niente scritte di riepilogo): in movimento, ferme, aperte.
  const ICO = {
    mv: glyph.play,
    st: '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="5" width="4.2" height="14" rx="1.2"/><rect x="13.8" y="5" width="4.2" height="14" rx="1.2"/></svg>',
    op: `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>`
  };
  const box = (k, n, label, target) => `<button class="mbox mbox-${k}" data-act="toSec" data-sec="${target}" aria-label="${esc(`${n} ${label}`)}" title="${esc(label)}">${ICO[k]}<b>${n}</b></button>`;
  return `<h1>${t('nav.missions')}</h1><div class="mboxes">${box('mv', b.moving.length, t('moving'), 'mov')}${box('st', b.still.length, t('still'), 'stl')}${box('op', b.counts.open, t('openWord'), 'con')}</div>`;
};

export const missionsTop = (b, ctx, { stillOpen, lead = '' }) => {
  const STILL = 6;
  const still = stillOpen ? b.still : b.still.slice(0, STILL);
  return `${lead}
  ${b.moving.length ? `<section class="blk mov" id="sec-mov"><div class="sech"><h3>${t('moving')}</h3></div>${b.moving.map(s => storyCard(s, ctx, true)).join('')}</section>` : ''}
  ${b.still.length ? `<section class="blk stl" id="sec-stl"><div class="sech"><h3>${t('still')}</h3></div><div class="sgrid">${still.map(s => storyCard(s, ctx, false)).join('')}</div>${!stillOpen && b.still.length > STILL ? `<button class="more" data-act="moreStill">${t('moreN', { n: b.still.length - STILL })}</button>` : ''}</section>` : ''}
  <section class="blk con" id="sec-con"><div class="sech"><h3>${t('contacts')}</h3></div>${tiles(b.contacts)}</section>`;
};

export const offHoursSection = (ids, ctx) => !ids.length ? '' : `<section class="blk offh"><div class="sech"><h3>${t('offHours')}</h3></div>${ids.map(id => missionRow(ctx.missions[id], ctx)).join('')}</section>`;

export const searchBox = (b, filters) => `<section class="blk srch">
  <label class="search">${glyph.search}<input id="q" type="search" autocomplete="off" placeholder="${t('searchPh')}" aria-label="${t('searchPh')}"></label>
  <div class="pills">${[['blocked', t('fBlocked', { n: b.counts.blocked })], ['repeat', t('fRepeat', { n: b.counts.repeat })], ['done', t('fDone')], ...(filters.ctx ? [['ctx', `${t(`ctx.${filters.ctx}`)} ✕`]] : [])].map(([k, label]) =>
    `<button class="pill${filters[k] ? ' on' : ''}" data-act="filter" data-f="${k}" aria-pressed="${!!filters[k]}">${label}</button>`).join('')}</div>
</section>`;

export const results = (ids, ctx, { limit, asked }) => {
  if (!asked) return '';
  if (!ids.length) return `<p class="mono muted">${t('noResults')}</p>`;
  return `<div class="sech"><h3>${ids.length === 1 ? t('resultsOne') : t('resultsN', { n: ids.length })}</h3></div>${ids.slice(0, limit).map(id => missionRow(ctx.missions[id], ctx)).join('')}${ids.length > limit ? `<button class="more" data-act="moreRes">${t('moreN', { n: ids.length - limit })}</button>` : ''}`;
};

// Contatto e filtro sono schede del sentiero, come tutte le altre (Pol, 25/12).
export const listSheetHtml = (label, inner) => `<div class="veil msheet-veil" data-act="shut"><div class="msheet psheet csheet" role="dialog" aria-modal="true" aria-label="${esc(label)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>${inner}</div></div>`;
export const contactPage = (cb, ctx, { showClosed, family, top = '' }) => {
  const name = t(`contact.${cb.id}`);
  const LIMIT = 4;
  return `<div class="chead fam-${family}">${lad({ state: 'pronto', family, size: 56, label: 'Lad' })}<div><h1>${esc(name)}</h1><span class="mono">${t('contactSummary', { n: cb.open, s: cb.stories.length, lv: cb.level })}</span></div><button class="cplus" data-act="plusOpen" data-c="${cb.id}" data-label="${esc(t('plus.ctxContact', { v: name }))}" aria-label="${esc(t('plus.newAt', { v: name }))}">${glyph.plus}</button></div>${top}
  ${cb.next ? `<section class="blk"><div class="sech"><h3>${t('nextOne').replace(/^\w/, c => c.toUpperCase())}</h3></div>${missionRow(ctx.missions[cb.next], ctx)}</section>` : ''}
  ${cb.stories.map(s => `<section class="blk fam-${FAMILY[s.contact]}"><div class="sech" data-act="storyName" data-s="${esc(s.name)}" role="button" tabindex="0"><h3>${esc(s.name)}</h3><span class="mono muted">${s.done}/${s.total}${s.left ? ` · ${s.left === 1 ? t('missingOne') : t('missingN', { n: s.left })}` : ''}</span></div>${hexes(s.total, s.done, 20)}${s.mine.slice(0, ctx.openStories?.has(s.name) ? 99 : LIMIT).map(id => missionRow(ctx.missions[id], ctx)).join('')}${s.mine.length > LIMIT && !ctx.openStories?.has(s.name) ? `<button class="more" data-act="moreStory" data-s="${esc(s.name)}">${t('moreN', { n: s.mine.length - LIMIT })}</button>` : ''}</section>`).join('')}
  ${cb.loose.length ? `<section class="blk"><div class="sech"><h3>${t('noStory')}</h3><span class="mono muted">${cb.loose.length}</span></div>${cb.loose.slice(0, ctx.openStories?.has('') ? 99 : 5).map(id => missionRow(ctx.missions[id], ctx)).join('')}${cb.loose.length > 5 && !ctx.openStories?.has('') ? `<button class="more" data-act="moreStory" data-s="">${t('moreN', { n: cb.loose.length - 5 })}</button>` : ''}</section>` : ''}
  <section class="blk">${cb.closed.length ? `<div class="pills"><button class="pill${showClosed ? ' on' : ''}" data-act="showClosed" aria-pressed="${showClosed}">${t('closedN', { n: cb.closed.length })}</button></div>` : ''}
  ${showClosed ? cb.closed.slice(0, 30).map(id => missionRow(ctx.missions[id], ctx)).join('') : ''}</section>`;
};
