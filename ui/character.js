// Personaggio (grill-me del 25/12): andamento, Stagione, Livelli, Trofei; il diario è l'Agenda. Solo disegno.
import { trendSection } from './trend.js';
import { FAMILY, entryContact, OLD_TO_LAD, LAD_CONTACTS } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph, lad } from './draw.js';
import { esc, HEX, tag } from './today.js';
import { ladLogo } from './ladlogos.js';

const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const wd = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
const dayLong = (d, today) => d === today ? t('ag.today') : new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/^\p{L}/u, c => c.toUpperCase());
const fmtH = h => h == null ? '—' : String(Math.round(h * 10) / 10).replace('.', lang() === 'it' ? ',' : '.');
const hex = (on, cls = '') => `<svg viewBox="0 0 24 24" class="mhx${on ? ' on' : ''} ${cls}" aria-hidden="true"><path d="${HEX}"/></svg>`;

const head = (me, streak) => `<div class="mehead"><div class="mehi"><h1>${esc(me?.name || 'Pol')}</h1><button class="mono muted mestr" data-act="det" data-k="streak">${t('me.streak', { n: streak.current, b: streak.best })}</button>
    <button class="wk7" data-act="det" data-k="streak" aria-label="Streak">${streak.week.map(x => `<span class="wkd${x.active ? ' on' : ''}${x.future ? ' fut' : ''}">${hex(x.active)}<span class="mono">${wd(x.day).slice(0, 1)}</span></span>`).join('')}</button></div><button class="x" data-act="meShut" aria-label="${t('close')}">${glyph.close}</button></div>`;

const seasonCard = s => !s ? '' : `<section class="blk mseason"><div class="sech"><h3>${esc(s.name)}</h3><span class="mono muted">${t('me.left', { n: s.left })}</span></div>
  ${s.goals.map(g => {
    const pct = g.done ? 100 : g.total ? Math.round(100 * g.closed / g.total) : g.sleep?.marked ? Math.round(100 * g.sleep.onTime / g.sleep.marked) : 0;
    const sub = g.done ? t('me.goalDone') : [g.total ? t('me.storyN', { s: g.story, a: g.closed, b: g.total }) : '', g.sleep ? t('me.nights', { a: g.sleep.onTime, b: g.sleep.marked }) : '', !g.total && !g.sleep ? t('me.noLink') : ''].filter(Boolean).join(' · ');
    const go = g.next ? ` data-act="openStory" data-id="${esc(g.next)}"` : '';
    return `<button class="goal${g.done ? ' done' : ''}"${go}${go ? '' : ' disabled'}><span class="gt"><b>${g.done ? glyph.check : ''}${esc(g.title)}</b><span class="mono muted">${esc(sub)}</span></span><span class="gbar"><i style="width:${pct}%"></i></span></button>`;
  }).join('')}</section>`;

// Livelli e trofei in una riga sola; i trofei si aprono toccandola.
const levelsRow = contacts => `<section class="blk"><div class="sech"><h3>${t('me.levels')}</h3></div><div class="lvr">${contacts.map(c => `<button class="lvc fam-${FAMILY[c.id]}" data-act="contact" data-c="${c.id}" aria-label="${esc(t('tileLabel', { name: t(`contact.${c.id}`), lv: c.level, n: c.open, xp: c.inLevel, need: c.toNext }))}">${icon(c.id, 'ic')}<b class="mono">${c.level}</b><i><u style="width:${Math.round(100 * c.inLevel / c.toNext)}%"></u></i></button>`).join('')}</div></section>`;
const trophyCard = (list, open) => `<section class="blk mtro"><button class="trr" data-act="trophies" aria-expanded="${open}"><h3>${t('me.trophies')}</h3><span class="trx" aria-hidden="true">${[...list].sort((a, b) => b.done - a.done).map(x => hex(x.done)).join('')}</span><span class="mono muted">${list.filter(x => x.done).length}/${list.length}</span>${glyph.chev}</button>
  ${open ? `<div class="trs">${list.map(x => `<button class="tro${x.done ? ' on' : ''}" data-act="det" data-k="trophy" data-id="${x.id}">${hex(x.done, 'tx')}<span><b>${esc(x.title)}</b>${x.left ? `<span class="mono muted">${esc(x.left)}</span>` : ''}</span></button>`).join('')}</div>` : ''}</section>`;

// I LAD (Pol, 29/12, variante 4B): i loghi dei fratelli del Lad col nome; CookLAD apre la sua sezione, gli altri arrivano.
const LAD_ROW = [['cook', 'Cook'], ['train', 'Train'], ['home', 'Home']];
const ladsRow = () => `<section class="blk melads">${LAD_ROW.map(([k, n]) => `<button class="mlad" data-act="ladOpen" data-lad="${k}" aria-label="${n}LAD">${ladLogo(k, 64, `me${k}`)}<b>${n}</b></button>`).join('')}</section>`;

// Il foglio appeso in alto (Pol, 25/12): il Lad lo tira giù (ui/ladjump.js) e resta sul bordo in basso a fare da maniglia.
export const meSheet = ({ me, streak, season, trendData, contacts, trophyList, trophyOpen, ladState, ladFamily }) => `<div class="veil msheet-veil me-veil" data-act="meShut" data-top><div class="msheet mebox" role="dialog" aria-modal="true" aria-label="${esc(me?.name || 'Pol')}" data-act="noop">
  <div class="mescroll">${head(me, streak)}
  ${trendSection(trendData)}
  ${ladsRow()}
  ${seasonCard(season)}
  ${levelsRow(contacts)}
  ${trophyCard(trophyList, trophyOpen)}</div>
  <div class="mebar"><button class="melad" data-act="replay" aria-label="Lad">${lad({ state: ladState, family: ladFamily, size: 58, label: 'Lad' })}</button><span class="grab" aria-hidden="true"></span></div></div></div>`;

export const entrySheet = (e, { missions, day }) => {
  const when = new Date(e.t);
  const pad = n => String(n).padStart(2, '0');
  const local = `${when.toLocaleDateString('en-CA', { timeZone: 'Europe/Rome' })}T${when.toLocaleTimeString('en-GB', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' })}`;
  const opts = Object.values(missions).filter(m => m.id === e.missionId || m.status !== 'done' || (m.doneAt && Math.abs(m.doneAt - e.t) < 3 * 864e5))
    .sort((a, b) => (a.id === e.missionId ? -1 : b.id === e.missionId ? 1 : a.title.localeCompare(b.title)));
  const c = entryContact(e.contact);
  return `<div class="veil ask-veil" data-act="entryShut"><div class="ask mvsheet esheet${c ? ` fam-${FAMILY[c]}` : ''}" role="dialog" aria-modal="true" aria-labelledby="esT" data-act="noop">
    <div class="row1">${c ? tag(c) : '<span></span>'}<button class="x" data-act="entryShut" aria-label="${t('close')}">${glyph.close}</button></div>
    <h2 id="esT">${esc(t('me.fixTitle', { v: e.label || '' }))}</h2>
    <label class="ef"><span class="mono">${t('me.when')}</span><input type="datetime-local" id="eWhen" value="${local}"></label>
    ${e.kind === 'time' ? `<label class="ef"><span class="mono">${t('me.mins')}</span><input type="number" id="eMins" min="1" max="600" inputmode="numeric" value="${e.mins || ''}"></label>` : ''}
    ${e.kind === 'mission' || e.kind === 'time' ? `<label class="ef"><span class="mono">${t('me.mission')}</span><select id="eMission">${e.kind === 'time' ? `<option value=""${e.missionId ? '' : ' selected'}>${t('me.noMission')}</option>` : ''}${opts.map(m => `<option value="${esc(m.id)}"${m.id === e.missionId ? ' selected' : ''}>${esc(m.title.slice(0, 70))}</option>`).join('')}</select></label>` : ''}
    ${e.kind === 'time' ? `<label class="ef"><span class="mono">${t('me.contact')}</span><select id="eContact">${LAD_CONTACTS.map(k => `<option value="${k}"${OLD_TO_LAD[e.contact] === k || e.contact === k ? ' selected' : ''}>${esc(t(`contact.${k}`))}</option>`).join('')}</select></label>` : ''}
    <button class="go" data-act="entrySave" data-day="${day}" data-e="${esc(e.id)}">${glyph.check}<span>${t('plus.go.save')}</span></button>
    ${e.kind === 'mission' ? '' : `<button class="delbtn" data-act="entryDel" data-day="${day}" data-e="${esc(e.id)}">${t('plus.remove')}</button>`}
  </div></div>`;
};
