// Home "Oggi" (docs/design.md, tavola 4, alternativa D): solo disegno, nessuna scrittura.
import { FAMILY, missionContact, weight, estimate, closeXp, comboXp, addDays, isWaitStep, bareTitle, nextStep } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const dm = day => `${Number(day.slice(8, 10))}/${Number(day.slice(5, 7))}`;
export const HEX = 'M12 1.5 21.1 6.75v10.5L12 22.5 2.9 17.25V6.75Z';

export const familyOf = m => FAMILY[missionContact(m)] ?? null;

export const tag = (c, cls = '') => `<span class="tag ${cls}">${icon(c, 'ic')}${esc(t(`contact.${c}`))}</span>`;

export const weightMark = m => {
  const w = weight(m);
  if (m.boss) return `<span class="wt" aria-label="${t('boss')}">${icon('boss', 'ic s12')}</span>`;
  if (w === 'E') return `<span class="wt">${icon('evento', 'ic s12')}</span>`;
  return `<span class="wt" aria-label="${t('weight', { n: w })}">${[1, 2, 3].map(i => `<svg class="w${i <= w ? ' on' : ''}" viewBox="0 0 24 24"><path d="${HEX}"/></svg>`).join('')}</span>`;
};

export const whenLabel = (m, day) => {
  if (m.type === 'evento' && m.when) return m.when.slice(0, 10) === day ? m.when.slice(11, 16) : `${dm(m.when)} · ${m.when.slice(11, 16)}`;
  if (!m.due) return '';
  if (m.due < day) return t('overdue', { d: dm(m.due) });
  if (m.due === day) return t('dueToday');
  if (m.due === addDays(day, 1)) return t('dueTomorrow');
  return t('dueBy', { d: dm(m.due) });
};

export const metaLine = (m, extra = '') => `<span class="mono meta">${weightMark(m)}<span>${estimate(m)} min</span><span>+${closeXp(m)} XP</span>${extra}</span>`;

const clock = ms => {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600), mm = Math.floor(s / 60) % 60, ss = s % 60;
  return (h ? `${h}:${String(mm).padStart(2, '0')}` : `${mm}`) + `:${String(ss).padStart(2, '0')}`;
};

export const timerClock = timer => timer ? clock(Date.now() - timer.start) : '';

const stepBlock = m => {
  const steps = m.steps || [];
  const i = steps.findIndex(s => !s.done);
  if (i < 0) return '';
  const s = steps[i];
  const wait = isWaitStep(s);
  const done = steps.filter(x => x.done).length;
  return `<div class="step">
    <button class="tick${wait ? ' wait' : ''}" data-act="step" data-id="${esc(m.id)}" data-i="${i}" aria-label="${wait ? t('waitArrived') : t('stepDone')}">${wait ? glyph.clock : ''}</button>
    <span class="stxt"><span class="mono">${wait ? t('waiting') : done ? t('nextStep', { n: i + 1, tot: steps.length }) : t('firstStep')}</span><b>${esc(s.t)}</b></span>
  </div>`;
};

export const nowCard = (m, { day, timer, why = null, missions = {} }) => {
  if (!m) return `<div class="now empty"><b>${t('nothingNow')}</b></div>`;
  const c = missionContact(m);
  const running = timer && timer.missionId === m.id;
  return `<article class="now fam-${FAMILY[c]}" aria-label="${t('now')}" data-act="open" data-id="${esc(m.id)}">
    <div class="row1">${tag(c)}${reasonBadge(why, missions, m, day)}</div>
    <h2 class="ntitle">${esc(m.title)}</h2>
    ${metaLine(m)}
    ${stepBlock(m)}
    <div class="btns">
      ${running
        ? `<button class="go" data-act="stop"><span class="mono clk" id="clock">${timerClock(timer)}</span><span>${t('stop')}</span></button>
      <button class="done" data-act="close" data-id="${esc(m.id)}">${glyph.check}<span>${t('done')}</span></button>`
        : estimate(m) <= 15
          // Le cose corte si fanno e basta: Fatta è il bottone grande (review del 24/12).
          ? `<button class="go" data-act="close" data-id="${esc(m.id)}">${glyph.check}<span>${t('done')}</span></button>
      <button class="done" data-act="start" data-id="${esc(m.id)}">${glyph.play}<span>${t('start')}</span></button>`
          : `<button class="go" data-act="start" data-id="${esc(m.id)}">${glyph.play}<span>${t('start')}</span></button>
      <button class="done" data-act="close" data-id="${esc(m.id)}">${glyph.check}<span>${t('done')}</span></button>`}
    </div>
    ${running ? `<div class="dropl"><span class="mono">${t('o.dropQ')}</span><button class="lnk" data-act="discard">${t('o.drop')}</button></div>` : ''}
  </article>`;
};

export const linkWhy = link => {
  if (!link) return '';
  if (link.kind === 'people') return t('why.people', { v: link.value });
  if (link.kind === 'place') return link.value ? t('why.place', { n: link.value }) : t('why.samePlace');
  if (link.kind === 'ctx') return t('why.ctx', { v: t(`ctx.${link.value}`) });
  return t('why.story', { v: link.value });
};

const row = (i, missions, day) => {
  const m = i.id && missions[i.id];
  const dur = i.end - i.start;
  if (i.kind === 'walk' || i.kind === 'pause' || (i.kind === 'during' && !m)) {
    const label = i.kind === 'walk' ? t('walk') : i.kind === 'pause' ? t('pause') : t('content');
    return `<li class="thin${i.kind === 'during' ? ' sub' : ''}"><span class="mono tt">${hm(i.start)}</span><span class="dot" aria-hidden="true"></span><span class="mono">${label} · ${dur} min</span></li>`;
  }
  if (!m) return '';
  const c = missionContact(m);
  if (i.kind === 'now') {
    return `<li class="thin nowrow fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono tt">${hm(i.start)}</span><span class="dot" aria-hidden="true"></span><span class="mono"><b>${t('now')}</b> · ${esc(m.title)} · ${dur} min</span></li>`;
  }
  const sub = i.kind === 'chain' || i.kind === 'during';
  const combo = i.kind === 'chain' && i.combo ? `<span class="mono combo">+${comboXp(i.combo)} ${t('combo')}</span>` : '';
  const why = i.kind === 'chain' ? linkWhy(i.link) : i.kind === 'during' ? t('during') : '';
  const fixed = i.kind === 'event';
  return `<li class="blk fam-${FAMILY[c]}${sub ? ' sub' : ''}" data-act="open" data-id="${esc(m.id)}">
    <span class="mono tt">${hm(i.start)}</span>
    <span class="bar" aria-hidden="true"></span>
    <span class="bc"><span class="bt">${tag(c, 'tc')}${why ? `<span class="mono why">${esc(why)}</span>` : ''}${combo}</span><b>${esc(m.title)}</b><span class="mono meta">${fixed ? icon('evento', 'ic s12') + `<span>${t('event')}</span>` : weightMark(m)}<span>${dur} min</span>${fixed ? '' : `<span>+${closeXp(m)} XP</span>`}</span></span>
    ${fixed ? '' : `<button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button>`}
  </li>`;
};

export const PHONE_ROWS = 5;

export const daySection = (today, missions, claudeUrl, expanded = false) => {
  const title = today.planDayId !== today.day ? t('tomorrowDay') : t('theDay');
  const list = today.nowBlock ? [{ ...today.nowBlock, kind: 'now' }, ...today.items].sort((a, b) => a.start - b.start || (a.kind === 'now' ? -1 : 0)) : today.items;
  const html = list.map(i => row(i, missions, today.day)).filter(Boolean);
  const extra = html.length - PHONE_ROWS;
  const rows = html.map((r, k) => k >= PHONE_ROWS && !expanded ? r.replace('<li class="', '<li class="xtra ') : r).join('');
  return `<section class="daysec">
    <div class="sech"><h3>${title}</h3><a class="redo mono" href="${esc(claudeUrl)}" target="_blank" rel="noopener">${t('redo')}</a></div>
    ${rows ? `<ol class="dayline">${rows}</ol>` : `<p class="mono muted">${t('dayEmpty')}</p>`}
    ${extra > 0 && !expanded ? `<button class="moreday" data-act="moreDay">${t('wholeDay', { n: extra })}</button>` : ''}
  </section>`;
};

export const queueSection = (today, missions) => {
  if (!today.queue.length) return '';
  return `<section><div class="sech"><h3>${t('then')}</h3><span class="mono muted">${t('fromClaude')}</span></div><ol class="dayline">${today.queue.map(id => {
    const m = missions[id];
    const c = missionContact(m);
    return `<li class="blk fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono tt"></span><span class="bar" style="height:30px"></span><span class="bc">${tag(c, 'tc')}<b>${esc(m.title)}</b>${metaLine(m)}</span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${t('startThis', { v: m.title })}">${glyph.play}</button></li>`;
  }).join('')}</ol></section>`;
};

export const contactTiles = (contacts, title = t('contacts')) => `<section><div class="sech"><h3>${title}</h3></div><div class="tiles">${contacts.map(c =>
  `<button class="tile fam-${FAMILY[c.id]}" data-act="contact" data-c="${c.id}" aria-label="${esc(t('tileLabel', { name: t(`contact.${c.id}`), lv: c.level, n: c.open, xp: c.inLevel, need: c.toNext }))}">
    <span class="tn">${icon(c.id, 'ic s13')}${esc(t(`contact.${c.id}`))}</span>
    <span class="mono lv">Lv ${c.level} · ${c.open}</span>
    <span class="lbar"><i style="width:${Math.round(100 * c.inLevel / c.toNext)}%"></i></span>
  </button>`).join('')}</div></section>`;

export const wantedLine = w => w.stars
  ? `<button class="wanted wbtn" data-act="offOpen" aria-label="${esc(t('o.offN', { n: w.items.length }))}"><span class="stars" aria-hidden="true">${glyph.star.repeat(w.stars)}</span><span class="mono muted">${t('o.offN', { n: w.items.length })}</span>${glyph.chev}</button>`
  : `<p class="wanted wcalm"><span class="mono muted">${t('o.onTrack')}</span></p>`;

export const dayTitle = day => new Date(`${day}T12:00:00`).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric' }).replace(/^\w/, c => c.toUpperCase());

const NAV = ['today', 'missions', 'agenda', 'map'];
const READY = ['today', 'missions', 'agenda', 'map'];
export const navItems = (cls, active = 'today') => NAV.map(k => `<button class="${cls}${k === active ? ' on' : ''}"${!READY.includes(k) ? ' disabled aria-disabled="true"' : k === active ? ' aria-current="page" data-act="nav" data-tab="' + k + '"' : ' data-act="nav" data-tab="' + k + '"'}><svg class="nh" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg><span>${t(`nav.${k}`)}</span></button>`).join('');

// ---------- Oggi definitivo (grill-me del 22/12 sera) ----------
const LINE_FROM = 8 * 60, LINE_TO = 24 * 60;
const inH = (a, b) => { const d = b - a; return d < 60 ? t('o2.inMin', { n: d }) : t('o2.inH', { n: Math.round(d / 30) / 2 }); };
const pos = min => Math.max(0, Math.min(100, (100 * (min - LINE_FROM)) / (LINE_TO - LINE_FROM)));

// La linea del giorno: chiusa è una linea dalle 8 alle 24 con gli impegni; toccandola si espande in righe.
export const dayLine = (line, missions, day, open) => {
  const evs = [...line.passedEvents, ...line.events].sort((a, b) => a.start - b.start);
  if (!evs.length && !line.dues.length) return '';
  const next = line.events.find(e => e.start >= line.nowMin) || null;
  const dues = line.dues.length ? t(line.dues.length === 1 ? 'o2.duesOne' : 'o2.duesN', { n: line.dues.length }) : '';
  const short = v => v.length > 15 ? `${v.slice(0, 14).trim()}…` : v;
  const lead = next ? `${hm(next.start)} ${short(bareTitle(missions[next.id].title))} · ${inH(line.nowMin, next.start)}` : evs.length ? t(evs.length === 1 ? 'o2.eventsOne' : 'o2.eventsN', { n: evs.length }) : '';
  const sum = lead;
  const rows = [
    ...evs.map(e => { const m = missions[e.id]; const c = missionContact(m); return `<div class="lnrow fam-${FAMILY[c]}${e.done ? ' done' : ''}${next?.id === e.id ? ' lnext' : ''}" data-act="open" data-id="${esc(m.id)}"><span class="mono lnt">${hm(e.start)}</span><span class="lnbar"></span><span class="lnc"><b>${esc(bareTitle(m.title))}</b>${next?.id === e.id ? `<span class="mono">${inH(line.nowMin, e.start)}</span>` : e.done ? `<span class="mono">${t('o2.done')}</span>` : ''}</span></div>`; }),
    ...line.dues.map(x => { const m = missions[x.id]; const c = missionContact(m); return `<div class="lnrow due fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono lnt">${x.due === day ? t('o2.today') : t('o2.tomorrow')}</span><span class="lnbar o"></span><span class="lnc"><b>${esc(m.title)}</b><span class="mono">${t('o2.due')}</span></span></div>`; })
  ];
  // Dentro la data (grill-me del 24/12): una riga sottile sotto il titolo, senza riquadro; toccandola si apre l'elenco.
  return `<section class="dline${open ? ' open' : ''}">
    <button class="dlh" data-act="lineToggle" aria-expanded="${!!open}">
      <span class="dtrack" aria-hidden="true"><span class="dtl"></span>${[8, 12, 16, 20, 24].map(h => `<span class="dth mono" style="left:${pos(h * 60)}%">${h}</span>`).join('')}
      ${evs.map(e => `<span class="dte fam-${FAMILY[missionContact(missions[e.id])]}${e.done ? ' done' : ''}" style="left:${pos(e.start)}%;width:${Math.max(1.5, pos(e.end) - pos(e.start))}%"></span>`).join('')}
      ${line.nowMin >= LINE_FROM && line.nowMin <= LINE_TO ? `<span class="dtn" style="left:${pos(line.nowMin)}%"></span>` : ''}</span>
      <span class="dls">${sum ? `<span class="mono">${esc(sum)}</span>` : ''}${line.dues.length ? `<span class="rbadge rb-due" aria-label="${esc(dues)}" title="${esc(dues)}">${RB_CLOCK}<b>${line.dues.length}</b></span>` : ''}${glyph.chev}</span>
    </button>
    <div class="dlrows"><div class="dlri">${rows.join('')}</div></div>
  </section>`;
};

// Il motivo di una proposta (grill-me del 24/12): perché sta lì, in piccolo.
export const reasonLabel = (why, missions) => {
  if (!why) return '';
  if (why.kind === 'before') { const ev = missions[why.event]; return ev?.when ? t('nx.before', { t: ev.when.slice(11, 16) }) : ''; }
  if (why.kind === 'off') return why.day ? t('nx.off', { d: dm(why.day) }) : '';
  return t(`nx.${why.kind}`);
};

// Caselle al posto delle scritte (Pol, 24/12: infografico, iconico): perché una cosa è lì, con un'icona e poco testo.
const RB_CLOCK = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7.6V12l3 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const RB_HEX = `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>`;
const badge = (k, ico, text, label) => `<span class="rbadge rb-${k}" title="${esc(label)}" aria-label="${esc(label)}">${ico}${text ? `<b>${esc(text)}</b>` : ''}</span>`;
export const reasonBadge = (why, missions, m = null, day = null) => {
  const k = why?.kind;
  if (k === 'today') return badge('due', RB_CLOCK, t('rb.today'), t('nx.today'));
  if (k === 'tomorrow') return badge('soon', RB_CLOCK, t('rb.tomorrow'), t('nx.tomorrow'));
  if (k === 'off') return badge('late', glyph.star, why.day ? dm(why.day) : '', why.day ? t('nx.off', { d: dm(why.day) }) : t('o.offTitle'));
  if (k === 'before') { const ev = missions[why.event]; return ev?.when ? badge('ev', icon('evento', 'ic'), ev.when.slice(11, 16), t('nx.before', { t: ev.when.slice(11, 16) })) : ''; }
  if (k === 'main') return badge('main', RB_HEX, t('rb.main'), t('nx.main'));
  if (k === 'week') return badge('week', RB_HEX, t('rb.week'), t('nx.week'));
  if (k === 'queue') return badge('q', glyph.pen, t('rb.queue'), t('nx.queue'));
  // Senza motivo (timer, toccata): la data della missione, se c'è.
  if (m && day) {
    if (m.type === 'evento' && m.when) return badge('ev', icon('evento', 'ic'), m.when.slice(0, 10) === day ? m.when.slice(11, 16) : dm(m.when), whenLabel(m, day));
    if (m.due && m.due < day) return badge('late', glyph.star, dm(m.due), t('overdue', { d: dm(m.due) }));
    if (m.due === day) return badge('due', RB_CLOCK, t('rb.today'), t('dueToday'));
    if (m.due === addDays(day, 1)) return badge('soon', RB_CLOCK, t('rb.tomorrow'), t('dueTomorrow'));
    if (m.due) return badge('soon', RB_CLOCK, dm(m.due), t('dueBy', { d: dm(m.due) }));
  }
  return '';
};
const linkBadge = link => link ? badge('link', link.kind === 'people' ? icon('persone', 'ic') : link.kind === 'place' ? glyph.pin : RB_HEX, link.kind === 'place' ? (link.value ? `${link.value}′` : '') : String(link.kind === 'ctx' ? t(`ctx.${link.value}`) : link.value), linkWhy(link)) : '';

// Poi: 3 righe con il motivo (e l'aggancio ad Adesso con la combo), il titolo e il prossimo passo da spuntare.
export const thenSection = (then, missions) => !then.length ? '' : `<section class="thens"><div class="sech"><h3>${t('then')}</h3></div>
  ${then.map(x => { const m = missions[x.id]; if (!m) return ''; const c = missionContact(m);
    const badges = `${reasonBadge(x.why, missions)}${x.solo ? badge('solo', icon('persone', 'ic'), '', t('nx.solo')) : ''}${linkBadge(x.link)}${x.combo ? badge('combo', '', `+${comboXp(x.combo)}`, t('combo')) : ''}`;
    const st = nextStep(m);
    return `<div class="mrow trow fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mbar"></span><span class="mc">${badges ? `<span class="rbs">${badges}</span>` : ''}<b>${esc(m.title)}</b>${st
      ? `<span class="nstep"><button class="tick" data-act="step" data-id="${esc(m.id)}" data-i="${st.i}" aria-label="${esc(t('stepDone'))}"></button><span>${esc(st.t)}${st.min ? `<span class="mono"> · ${st.min} min</span>` : ''}</span></span>`
      : metaLine(m)}</span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button></div>`; }).join('')}</section>`;
