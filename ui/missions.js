// Righe delle missioni, ricerca e scheda del contatto. La schermata Missioni è in ui/roads.js. Solo disegno: le azioni le fa app.js.
import { FAMILY, missionContact, estimate, closeXp, isBlocked, perWeek, weekRuns } from '../core/index.js';
import { t } from './i18n.js';
import { glyph, lad } from './draw.js';
import { esc, dm, HEX, weightMark } from './today.js';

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
    ...(m.tappa ? [] : [`${estimate(m)} min`, `+${closeXp(m)} XP`])
  ].filter(Boolean);
  const why = blocked ? (missions[m.prereqId]?.status !== 'done' && missions[m.prereqId] ? t('sheet.blockedPrereq', { v: missions[m.prereqId].title }) : m.prereqText ? t('sheet.blockedText', { v: m.prereqText }) : t('blocked')) : '';
  return `<div class="mrow fam-${FAMILY[c]}${blocked ? ' lock' : ''}${m.status === 'done' ? ' closed' : ''}" data-act="open" data-id="${esc(m.id)}">
    <span class="mbar"></span>
    <span class="mc"><b>${wanted.has(m.id) ? `<span class="wst">${star}</span>` : ''}${esc(m.title)}</b><span class="mono meta">${weightMark(m)}${bits.map(x => `<span>${x}</span>`).join('')}</span>${why ? `<span class="mono lk">${glyph.lock}<span>${esc(why)}</span></span>` : ''}</span>
    ${blocked || m.status === 'done' ? '' : `<button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button>`}
  </div>`;
};

export const searchBox = (b, filters) => `<section class="blk srch">
  <label class="search">${glyph.search}<input id="q" type="search" autocomplete="off" placeholder="${t('searchPh')}" aria-label="${t('searchPh')}"></label>
  <div class="pills">${[['blocked', t('fBlocked', { n: b.counts.blocked })], ['repeat', t('fRepeat', { n: b.counts.repeat })], ['done', t('fDone')], ...(filters.offN || filters.off ? [['off', t('fOff', { n: filters.offN || 0 })]] : []), ...(filters.ctx ? [['ctx', `${t(`ctx.${filters.ctx}`)} ✕`]] : [])].map(([k, label]) =>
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
