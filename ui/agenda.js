// Schermata Agenda (docs/design.md, tavola 7, A con la settimana di B). Solo disegno: le azioni le fa app.js.
import { FAMILY, missionContact, estimate, closeXp, entryContact } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, dm, HEX, tag } from './today.js';

const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const hm = ms => new Date(ms).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
const weekday = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', timeZone: 'UTC' });
const wdShort = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
const cap = s => s.replace(/^\p{L}/u, c => c.toUpperCase());
export const dayName = (d, today) => d === today ? t('ag.today') : d === nextDay(today) ? t('ag.tomorrow') : cap(weekday(d));
const nextDay = d => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };

const evRow = (m, time) => {
  const c = missionContact(m);
  return `<div class="arow ev fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${time}</span><span class="abar"></span><span class="ac">${tag(c, 'tc')}<b>${esc(m.title)}</b><span class="mono muted">${icon('evento', 'ic s12')} ${t('ag.fixed')} · ${Number(m.mins) || 60} min</span></span></div>`;
};
const dueRow = (m, wanted) => {
  const c = missionContact(m);
  return `<div class="arow dl fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${t('ag.due')}</span><span class="abar o"></span><span class="ac">${tag(c, 'tc')}<b>${wanted.has(m.id) ? `<span class="wst">${glyph.star}</span>` : ''}${esc(m.title)}</b><span class="mono muted">${estimate(m)} min · +${closeXp(m)} XP</span></span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button></div>`;
};

const hexDay = (c, { today, out = false, sel = false }) => `<button class="hd${c.day === today ? ' today' : ''}${out ? ' out' : ''}${sel ? ' sel' : ''}" data-act="day" data-day="${c.day}" aria-label="${esc(cap(weekday(c.day)))}${c.xp ? `, +${c.xp} XP` : ''}${c.events.length ? `, ${t('ag.eventsN', { n: c.events.length })}` : ''}${c.dues ? `, ${t('ag.duesN', { n: c.dues })}` : ''}">
  <svg viewBox="0 0 24 24" class="dh l${c.day <= today ? c.level : 0}" aria-hidden="true"><path d="${HEX}"/><text x="12" y="15.5" text-anchor="middle">${Number(c.day.slice(8, 10))}</text></svg>
  <span class="marks">${c.events.map(() => '<i class="mk-ev"></i>').join('')}${c.dues ? '<i class="mk-dl"></i>' : ''}</span></button>`;

export const agendaPage = (b, { missions, wanted }) => {
  const n = b.next;
  const nm = n && missions[n.id];
  const nc = nm && missionContact(nm);
  const when = !n ? '' : n.inDays === 0 ? t('ag.today') : n.inDays === 1 ? t('ag.tomorrow') : t('ag.inDays', { n: n.inDays });
  const monthName = cap(new Date(`${b.month.first}T12:00:00Z`).toLocaleDateString(loc(), { month: 'long', year: 'numeric', timeZone: 'UTC' }));
  return `<div class="mhead"><h1>${t('nav.agenda')}</h1><span class="mono muted">${t('ag.summary', { a: b.counts.upcoming, b: b.counts.dues })}</span></div>
  ${nm ? `<section class="blk anext"><div class="sech"><h3>${t('ag.next')}</h3></div>
    <div class="ncard fam-${FAMILY[nc]}" data-act="open" data-id="${esc(nm.id)}">
      <div class="srow1">${tag(nc, 'tc')}<span class="mono">${icon('evento', 'ic s12')} ${t('ag.fixed')}</span></div>
      <div class="when"><b>${when}</b><span>${t('ag.at', { v: n.time })}</span></div>
      <h2>${esc(nm.title)}</h2>
      ${n.before.length ? `<div class="before"><span class="mono">${t('ag.before', { n: n.before.length })}${n.late ? ` · ${t('ag.late', { n: n.late })}` : ''}</span>
        ${n.before.slice(0, 3).map(id => { const m = missions[id]; return `<button class="bi" data-act="open" data-id="${esc(id)}">${icon(missionContact(m), 'ic s12')}<span>${esc(m.title)}</span><span class="mono${m.due < b.day ? ' late' : ''}">${dm(m.due)}</span></button>`; }).join('')}
        ${n.before.length > 3 ? `<span class="mono">${t('moreN', { n: n.before.length - 3 })}</span>` : ''}</div>` : ''}
    </div></section>` : ''}
  <section class="blk atl"><div class="sech"><h3>${t('ag.twoWeeks')}</h3></div>
    ${b.timeline.map(x => `<div class="tday${x.day === b.today ? ' today' : ''}"><button class="th" data-act="day" data-day="${x.day}"><b>${esc(dayName(x.day, b.today))}</b><span class="mono muted">${dm(x.day)}</span></button>
      ${x.events.map(id => evRow(missions[id], missions[id].when.slice(11, 16))).join('')}${x.dues.map(id => dueRow(missions[id], wanted)).join('')}
      ${!x.events.length && !x.dues.length ? `<p class="mono muted">${t('ag.nothing')}</p>` : ''}</div>`).join('')}</section>
  <section class="blk awk"><div class="sech"><h3>${t('ag.week', { a: dm(b.week.start), b: dm(b.week.days[6].day) })}</h3><span class="arrows"><button data-act="wk" data-d="-1" aria-label="${t('ag.prev')}">${glyph.back}</button><button data-act="wk" data-d="1" aria-label="${t('ag.nextW')}">${glyph.back}</button></span></div>
    <div class="wstrip">${b.week.days.map(c => `<div class="wd"><span class="mono">${wdShort(c.day)}</span>${hexDay(c, { today: b.day })}<span class="mono xs">${c.day < b.day ? (c.xp ? `+${c.xp}` : '·') : c.events[0] ?? (c.dues ? t('ag.duesShort', { n: c.dues }) : '')}</span></div>`).join('')}</div></section>
  <section class="blk amo"><div class="sech"><h3>${esc(monthName)}</h3><span class="arrows"><button data-act="mo" data-d="-1" aria-label="${t('ag.prev')}">${glyph.back}</button><button data-act="mo" data-d="1" aria-label="${t('ag.nextW')}">${glyph.back}</button></span></div>
    <div class="mgrid">${b.month.cells.slice(0, 7).map(c => `<span class="mono wdh">${wdShort(c.day)}</span>`).join('')}${b.month.cells.map(c => hexDay(c, { today: b.day, out: c.out })).join('')}</div>
    <div class="legend mono muted"><span><svg viewBox="0 0 24 24" class="dh l3"><path d="${HEX}"/></svg>${t('ag.xpDone')}</span><span><i class="mk-ev"></i>${t('ag.fixed')}</span><span><i class="mk-dl"></i>${t('ag.dueWord')}</span></div></section>`;
};

export const daySheet = (dd, { missions, wanted, today, showLog }) => {
  const minsLine = Object.entries(dd.mins).map(([c, n]) => `<span class="chip">${icon(c, 'ic s13')}${esc(t(`contact.${c}`))} · ${n} min</span>`).join('');
  const kindLabel = e => e.kind === 'mission' ? t('ag.kMission') : e.kind === 'time' ? t('ag.kTime', { n: e.mins || 0 }) : e.tag === 'start' ? t('ag.kStart') : e.tag === 'combo' ? t('combo') : e.kind;
  return `<div class="veil msheet-veil dsheet-veil" data-act="dayShut"><div class="msheet dsheet" role="dialog" aria-modal="true" aria-label="${esc(dayName(dd.day, today))}" data-act="noop">
    <span class="grab" aria-hidden="true"></span>
    <div class="sech dtop"><h2>${esc(dayName(dd.day, today))} <span class="mono muted">${dm(dd.day)}</span></h2>${dd.past || dd.isToday ? `<span class="xp">+${dd.xp} XP</span>` : ''}<button class="x" data-act="dayShut" aria-label="${t('close')}">${glyph.close}</button></div>
    ${dd.events.length || dd.dues.length ? `<section class="blk">${dd.events.map(e => evRow(missions[e.id], e.time)).join('')}${dd.dues.map(id => dueRow(missions[id], wanted)).join('')}</section>` : ''}
    ${minsLine ? `<div class="chips">${minsLine}</div>` : ''}
    ${dd.closed.length ? `<section class="blk"><div class="sech"><h3>${t('ag.done')}</h3><span class="mono muted">${t('ag.doneN', { n: dd.closed.length })}</span></div>
      ${dd.closed.map(x => { const m = missions[x.id]; const c = missionContact(m); return `<div class="arow done fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${hm(x.t)}</span><span class="abar"></span><span class="ac">${tag(c, 'tc')}<b>${esc(m.title)}</b></span></div>`; }).join('')}</section>` : ''}
    ${!dd.events.length && !dd.dues.length && !dd.entries.length ? `<p class="mono muted">${t('ag.empty')}</p>` : ''}
    ${dd.entries.length ? `<section class="blk"><button class="pill${showLog ? ' on' : ''}" data-act="showLog" aria-pressed="${showLog}">${t('ag.logN', { n: dd.entries.length })}</button>
      ${showLog ? `<div class="loglist">${dd.entries.map(e => { const c = entryContact(e.contact); return `<div class="le fam-${FAMILY[c] ?? 'making'}"><span class="mono at">${hm(e.t)}</span><span class="dot"></span><span class="lt"><b>${esc(e.label || '')}</b><span class="mono muted">${esc(kindLabel(e))}</span></span><span class="mono lx">+${e.xp || 0}</span><button class="unl" data-act="rmEntry" data-day="${dd.day}" data-e="${esc(e.id)}">${t('undo')}</button></div>`; }).join('')}</div>` : ''}</section>` : ''}
  </div></div>`;
};
