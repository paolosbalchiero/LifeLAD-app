// Schermata Missioni: cosa posso fare ora (grill-me critico del 26/12/2026, docs/design.md "Missioni: cosa posso fare ora").
// In cima un gruppo per storyline (per data più vicina) con le prime 3 fattibili adesso, poi le sciolte per contatto; in
// fondo le storyline senza niente da fare ora, col motivo, e le finite. Toccando la testata un gruppo si apre sul posto.
// Solo disegno e movimenti: i calcoli sono in core/roads.js, le azioni le fa app.js.
import { FAMILY, bareTitle, doableNow, NOW_SHOW } from '../core/index.js';
import { branchView, mrow, nm, dmy } from './branches.js';
import { t } from './i18n.js';
import { icon, glyph, lad } from './draw.js';
import { esc } from './today.js';

const fam = s => `fam-${FAMILY[s.contact]}`;
const CHEV = '<svg class="gl ngc" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Il motivo in breve per una storyline senza niente da fare ora.
const why = w => !w ? '' : w.kind === 'event' && w.at ? t('ng.event', { d: `${dmy(w.at)} ${w.at.slice(11, 16)}` }) : w.kind === 'later' && w.day ? t('ng.from', { d: dmy(w.day) })
  : w.kind === 'wait' ? t('ng.wait') : w.kind === 'with' ? t('ng.with', { v: w.who.join(', ') }) : w.kind === 'session' ? t('ng.session') : w.kind === 'blocked' ? t('ng.blocked') : t('ng.notNow');
const rows = (ids, ctx, key) => `<ol class="ngl">${ids.slice(0, NOW_SHOW).map(id => mrow(ctx.missions[id], ctx)).join('')}${ids.length > NOW_SHOW ? `<li class="ngmore"><button class="mono" data-act="road" data-s="${esc(key)}">+${ids.length - NOW_SHOW}</button></li>` : ''}</ol>`;
const head = (key, label, count, open) => `<button class="ngh" data-act="road" data-s="${esc(key)}" aria-expanded="${open}"><b>${label}</b><span class="mono">${count}</span>${CHEV}</button>`;
// Una storyline con una sola missione aperta è una riga sola, che apre la scheda.
const one = (s, ctx, cls = '') => {
  const m = ctx.missions[s.one], same = bareTitle(m.title).toLowerCase().startsWith(s.name.toLowerCase());
  return `<section class="ng ng1 ${fam(s)}${cls}"><button class="ngh" data-act="open" data-id="${esc(m.id)}"><b>${esc(s.name)}</b>${same ? '' : `<span class="ngt">${nm(m)}</span>`}<span class="mono">${s.done}/${s.total}</span></button></section>`;
};
const story = (s, ctx, open) => {
  const key = `s:${s.name}`, on = open === key;
  if (s.one) return one(s, ctx);
  return `<section class="ng ${fam(s)}${on ? ' open' : ''}">${head(key, esc(s.name), `${s.done}/${s.total}`, on)}${on ? branchView(s.name, ctx) : rows(s.ids, ctx, key)}</section>`;
};
const contact = (g, ctx, open) => {
  const key = `c:${g.c}`, on = open === key, can = id => doableNow(ctx.missions[id], ctx.missions, ctx.nowMs, ctx.day);
  return `<section class="ng fam-${FAMILY[g.c]}${on ? ' open' : ''}">${head(key, `${icon(g.c, 'ic')}${esc(t(`contact.${g.c}`))}`, g.all.length, on)}${on ? `<ol class="ngl">${g.all.map(id => mrow(ctx.missions[id], { ...ctx, off: !can(id) })).join('')}</ol>` : rows(g.ids, ctx, key)}</section>`;
};
const idle = (s, ctx, open) => {
  const key = `s:${s.name}`, on = open === key;
  const line = `<span class="ngbar"></span><b>${esc(s.name)}</b><span class="mono">${why(s.why)}</span><span class="mono">${s.done}/${s.total}</span>`;
  if (s.one) return `<li class="ngi ${fam(s)}"><button data-act="open" data-id="${esc(s.one)}">${line}</button></li>`;
  return `<li class="ngi ${fam(s)}${on ? ' open' : ''}"><button data-act="road" data-s="${esc(key)}" aria-expanded="${on}">${line}</button>${on ? `<div class="ngip">${branchView(s.name, ctx)}</div>` : ''}</li>`;
};
const finished = (r, ctx, open) => {
  if (!r.finished.length) return '';
  const on = open === 'fin';
  return `<li class="ngi ngf${on ? ' open' : ''}"><button data-act="road" data-s="fin" aria-expanded="${on}"><span class="ngbar"></span><b>${t('ng.finished')}</b><span></span><span class="mono">${glyph.check} ${r.finished.length}</span></button>
    ${on ? `<ol class="ngl">${r.finished.map(s => `<li class="nwr ${fam(s)}" data-act="openStory" data-id="${esc(s.first)}" role="button" tabindex="0"><span>${esc(s.name)}</span><span class="mono">${s.total}</span></li>`).join('')}</ol>` : ''}</li>`;
};

const lens = on => `<button class="lens" data-act="lens" aria-pressed="${on}" aria-label="${esc(t('searchPh'))}">${on ? glyph.close : glyph.search}</button>`;
export const missionsHero = ({ lensOpen }) => `<button class="ladbtn mlad" data-act="openMe" aria-label="Lad">${lad({ state: 'pronto', size: 78, label: 'Lad' })}</button><h1>${t('nav.missions')}</h1>${lens(lensOpen)}`;
// Scorrendo resta questa: il Lad riporta in cima.
export const missionsStick = () => `<button class="msl" data-act="nav" data-tab="missions" aria-label="${t('nav.missions')}">${lad({ state: 'pronto', size: 44, label: '' })}</button><div></div>${lens(false)}`;

export const missionsPage = (r, ctx, { open, lead = '' }) => `${lead}<div class="ngs">
  ${r.stories.map(s => story(s, ctx, open)).join('')}
  ${r.contacts.map(g => contact(g, ctx, open)).join('')}
  </div>${r.idle.length || r.finished.length ? `<ol class="ngis">${r.idle.map(s => idle(s, ctx, open)).join('')}${finished(r, ctx, open)}</ol>` : ''}`;
