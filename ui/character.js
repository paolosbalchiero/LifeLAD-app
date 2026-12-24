// Personaggio (grill-me del 22/12): Stagione, Come sto, Cosa hai fatto, Livelli, Streak, Trofei. Solo disegno.
import { FAMILY, missionContact, entryContact, OLD_TO_LAD, LAD_CONTACTS, LAD_TO_OLD } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph, lad } from './draw.js';
import { esc, dm, HEX, tag, contactTiles } from './today.js';

const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const wd = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
const dayLong = (d, today) => d === today ? t('ag.today') : new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', month: 'short', timeZone: 'UTC' }).replace(/^\p{L}/u, c => c.toUpperCase());
const fmtH = h => h == null ? '—' : String(Math.round(h * 10) / 10).replace('.', lang() === 'it' ? ',' : '.');
const hex = (on, cls = '') => `<svg viewBox="0 0 24 24" class="mhx${on ? ' on' : ''} ${cls}" aria-hidden="true"><path d="${HEX}"/></svg>`;

const head = (me, streak, ladState) => `<div class="mtopbar"><button class="backlink" data-act="meBack">${glyph.back}${t('nav.today')}</button></div>
  <div class="mehead"><button class="melad" data-act="replay" aria-label="Lad">${lad({ state: ladState, size: 76, label: 'Lad' })}</button>
    <div class="mehi"><h1>${esc(me?.name || 'Pol')}</h1><button class="mono muted mestr" data-act="det" data-k="streak">${t('me.streak', { n: streak.current, b: streak.best })}</button>
    <button class="wk7" data-act="det" data-k="streak" aria-label="Streak">${streak.week.map(x => `<span class="wkd${x.active ? ' on' : ''}${x.future ? ' fut' : ''}">${hex(x.active)}<span class="mono">${wd(x.day).slice(0, 1)}</span></span>`).join('')}</button></div></div>`;

const seasonCard = s => !s ? '' : `<section class="blk mseason"><div class="sech"><h3>${esc(s.name)}</h3><span class="mono muted">${t('me.left', { n: s.left })}</span></div>
  ${s.goals.map(g => {
    const pct = g.done ? 100 : g.total ? Math.round(100 * g.closed / g.total) : g.sleep?.marked ? Math.round(100 * g.sleep.onTime / g.sleep.marked) : 0;
    const sub = g.done ? t('me.goalDone') : [g.total ? t('me.storyN', { s: g.story, a: g.closed, b: g.total }) : '', g.sleep ? t('me.nights', { a: g.sleep.onTime, b: g.sleep.marked }) : '', !g.total && !g.sleep ? t('me.noLink') : ''].filter(Boolean).join(' · ');
    const go = g.next ? ` data-act="openStory" data-id="${esc(g.next)}"` : '';
    return `<button class="goal${g.done ? ' done' : ''}"${go}${go ? '' : ' disabled'}><span class="gt"><b>${g.done ? glyph.check : ''}${esc(g.title)}</b><span class="mono muted">${esc(sub)}</span></span><span class="gbar"><i style="width:${pct}%"></i></span></button>`;
  }).join('')}</section>`;

const howCard = (rows, need) => {
  const mx = Math.max(9, ...rows.map(r => r.sleepH || 0));
  return `<section class="blk mhow"><div class="sech"><h3>${t('me.how')}</h3>${need ? `<button class="mono lnk2" data-act="ckOpen">${t('me.markToday')}</button>` : ''}</div>
  <div class="hw7">${rows.map(r => `<button class="hwd" data-act="det" data-k="nights" data-id="${r.day}"><span class="hcol">${r.sleepH != null ? `<i style="height:${Math.round(100 * r.sleepH / mx)}%"></i>` : '<i class="no"></i>'}</span><b class="mono">${fmtH(r.sleepH)}</b>
    <span class="edots" aria-label="${t('me.energy')}">${[1, 2, 3, 4, 5].map(n => `<em class="${r.energy != null && n <= r.energy ? 'on' : ''}"></em>`).join('')}</span>
    <span class="mono st">${r.steps != null ? (r.steps >= 1000 ? `${Math.round(r.steps / 100) / 10}k` : r.steps) : '—'}</span><span class="mono dn">${wd(r.day)} ${Number(r.day.slice(8))}</span></button>`).join('')}</div>
  <div class="hlegend mono muted"><span><i class="lg s"></i>${t('me.sleepH')}</span><span><i class="lg e"></i>${t('me.energy')}</span><span>${t('me.steps')}</span></div></section>`;
};

const diaryCard = (d, today) => `<section class="blk mdiary"><div class="sech"><h3>${t('me.diary')}</h3><span class="mono muted">${t('me.weekXp', { n: d.weekXp })}</span></div>
  ${d.week.length ? `<div class="dweek">${d.week.map(x => `<span class="dwc fam-${FAMILY[x.c]}">${icon(x.c, 'ic')}<b class="mono">+${x.xp}</b>${x.mins ? `<span class="mono">${x.mins}′</span>` : ''}</span>`).join('')}</div>` : ''}
  <div class="ddays">${d.days.filter(x => x.xp || x.day === today).map(x => `<button class="dday" data-act="diaryDay" data-day="${x.day}"><span class="ddn"><b>${esc(dayLong(x.day, today))}</b><span class="mono muted">${[x.closed ? t('me.closedN', { n: x.closed }) : '', x.mins ? `${x.mins} min` : ''].filter(Boolean).join(' · ') || t('me.nothing')}</span>${x.labels.length ? `<span class="dlab">${x.labels.map(esc).join(' · ')}</span>` : ''}</span><span class="mono dxp">+${x.xp}</span></button>`).join('')}</div></section>`;

const trophyCard = list => `<section class="blk mtro"><div class="sech"><h3>${t('me.trophies')}</h3><span class="mono muted">${list.filter(x => x.done).length}/${list.length}</span></div>
  <div class="trs">${list.map(x => `<button class="tro${x.done ? ' on' : ''}" data-act="det" data-k="trophy" data-id="${x.id}">${hex(x.done, 'tx')}<span><b>${esc(x.title)}</b>${x.left ? `<span class="mono muted">${esc(x.left)}</span>` : ''}</span></button>`).join('')}</div></section>`;

export const characterPage = ({ me, streak, season, how, needCheckin, diaryData, contacts, trophyList, ladState, today, circle = '' }) => `${head(me, streak, ladState)}
  ${seasonCard(season)}
  ${howCard(how, needCheckin)}
  ${circle}
  <section class="blk mlv">${contactTiles(contacts, t('me.levels'))}</section>
  ${trophyCard(trophyList)}`;

// ---------- check-in del mattino in Oggi ----------
const BEDS = ['23:30', '00:30', '01:00', '01:30', '02:30'];
const WAKES = ['08:00', '08:30', '09:00', '09:30', '10:30'];
const pick = (f, opts, cur) => `<div class="ckq">${opts.map(v => `<button class="${cur === v ? 'on' : ''}" data-act="ckSet" data-f="${f}" data-v="${v}">${v}</button>`).join('')}<input class="ckt" type="time" data-ck="${f}" value="${cur && !opts.includes(cur) ? cur : ''}" aria-label="${t(`me.${f}`)}"></div>`;
const scale = (f, cur) => `<div class="cks">${[1, 2, 3, 4, 5].map(n => `<button class="${cur === n ? 'on' : ''}" data-act="ckSet" data-f="${f}" data-v="${n}">${n}</button>`).join('')}</div>`;
export const checkinCard = (ck, { sleepH, watch }) => `<section class="ckin">
  <div class="ckh"><b>${t('me.ckTitle')}</b><button class="ckx" data-act="ckSkip" aria-label="${t('me.ckSkip')}" title="${t('me.ckSkip')}">${glyph.close}</button></div>
  ${watch ? `<span class="mono muted">${t('me.fromWatch')}</span>` : ''}
  <div class="ckr"><span class="mono">${t('me.bed')}</span>${pick('bed', BEDS, ck.bed)}</div>
  <div class="ckr"><span class="mono">${t('me.wake')}</span>${pick('wake', WAKES, ck.wake)}</div>
  <div class="ckr"><span class="mono">${t('me.energy')}</span>${scale('energy', ck.energy)}</div>
  ${ck.more ? `<div class="ckr"><span class="mono">${t('me.mood')}</span>${scale('mood', ck.mood)}</div>` : `<button class="mono lnk2 ckmore" data-act="ckMore">${t('me.addMood')}</button>`}
  <button class="ckgo" data-act="ckSave"${ck.energy ? '' : ' disabled'}>${glyph.check}<span>${t('me.ckSave')}</span>${sleepH != null ? `<span class="mono">${t('me.sleptH', { h: fmtH(sleepH) })}</span>` : ''}</button>
</section>`;

// ---------- correggere una voce ----------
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
  </div></div>`;
};
