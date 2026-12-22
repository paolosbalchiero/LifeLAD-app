// Schermata Agenda rifatta (docs/design.md, grill-me del 21/12, tavola 9 con Saltati e scaduti B).
// Selettore Agenda | Calendario. Solo disegno: le azioni le fa app.js.
import { FAMILY, missionContact, estimate, closeXp, entryContact, bareTitle, linkName } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, dm, HEX, tag } from './today.js';

const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const hm = ms => new Date(ms).toLocaleTimeString(loc(), { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
const weekday = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'long', day: 'numeric', timeZone: 'UTC' });
const wdShort = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'short', timeZone: 'UTC' }).replace('.', '');
const cap = s => s.replace(/^\p{L}/u, c => c.toUpperCase());
const low = s => s.replace(/^\p{L}/u, c => c.toLowerCase());
const nextDay = d => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); };
export const dayName = (d, today) => d === today ? t('ag.today') : d === nextDay(today) ? t('ag.tomorrow') : cap(weekday(d));
const hmin = n => n >= 60 ? `${Math.floor(n / 60)} h${n % 60 ? ` ${String(n % 60).padStart(2, '0')}` : ''}` : `${n} min`;
const star = wanted => (id => wanted.has(id) ? `<span class="wst">${glyph.star}</span>` : '');

const evRow = (m, time) => {
  const c = missionContact(m);
  return `<div class="arow ev fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${time}</span><span class="abar"></span><span class="ac">${tag(c, 'tc')}<b>${esc(bareTitle(m.title))}</b><span class="mono muted">${icon('evento', 'ic s12')} ${t('ag.fixed')}${Number(m.mins) ? ` · ${m.mins} min` : ''}</span></span></div>`;
};
const dueRow = (m, wanted) => {
  const c = missionContact(m);
  return `<div class="arow dl fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${t('ag.due')}</span><span class="abar o"></span><span class="ac">${tag(c, 'tc')}<b>${star(wanted)(m.id)}${esc(m.title)}</b><span class="mono muted">${estimate(m)} min · +${closeXp(m)} XP</span></span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button></div>`;
};

// Il prossimo impegno: chiuso (quando, cosa, dove, quante cose prima) o espanso (pronto per l'impegno).
const nextCard = (b, { missions, open }) => {
  const n = b.next;
  const m = missions[n.id];
  const c = missionContact(m);
  const when = n.inDays === 0 ? t('ag.today') : n.inDays === 1 ? t('ag.tomorrow') : t('ag.inDays', { n: n.inDays });
  const late = n.before.some(id => missions[id].due && missions[id].due < b.day);
  const head = `<div class="srow1">${tag(c, 'tc')}${icon('evento', 'ic s13')}</div>
    <div class="when"><b>${when}</b><span>${t('ag.at', { v: n.time })}</span></div>
    <h2>${esc(bareTitle(m.title))}</h2>
    ${n.where || n.before.length ? `<div class="wline mono">${n.where ? `<span>${glyph.pin}${esc(n.where)}${n.walk ? ` · ${t('ag.walk', { n: n.walk })}` : ''}</span>` : ''}${n.before.length ? `<span class="${late ? 'warn' : ''}">${t('ag.beforeN', { n: n.before.length })}</span>` : ''}</div>` : ''}`;
  if (!open) return `<div class="ncard fam-${FAMILY[c]}" data-act="nextToggle" role="button" tabindex="0" aria-expanded="false">${head}<span class="tapx">${glyph.chev}</span></div>`;
  return `<div class="ncard exp fam-${FAMILY[c]}" data-act="nextToggle" role="button" tabindex="0" aria-expanded="true">${head}
    ${n.ready.length ? `<div class="nsec" data-act="noop"><span class="mono">${t('ag.ready')}</span>${n.ready.map(s => `<div class="pstep"><button class="tick" data-act="step" data-id="${esc(m.id)}" data-i="${s.i}" aria-label="${t('stepDone')}"></button><span>${esc(s.t)}</span>${s.min ? `<span class="mono">${s.min}′</span>` : '<span></span>'}</div>`).join('')}</div>` : ''}
    ${n.before.length ? `<div class="nsec" data-act="noop"><span class="mono">${t('ag.beforeT')}</span>${n.before.map(id => { const x = missions[id]; return `<button class="bi" data-act="open" data-id="${esc(id)}">${icon(missionContact(x), 'ic s12')}<span>${esc(x.title)}</span><span class="mono${x.due && x.due < b.day ? ' warn' : ''}">${x.due ? (x.due === b.day ? low(t('ag.today')) : dm(x.due)) : ''}</span></button>`; }).join('')}</div>` : ''}
    ${n.links.length ? `<div class="nlinks">${n.links.map(u => `<a class="nlk" href="${esc(u)}" target="_blank" rel="noopener" data-act="noop">${esc(linkName(u) || u)} ↗</a>`).join('')}</div>` : ''}
    <div class="nfoot"><button class="obtn" data-act="open" data-id="${esc(m.id)}">${t('ag.openSheet')}</button><span class="tapx up">${glyph.chev}</span></div>
  </div>`;
};

// Saltati e scaduti: righe compatte; toccandone una compaiono Fatta, Sposta, Non serve, Apri.
const lateMeta = (m, b) => `<span class="warn">${m.type === 'evento' ? t('ag.missedOn', { d: dm(m.when.slice(0, 10)) }) : t('ag.overdueOn', { d: dm(m.due) })}</span><span>${estimate(m)} min</span><span>+${closeXp(m)} XP</span>${b.late.need.includes(m.id) ? `<span class="needi">${t('ag.needBefore')}</span>` : ''}`;
export const lateRow = (m, b, { open, wanted }) => {
  const c = missionContact(m);
  return `<div class="lrow2 fam-${FAMILY[c]}${open ? ' on' : ''}">
    <button class="lr" data-act="lateRow" data-id="${esc(m.id)}" aria-expanded="${!!open}"><span class="lsb"></span><span class="lc"><b>${star(wanted)(m.id)}${esc(bareTitle(m.title))}</b><span class="lmeta"><span class="ci">${icon(c, 'ic s12')}</span><span class="mono meta">${lateMeta(m, b)}</span></span></span>${open ? '' : '<span class="dots" aria-hidden="true">•••</span>'}</button>
    ${open ? `<div class="lbtns"><button class="b fill" data-act="close" data-id="${esc(m.id)}" data-force="1">${glyph.check}${t('done')}</button><button class="b" data-act="move" data-id="${esc(m.id)}">${t('ag.move')}</button><button class="b" data-act="settle" data-how="drop" data-id="${esc(m.id)}">${t('ag.drop')}</button><button class="b ghost" data-act="open" data-id="${esc(m.id)}">${t('sheet.open')}</button></div>` : ''}
  </div>`;
};

const lateSection = (b, ctx) => {
  if (!b.late.ids.length) return '';
  const n = b.next;
  const fit = !n ? '' : b.late.mins <= b.late.free
    ? t('ag.lateFits', { d: `${low(dayName(n.day, b.today))} ${n.time}` })
    : t('ag.lateTight', { d: `${low(dayName(n.day, b.today))} ${n.time}`, f: hmin(b.late.free) });
  return `<section class="blk alate"><div class="sech"><h3>${t('ag.late')}</h3><span class="mono muted">${b.late.ids.length}</span></div>
    <p class="mono muted fit">${t('ag.lateTot', { t: hmin(b.late.mins) })}${fit ? ` · ${fit}` : ''}</p>
    ${b.late.ids.map(id => lateRow(ctx.missions[id], b, { open: ctx.lateOpen === id, wanted: ctx.wanted })).join('')}</section>`;
};

const hexDay = (c, { today, out = false, sel = false }) => `<button class="hd${c.day === today ? ' today' : ''}${out ? ' out' : ''}${sel ? ' pick' : ''}" data-act="day" data-day="${c.day}" aria-pressed="${sel}" aria-label="${esc(cap(weekday(c.day)))}${c.xp ? `, +${c.xp} XP` : ''}${c.events.length ? `, ${t('ag.eventsN', { n: c.events.length })}` : ''}${c.dues ? `, ${t('ag.duesN', { n: c.dues })}` : ''}${c.late ? `, ${t('ag.lateN', { n: c.late })}` : ''}">
  <svg viewBox="0 0 24 24" class="dh l${c.day <= today ? c.level : 0}" aria-hidden="true"><path d="${HEX}"/><text x="12" y="15.5" text-anchor="middle">${Number(c.day.slice(8, 10))}</text></svg>
  <span class="marks">${c.events.map(() => '<i class="mk-ev"></i>').join('')}${c.dues ? '<i class="mk-dl"></i>' : ''}${c.late ? '<i class="mk-lt"></i>' : ''}</span></button>`;

// Il giorno toccato nel calendario, sotto il mese (niente foglio sopra).
const dayPanel = (dd, b, ctx) => {
  const { missions, wanted, showLog } = ctx;
  const minsLine = Object.entries(dd.mins).map(([c, n]) => `<span class="chip">${icon(c, 'ic s13')}${esc(t(`contact.${c}`))} · ${n} min</span>`).join('');
  const kindLabel = e => e.kind === 'mission' ? t('ag.kMission') : e.kind === 'time' ? t('ag.kTime', { n: e.mins || 0 }) : e.tag === 'start' ? t('ag.kStart') : e.tag === 'combo' ? t('combo') : e.kind;
  return `<div class="dpanel">
    <div class="sech"><h3>${esc(dayName(dd.day, b.today))} <span class="mono muted">${dm(dd.day)}</span></h3><span class="dhr">${dd.past || dd.isToday ? `<span class="xp">+${dd.xp} XP</span>` : ''}${dd.day >= b.today ? `<button class="dplus" data-act="plusOpen" data-day="${dd.day}" data-label="${esc(t('plus.ctxDay', { v: `${dayName(dd.day, b.today)} ${dm(dd.day)}` }))}" aria-label="${t('plus.addDay')}">${glyph.plus}</button>` : ''}</span></div>
    ${dd.events.length || dd.dues.length ? `<div class="blk">${dd.events.map(e => evRow(missions[e.id], e.time)).join('')}${dd.dues.map(id => dueRow(missions[id], wanted)).join('')}</div>` : ''}
    ${dd.late.length ? `<div class="blk"><span class="mono warn">${t('ag.lateHere')}</span>${dd.late.map(id => lateRow(missions[id], b, { open: ctx.lateOpen === id, wanted })).join('')}</div>` : ''}
    ${minsLine ? `<div class="chips">${minsLine}</div>` : ''}
    ${dd.closed.length ? `<div class="blk"><div class="sech"><h3 class="sm">${t('ag.doneT')}</h3><span class="mono muted">${t('ag.doneN', { n: dd.closed.length })}</span></div>
      ${dd.closed.map(x => { const m = missions[x.id]; const c = missionContact(m); return `<div class="arow done fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${hm(x.t)}</span><span class="abar"></span><span class="ac">${tag(c, 'tc')}<b>${esc(m.title)}</b></span></div>`; }).join('')}</div>` : ''}
    ${!dd.events.length && !dd.dues.length && !dd.late.length && !dd.entries.length ? `<p class="mono muted">${t('ag.empty')}</p>` : ''}
    ${dd.entries.length ? `<div class="blk"><button class="pill${showLog ? ' on' : ''}" data-act="showLog" aria-pressed="${showLog}">${t('ag.logN', { n: dd.entries.length })}</button>
      ${showLog ? `<div class="loglist">${dd.entries.map(e => { const c = entryContact(e.contact); return `<div class="le fam-${FAMILY[c] ?? 'making'}"><span class="mono at">${hm(e.t)}</span><span class="dot"></span><span class="lt"><b>${esc(e.label || '')}</b><span class="mono muted">${esc(kindLabel(e))}</span></span><span class="mono lx">+${e.xp || 0}</span><span class="lebtn"><button class="unl" data-act="entryEdit" data-day="${dd.day}" data-e="${esc(e.id)}">${t('me.fix')}</button><button class="unl" data-act="rmEntry" data-day="${dd.day}" data-e="${esc(e.id)}">${t('undo')}</button></span></div>`; }).join('')}</div>` : ''}</div>` : ''}
  </div>`;
};

export const agendaPage = (b, ctx, { view, nextOpen, dd }) => {
  const { missions, wanted } = ctx;
  const seg = `<div class="seg" role="tablist">${['list', 'cal'].map(v => `<button role="tab" aria-selected="${view === v}" class="${view === v ? 'on' : ''}" data-act="agView" data-v="${v}">${t(v === 'list' ? 'ag.viewList' : 'ag.viewCal')}</button>`).join('')}</div>`;
  const head = `<div class="mhead"><h1>${t('nav.agenda')}</h1><span class="mono muted">${t('ag.summary2', { a: b.counts.upcoming, b: b.counts.late })}</span></div>${seg}`;
  if (view === 'cal') {
    const monthName = cap(new Date(`${b.month.first}T12:00:00Z`).toLocaleDateString(loc(), { month: 'long', year: 'numeric', timeZone: 'UTC' }));
    return `${head}
    <section class="blk amo"><div class="mnav"><button class="arr" data-act="mo" data-d="-1" aria-label="${t('ag.prev')}">${glyph.back}</button><b>${esc(monthName)}</b><button class="arr nx" data-act="mo" data-d="1" aria-label="${t('ag.nextW')}">${glyph.back}</button></div>
      <div class="mgrid">${b.month.cells.slice(0, 7).map(c => `<span class="mono wdh">${wdShort(c.day)}</span>`).join('')}${b.month.cells.map(c => hexDay(c, { today: b.day, out: c.out, sel: c.day === dd.day })).join('')}</div>
      <div class="legend mono muted"><span><svg viewBox="0 0 24 24" class="dh l3"><path d="${HEX}"/></svg>${t('ag.xpDone')}</span><span><i class="mk-ev"></i>${t('ag.fixed')}</span><span><i class="mk-dl"></i>${t('ag.dueWord')}</span><span><i class="mk-lt"></i>${t('ag.lateWord')}</span></div></section>
    <section class="blk aday">${dayPanel(dd, b, ctx)}</section>`;
  }
  return `${head}
  ${b.next ? `<section class="blk anext">${nextCard(b, { missions, open: nextOpen })}</section>` : ''}
  ${lateSection(b, ctx)}
  <section class="blk atl"><div class="sech"><h3>${t('ag.twoWeeks')}</h3></div>
    ${b.timeline.map(x => `<div class="tday${x.day === b.today ? ' today' : ''}"><button class="th" data-act="day" data-day="${x.day}"><b>${esc(dayName(x.day, b.today))}</b><span class="mono muted">${dm(x.day)}</span></button>
      ${x.events.map(id => evRow(missions[id], missions[id].when.slice(11, 16))).join('')}${x.dues.map(id => dueRow(missions[id], wanted)).join('')}
      ${!x.events.length && !x.dues.length ? `<p class="mono muted">${t('ag.nothing')}</p>` : ''}</div>`).join('')}</section>`;
};

// Sposta: Oggi, Domani, dopo il prossimo impegno, o un giorno a scelta.
export const moveHtml = (m, { today, next }) => {
  const c = missionContact(m);
  const after = next && next.day > nextDay(today) ? nextDay(next.day) : null;
  const opts = [[today, t('ag.today')], [nextDay(today), t('ag.tomorrow')], ...(after ? [[after, t('ag.moveAfter', { d: cap(weekday(after)) })]] : [])];
  return `<div class="veil ask-veil" data-act="moveShut"><div class="ask mv fam-${FAMILY[c]}" role="dialog" aria-modal="true" aria-labelledby="mvT" data-act="noop">
    <div class="row1">${tag(c)}<button class="x" data-act="moveShut" aria-label="${t('close')}">${glyph.close}</button></div>
    <h2 id="mvT">${esc(t('ag.moveTitle', { v: bareTitle(m.title) }))}</h2>
    <div class="mvopts">${opts.map(([d, l]) => `<button class="done" data-act="moveTo" data-day="${d}">${esc(l)}</button>`).join('')}</div>
    <div class="mvpick"><input id="moveDay" type="date" min="${today}" value="${nextDay(today)}" aria-label="${t('ag.movePick')}"><button class="go" data-act="moveToPick">${t('ag.move')}</button></div>
  </div></div>`;
};
