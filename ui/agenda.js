// Schermata Agenda rifatta (docs/design.md, grill-me del 21/12, tavola 9 con Saltati e scaduti B).
// Selettore Agenda | Calendario. Solo disegno: le azioni le fa app.js.
import { PHASES, phaseOf, phaseFits, FAMILY, missionContact, estimate, closeXp, entryContact, bareTitle, linkName } from '../core/index.js';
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

const evRow = (m, { time, done, xp }) => {
  const c = missionContact(m);
  return `<div class="arow ev${done ? ' evok' : ''} fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${time}</span><span class="abar"></span><span class="ac">${tag(c, 'tc')}<b>${done && !m.dropped ? `${glyph.check} ` : ''}${esc(bareTitle(m.title))}</b><span class="mono muted">${icon('evento', 'ic s12')} ${m.dropped ? t('sheet.dropped') : t('ag.fixed')}${!m.dropped && Number(m.mins) ? ` · ${m.mins} min` : ''}</span></span>${xp != null ? `<span class="mono ax">+${xp}</span>` : ''}</div>`;
};
const dueRow = (m, wanted) => {
  const c = missionContact(m);
  return `<div class="arow dl fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${t('ag.due')}</span><span class="abar o"></span><span class="ac">${tag(c, 'tc')}<b>${star(wanted)(m.id)}${esc(m.title)}</b><span class="mono muted">${estimate(m)} min · +${closeXp(m)} XP</span></span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button></div>`;
};

// ---------- Agenda nuova (review del 24/12): una vista sola, giorni che scorrono ----------
// Si apre su oggi; sopra i giorni passati con quello che hai fatto (il Diario), sotto i prossimi con impegni, scadenze
// e missioni messe in quel giorno. In alto una striscia di 7 esagoni per saltare a un giorno.
const planRow = (m, { from, at }) => {
  const note = from ? t('ag.carried', { d: dm(from) }) : phaseOf(at) ? t(`ph.${at}`) : at;
  const c = missionContact(m);
  return `<div class="arow aplan fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${icon('evento', 'ic s12')}</span><span class="abar o"></span><span class="ac">${tag(c, 'tc')}<b>${esc(m.title)}</b>${note ? `<span class="mono muted">${esc(note)}</span>` : ''}</span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button></div>`;
};
const lateRow2 = m => {
  const c = missionContact(m);
  return `<div class="arow alate2 fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at warn">${glyph.star}</span><span class="abar"></span><span class="ac">${tag(c, 'tc')}<b>${esc(bareTitle(m.title))}</b><span class="mono warn">${m.type === 'evento' ? t('ag.missedOn', { d: dm(m.when.slice(0, 10)) }) : t('ag.overdueOn', { d: dm(m.due) })}</span></span></div>`;
};
const doneRow = (m, x) => {
  const c = missionContact(m);
  return `<div class="arow done fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mono at">${hm(x.t)}</span><span class="abar"></span><span class="ac"><b>${glyph.check} ${esc(m.title)}</b></span><span class="mono ax">+${x.xp}</span></div>`;
};
const kindLabel = e => e.kind === 'mission' ? t('ag.kMission') : e.kind === 'time' ? t('ag.kTime', { n: e.mins || 0 }) : e.tag === 'start' ? t('ag.kStart') : e.tag === 'combo' ? t('combo') : e.kind;

const dayBlock = (d, ctx) => {
  const { missions, wanted, logDay } = ctx;
  const open = logDay === d.day;
  // Gli XP del giorno aprono le voci del registro (Correggi, Annulla): niente riga in più sotto ogni giorno.
  const xpTxt = `+${d.xp} XP`;
  const xpBox = d.entries.length ? `<button class="axp axpb mono" data-act="logDay" data-day="${d.day}" aria-expanded="${open}" aria-label="${esc(`${xpTxt} · ${t('ag.entries', { n: d.entries.length })}`)}">${xpTxt}${glyph.chev}</button>` : `<span class="axp mono">${xpTxt}</span>`;
  const head = `<div class="adh"><b>${esc(dayName(d.day, ctx.today))}</b><span class="mono muted">${dm(d.day)}</span>${d.past || d.isToday ? xpBox : ''}</div>`;
  const minsLine = Object.entries(d.mins).map(([c, n]) => `<span class="chip">${icon(c, 'ic s13')}${n}′</span>`).join('');
  return `<section class="aday2${d.isToday ? ' today' : ''}${d.past ? ' past' : ''}" id="ad-${d.day}">${head}
    ${d.events.map(e => evRow(missions[e.id], e)).join('')}
    ${d.dues.map(id => dueRow(missions[id], wanted)).join('')}
    ${d.planned.map(x => planRow(missions[x.id], x)).join('')}
    ${d.late.map(id => lateRow2(missions[id])).join('')}
    ${d.closed.map(x => doneRow(missions[x.id], x)).join('')}
    ${minsLine ? `<div class="chips">${minsLine}</div>` : ''}
    ${open ? `<div class="loglist">${d.entries.map(e => { const c = entryContact(e.contact); return `<div class="le fam-${FAMILY[c] ?? 'making'}"><span class="mono at">${hm(e.t)}</span><span class="dot"></span><span class="lt"><b>${esc(e.label || '')}</b><span class="mono muted">${esc(kindLabel(e))}</span></span><span class="mono lx">+${e.xp || 0}</span><span class="lebtn"><button class="unl" data-act="entryEdit" data-day="${d.day}" data-e="${esc(e.id)}">${t('me.fix')}</button><button class="unl" data-act="rmEntry" data-day="${d.day}" data-e="${esc(e.id)}">${t('undo')}</button></span></div>`; }).join('')}</div>` : ''}
    ${d.empty ? `<p class="mono muted aempty">${d.past ? '—' : t('ag.nothing')}</p>` : ''}
  </section>`;
};

const jumpHex = (d, today, has) => `<button class="ajh${d === today ? ' today' : ''}${has ? ' has' : ''}" data-act="agJump" data-day="${d}" aria-label="${esc(cap(weekday(d)))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/><text x="12" y="15.5" text-anchor="middle">${Number(d.slice(8, 10))}</text></svg><span class="mono">${wdShort(d)}</span></button>`;

export const agendaPage = (a, ctx) => {
  const shown = a.days.filter(d => d.isToday || !d.empty || (!d.past && d.day <= nextDay(a.today)));
  const strip = a.days.filter(d => d.day >= addDaysUi(a.today, -3) && d.day <= addDaysUi(a.today, 3));
  return `<div class="mhead"><h1>${t('nav.agenda')}</h1><div class="ajump">${strip.map(d => jumpHex(d.day, a.today, !d.empty)).join('')}</div></div>
  <div class="adays">${shown.map(d => dayBlock(d, { ...ctx, today: a.today })).join('')}</div>`;
};
const addDaysUi = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };

// Sposta: Oggi, Domani, dopo il prossimo impegno, o un giorno a scelta.
// Un foglio solo per Sposta e per il giorno (24/12): giorno, poi una fase o un orario. Le scelte si segnano senza
// ridisegnare (app.js), così i selettori restano aperti; vale tutto con il pulsante in fondo.
export const moveHtml = (m, { today, next, nowMin }) => {
  const c = missionContact(m), ev = m.type === 'evento';
  const day = ev && m.when?.slice(0, 10) >= today ? m.when.slice(0, 10) : m.plan >= today ? m.plan : nextDay(today);
  const at = m.plan === day ? m.planAt || '' : '';
  const time = ev ? (m.when || '').slice(11, 16) : phaseOf(at) ? '' : at;
  const after = next && next.day > nextDay(today) ? nextDay(next.day) : null;
  const days = [[today, t('ag.today')], [nextDay(today), t('ag.tomorrow')], ...(after ? [[after, t('ag.moveAfter', { d: cap(weekday(after)) })]] : [])];
  return `<div class="veil ask-veil" data-act="moveShut"><div class="ask mvsheet fam-${FAMILY[c]}" role="dialog" aria-modal="true" aria-labelledby="mvT" data-act="noop" data-today="${today}">
    <div class="row1">${tag(c)}<button class="x" data-act="moveShut" aria-label="${t('close')}">${glyph.close}</button></div>
    <h2 id="mvT">${esc(t('ag.moveTitle', { v: bareTitle(m.title) }))}</h2>
    <div class="mvdays">${days.map(([d, l]) => `<button class="mvc${d === day ? ' on' : ''}" data-act="mvDay" data-day="${d}" aria-pressed="${d === day}">${esc(l)}</button>`).join('')}</div>
    <div class="mvtwo"><label><span>${t('ag.moveDay')}</span><input id="moveDay" type="date" min="${today}" value="${day}"></label><label><span>${t('ag.moveTime')}</span><input id="moveTime" type="time" value="${time}"></label></div>
    ${ev ? '' : `<div class="mvph">${PHASES.filter(p => phaseFits(m, p, Number(day.slice(5, 7)) - 1)).map(p => `<button class="mvc${p.id === at ? ' on' : ''}" data-act="mvPhase" data-ph="${p.id}" data-start="${p.start}" aria-pressed="${p.id === at}"${day === today && p.start <= nowMin ? ' hidden' : ''}>${esc(t(`ph.${p.id}`))}</button>`).join('')}</div>`}
    <button class="go" data-act="moveGo">${t('ag.move')}</button>
    ${m.plan && !ev ? `<button class="lnk2 mono" data-act="planClear">${t('ag.planClear')}</button>` : ''}
  </div></div>`;
};
