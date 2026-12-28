// Home "Oggi" (docs/design.md, tavola 4, alternativa D): solo disegno, nessuna scrittura.
import { offHours, FAMILY, missionContact, weight, estimate, closeXp, comboXp, addDays, isWaitStep, bareTitle, nextStep, sunTimes, sunElevation, skyColor, calendarDay, minuteOfDay, nextOnLine, begunAt, isBlocked } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';

export const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hm = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
export const dm = day => `${Number(day.slice(8, 10))}/${Number(day.slice(5, 7))}`;
export const HEX = 'M12 1.5 21.1 6.75v10.5L12 22.5 2.9 17.25V6.75Z';

export const familyOf = m => FAMILY[missionContact(m)] ?? null;

export const tag = (c, cls = '') => `<span class="tag ${cls}">${icon(c, 'ic')}${esc(t(`contact.${c}`))}</span>`;

export const tagTo = c => `<button class="tag tagto" data-act="contact" data-c="${c}">${icon(c, 'ic')}${esc(t(`contact.${c}`))}</button>`;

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

// L'impegno è già in corso: accanto a Inizia, il timer che parte da quando è cominciato (Pol, 27/12).
export const sinceBtn = (m, timer) => {
  const at = begunAt(m, Date.now(), timer);
  if (at == null) return '';
  const v = new Date(at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: TZ_ROME });
  return `<button class="done since" data-act="startSince" data-id="${esc(m.id)}" aria-label="${esc(t('startSince', { v }))}">${glyph.play}<span class="mono">${v}</span></button>`;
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
        ? `<button class="go" data-act="stop"><span class="mono clk" id="clock">${timerClock(timer)}</span><span>${t('stop')}</span></button>${sinceBtn(m, timer)}
      <button class="done" data-act="close" data-id="${esc(m.id)}">${glyph.check}<span>${t('done')}</span></button>`
        : estimate(m) <= 15
          // Le cose corte si fanno e basta: Fatta è il bottone grande (review del 24/12).
          ? `<button class="go" data-act="close" data-id="${esc(m.id)}">${glyph.check}<span>${t('done')}</span></button>
      <button class="done" data-act="start" data-id="${esc(m.id)}">${glyph.play}<span>${t('start')}</span></button>${sinceBtn(m, timer)}`
          : `<button class="go" data-act="start" data-id="${esc(m.id)}">${glyph.play}<span>${t('start')}</span></button>${sinceBtn(m, timer)}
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
    <span class="mono lv">Lv ${c.level}</span>
    <span class="lbar"><i style="width:${Math.round(100 * c.inLevel / c.toNext)}%"></i></span>
  </button>`).join('')}</div></section>`;

// In pari non c'è niente da leggere: lo dicono gli occhi del Lad (Pol, 25/12). Fuori posto: accanto alla data un
// esagono col numero, giallo fino a due e rosso da tre, come i suoi occhi; toccandolo si apre l'elenco.
// Il Lad pensa (Pol, 25/12): dalla testa sale una scia di bollicine, più lunga se le cose fuori posto sono di più. In pari niente.
const THINK = [[5, 28, 3.2], [14, 17, 5], [28, 9, 7.4], [45, 10, 5.6], [59, 7, 4.2]];
const thinkDot = ([x, y, r], i) => `<path style="--i:${i}" d="M${x} ${y - r}l${(r * .866).toFixed(2)} ${r / 2}v${r}l${(-r * .866).toFixed(2)} ${r / 2}l${(-r * .866).toFixed(2)} ${-r / 2}v${-r}Z"/>`;
export const wantedLine = w => {
  if (!w.stars) return '';
  const p = THINK.slice(0, Math.min(w.stars + 2, THINK.length)), width = Math.ceil(p.at(-1)[0] + p.at(-1)[2] + 1);
  return `<button class="thk${w.stars > 2 ? ' hot' : ''}" data-act="offOpen" aria-label="${esc(t('o.offN', { n: w.items.length }))}"><svg width="${Math.max(width, 37)}" height="34" viewBox="0 0 ${Math.max(width, 37)} 34" aria-hidden="true">${p.map(thinkDot).join('')}</svg></button>`;
};

export const dayTitle = day => new Date(`${day}T12:00:00`).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric' }).replace(/^\w/, c => c.toUpperCase());

const NAV = ['today', 'missions', 'agenda', 'map'];
const READY = ['today', 'missions', 'agenda', 'map'];
// Icone della barra (scelte di Pol, 24/12): esagoni pieni con il simbolo ritagliato dentro (maschera, quindi trasparente su ogni sfondo).
// Oggi: la faccia del Lad (le due teste-bullone restano unite come nel Lad vero). Missioni: percorso con la bandierina in cima.
// Agenda: il calendario. Mappa: lo spillo.
const NAV_CUT = {
  missions: '<g fill="#000"><path d="M7.6 13.4l2 1.15v2.3l-2 1.15-2-1.15v-2.3Z"/><path d="M11.6 10.4l2 1.15v2.3l-2 1.15-2-1.15v-2.3Z"/></g><path d="M15.4 7.2v6.6" stroke="#000" stroke-width="1.6" stroke-linecap="round"/><path d="M16 7.3h3.3l-1.1 1.5 1.1 1.5H16Z" fill="#000"/>',
  agenda: '<g fill="#000"><path d="M7.2 8.6a1.4 1.4 0 0 1 1.4-1.4h6.8a1.4 1.4 0 0 1 1.4 1.4v1.4H7.2Z"/><path d="M7.2 11.2h9.6v4.6a1.4 1.4 0 0 1-1.4 1.4H8.6a1.4 1.4 0 0 1-1.4-1.4Z" fill="none" stroke="#000" stroke-width="1.5"/><circle cx="10" cy="13.6" r=".95"/><circle cx="14" cy="13.6" r=".95"/></g>',
  map: '<path d="M12 6.4a3.9 3.9 0 0 1 3.9 3.9c0 2.9-3.9 7.2-3.9 7.2s-3.9-4.3-3.9-7.2A3.9 3.9 0 0 1 12 6.4Z" fill="#000"/>'
};
const LAD_HEADS = 'M17.67 14 26.33 19v10l-8.66 5-8.66-5V19Z M34.33 14 42.99 19v10l-8.66 5-8.66-5V19Z';
const LAD_EYES = 'M17.67 20.45 20.74 22.23v3.54l-3.07 1.78-3.07-1.78v-3.54Z M34.33 20.45 37.4 22.23v3.54l-3.07 1.78-3.07-1.78v-3.54Z';
const navLad = id => `<svg class="nh" viewBox="8 9 36 36" aria-hidden="true"><defs><mask id="${id}" maskUnits="userSpaceOnUse" x="8" y="9" width="36" height="36"><rect x="8" y="9" width="36" height="36" fill="#fff"/><path d="${LAD_EYES}" fill="#000"/></mask></defs><path d="${LAD_HEADS}" mask="url(#${id})"/><circle cx="26" cy="37" r="2.9"/></svg>`;
export const navIcon = (cls, k) => k === 'today' ? navLad(`nm-${cls}-${k}`) : `<svg class="nh" viewBox="0 0 24 24" aria-hidden="true"><defs><mask id="nm-${cls}-${k}"><path d="${HEX}" fill="#fff"/>${NAV_CUT[k] || ''}</mask></defs>${k === 'map' ? `<path d="${HEX}" mask="url(#nm-${cls}-${k})"/><circle cx="12" cy="10.3" r="1.5"/>` : `<path d="${HEX}" mask="url(#nm-${cls}-${k})"/>`}</svg>`;
export const navItems = (cls, active = 'today') => NAV.map(k => `<button class="${cls}${k === active ? ' on' : ''}"${!READY.includes(k) ? ' disabled aria-disabled="true"' : k === active ? ' aria-current="page" data-act="nav" data-tab="' + k + '"' : ' data-act="nav" data-tab="' + k + '"'}>${navIcon(cls, k)}<span>${t(`nav.${k}`)}</span></button>`).join('');

// La durata di una cosa fatta (Pol, 27/12): − numero + e la spunta. `sure`: già certa (timer), si può solo correggere.
export const durRow = ({ entry, day, mins, sure }, more = '') => `<div class="durq${sure ? ' sure' : ''}" data-nodrag><button data-act="durLess" aria-label="${t('dur.less')}">−</button><label><input id="durMins" type="number" inputmode="numeric" min="1" max="600" value="${mins}" aria-label="${t('dur.label')}"><span class="mono">min</span></label><button data-act="durMore" aria-label="${t('dur.more')}">+</button><button class="durok" data-act="durOk" data-e="${esc(entry)}" data-day="${day}" aria-label="${t('dur.ok')}">${glyph.check}</button>${more}</div>`;

// ---------- Oggi dinamica (grill-me del 24/12): la barra del giorno ----------
// Spessa, dalle 6 all'una: la notte, gli impegni come blocchi, il timer che cresce, le tacche di quello che hai fatto,
// il segno di adesso. Toccando un blocco o una tacca compare la nuvoletta sotto la barra; niente elenco.
const LINE_FROM = 6 * 60, LINE_TO = 25 * 60;
const inH = (a, b) => { const d = b - a; return d < 60 ? t('o2.inMin', { n: d }) : t('o2.inH', { n: Math.round(d / 30) / 2 }); };
const pos = min => Math.max(0, Math.min(100, (100 * (min - LINE_FROM)) / (LINE_TO - LINE_FROM)));
const hm24 = min => hm(((min % 1440) + 1440) % 1440);

const bubble = (line, missions, day, sel) => {
  if (!sel) return '';
  const at = x => `style="--x:${Math.max(14, Math.min(86, x))}%"`;
  if (sel.k === 'e') {
    const e = [...line.passedEvents, ...line.events].find(x => x.id === sel.id); const m = e && missions[e.id];
    if (!m) return '';
    // Finito e non segnato: la nuvoletta chiede "l'hai fatto?" (Pol, 25/12), così non devi ricordartene tu.
    const over = !line.rel && !e.done && line.nowMin >= e.end && !isBlocked(m, missions, Date.now());
    const state = e.done ? t('o2.done') : over ? t('o3.didIt') : line.nowMin >= e.start && line.nowMin < e.end ? t('o3.now') : line.nowMin < e.start ? inH(line.nowMin, e.start) : t('o3.passed');
    const where = m.place || '';
    // Le cose da fare dentro quell'impegno (stesse ore) stanno nella sua nuvoletta.
    const inside = line.events.filter(x => x.id !== e.id && !x.done && x.start >= e.start && x.end <= e.end && x.end - x.start < e.end - e.start);
    const acts = over
      ? `<div class="dbans"><button class="dbo yes" data-act="evDone" data-id="${esc(m.id)}">${glyph.check}${t('o3.didYes')}</button><button class="dbo" data-act="evNot" data-id="${esc(m.id)}">${t('o3.didNo')}</button></div>`
      : `<button class="dbo" data-act="open" data-id="${esc(m.id)}">${t('sheet.open')}</button>`;
    return `<div class="dbub fam-${FAMILY[missionContact(m)]}" ${at(pos((e.start + e.end) / 2))} role="status"><span class="mono">${hm24(e.start)}–${hm24(e.end)}${line.rel > 0 ? '' : ` · ${esc(state)}`}${where ? `${glyph.pin}<span class="dbw">${esc(where)}</span>` : ''}</span><b data-act="open" data-id="${esc(m.id)}">${esc(bareTitle(m.title))}</b>${inside.map(x => `<button class="dbrow fam-${FAMILY[missionContact(missions[x.id])]}" data-act="open" data-id="${esc(x.id)}"><span class="lnbar o"></span><span>${esc(missions[x.id].title)}</span><span class="mono">${hm24(x.start)}</span></button>`).join('')}${acts}</div>`;
  }
  if (sel.k === 't') {
    const k = line.ticks.find(x => x.entry === sel.id); const m = k?.id && missions[k.id];
    if (!k) return '';
    const go = m ? `<button class="dbo" data-act="open" data-id="${esc(m.id)}">${t('sheet.open')}</button>` : '';
    const ask = m && m.type !== 'evento' ? durRow({ entry: k.time || k.entry, day, mins: sel.mins || k.mins || estimate(m), sure: !!k.mins }, go) : go;
    return `<div class="dbub fam-${FAMILY[missionContact(m || { contact: k.contact })] ?? 'making'}" ${at(pos(k.min))} role="status"><span class="mono">${glyph.check} ${hm24(k.min)} · +${k.xp} XP</span><b>${esc(m ? m.title : k.label)}</b>${ask}</div>`;
  }
  if (sel.k === 'w') {
    const b = line.work.find(x => x.entry === sel.id), m = b?.id && missions[b.id];
    if (!b) return '';
    return `<div class="dbub fam-${FAMILY[b.c] ?? 'making'}" ${at(pos((b.s + b.e) / 2))} role="status"><span class="mono">${b.close ? glyph.check : RB_CLOCK} ${hm24(b.s)}–${hm24(b.e)} · +${b.xp + (b.close?.xp || 0)} XP</span><b>${esc(m ? m.title : b.label)}</b>${durRow({ entry: b.entry, day, mins: sel.mins || b.mins, sure: true }, m ? `<button class="dbo" data-act="open" data-id="${esc(m.id)}">${t('sheet.open')}</button>` : '')}</div>`;
  }
  if (sel.k === 'p') {
    const p = line.plans.find(x => x.id === sel.id), m = p && missions[p.id];
    if (!m) return '';
    return `<div class="dbub fam-${FAMILY[missionContact(m)]}" ${at(pos((p.start + p.end) / 2))} role="status"><span class="mono">${hm24(p.start)}–${hm24(p.end)}</span><b data-act="open" data-id="${esc(m.id)}">${esc(m.title)}</b><button class="dbo" data-act="open" data-id="${esc(m.id)}">${t('sheet.open')}</button></div>`;
  }
  if (sel.k === 'tm' && line.timer) {
    const m = line.timer.id && missions[line.timer.id];
    return `<div class="dbub" ${at(pos(line.nowMin))} role="status"><span class="mono">${glyph.play} ${t('o3.since', { t: hm24(line.timer.start) })} · ${line.nowMin - line.timer.start} min</span><b${m ? ` data-act="open" data-id="${esc(m.id)}"` : ''}>${esc(m ? m.title : t('o3.timer'))}</b></div>`;
  }
  if (sel.k === 'd') {
    return `<div class="dbub" ${at(86)} role="status"><span class="mono">${t('o2.duesN', { n: line.dues.length })}</span>${line.dues.map(x => { const m = missions[x.id]; return `<button class="dbrow fam-${FAMILY[missionContact(m)]}" data-act="open" data-id="${esc(m.id)}"><span class="lnbar o"></span><span>${esc(m.title)}</span><span class="mono">${x.due === day ? t('o2.today') : t('o2.tomorrow')}</span></button>`; }).join('')}</div>`;
  }
  return '';
};

export const dayLine = (line, missions, day, sel = null) => {
  const evs = [...line.passedEvents, ...line.events].sort((a, b) => a.start - b.start || b.end - a.end);
  const next = line.rel ? null : nextOnLine(line);
  const short = v => v.length > 15 ? `${v.slice(0, 14).trim()}…` : v;
  // La riga del prossimo impegno solo a nuvoletta chiusa: aperta lo dice già lei.
  const lead = next && !sel ? `${hm(next.start)} ${short(bareTitle(missions[next.id].title))} · ${inH(line.nowMin, next.start)}` : '';
  const dues = line.dues.length ? t(line.dues.length === 1 ? 'o2.duesOne' : 'o2.duesN', { n: line.dues.length }) : '';
  const isSel = (k, id) => sel && sel.k === k && String(sel.id) === String(id);
  const fresh = t0 => Date.now() - t0 < 90000;
  const nightEnd = line.night?.wake != null && line.night.wake > LINE_FROM ? pos(line.night.wake) : 0;
  const sun = sunOf(day);
  return `<section class="dline">
    <div class="dbar" role="group" aria-label="${esc(t('o3.bar'))}">
      <span class="dtrk"></span>
      ${sun ? `<button class="dsl" style="background:${sun.bg}" data-act="lineSel" data-k="s" data-id="0" tabindex="-1" aria-hidden="true"></button>` : ''}
      ${nightEnd ? `<span class="dnight" style="width:${nightEnd}%" title="${esc(t('o3.night'))}"></span>` : ''}
      ${evs.map(e => { const m = missions[e.id]; return `<button class="dev fam-${FAMILY[missionContact(m)]}${e.done ? ' done' : ''}${e.end <= line.nowMin ? ' past' : ''}${line.nowMin >= e.start && line.nowMin < e.end ? ' live' : ''}${isSel('e', e.id) ? ' sel' : ''}" style="left:${pos(e.start)}%;width:${Math.max(2.2, pos(e.end) - pos(e.start))}%" data-act="lineSel" data-k="e" data-id="${esc(e.id)}" aria-label="${esc(`${hm(e.start)} ${bareTitle(m.title)}`)}"></button>`; }).join('')}
      ${line.plans.map(p => { const m = missions[p.id]; return `<button class="dpl fam-${FAMILY[missionContact(m)]}${isSel('p', p.id) ? ' sel' : ''}" style="left:${pos(p.start)}%;width:${Math.max(2.2, pos(p.end) - pos(p.start))}%" data-act="lineSel" data-k="p" data-id="${esc(p.id)}" aria-label="${esc(`${hm24(p.start)} ${m.title}`)}"></button>`; }).join('')}
      ${line.work.filter(b => b.e > LINE_FROM).map(b => `<button class="dev dwk fam-${FAMILY[b.c] ?? 'making'}${b.close ? ' done' : ''}${evs.some(e => e.start < b.e && b.s < e.end) ? ' in' : ''}${isSel('w', b.entry) ? ' sel' : ''}" style="left:${pos(b.s)}%;width:${Math.max(1.2, pos(b.e) - pos(b.s))}%" data-act="lineSel" data-k="w" data-id="${esc(b.entry)}" aria-label="${esc(`${hm24(b.s)} ${b.label}`)}"></button>`).join('')}
      ${line.timer ? `<button class="dtm${isSel('tm', 0) ? ' sel' : ''}" style="left:${pos(line.timer.start)}%;width:${Math.max(1.2, pos(line.nowMin) - pos(line.timer.start))}%" data-act="lineSel" data-k="tm" data-id="0" aria-label="${esc(t('o3.timer'))}"></button>` : ''}
      ${line.ticks.map(k => `<button class="dtk fam-${FAMILY[missionContact(missions[k.id] || { contact: k.contact })] ?? 'making'}${fresh(k.t) ? ' fresh' : ''}${isSel('t', k.entry) ? ' sel' : ''}" style="left:${pos(k.min)}%" data-act="lineSel" data-k="t" data-id="${esc(k.entry)}" aria-label="${esc(`${hm24(k.min)} ${k.label}`)}"></button>`).join('')}
      ${line.rel ? '' : `<span class="dnw" style="left:${pos(Math.max(LINE_FROM, Math.min(LINE_TO, line.nowMin)))}%"></span>`}
    </div>
    ${hoursRow(sun, sel?.k === 's')}
    ${sel?.k === 's' && sun ? skyBubble(sun, line.rel ? null : line.nowMin) : bubble(line, missions, day, sel)}
    ${lead || dues ? `<div class="dls">${lead ? `<span class="mono">${esc(lead)}</span>` : ''}${line.dues.length ? `<button class="rbadge rb-due" data-act="lineSel" data-k="d" data-id="0" aria-label="${esc(dues)}" title="${esc(dues)}">${RB_CLOCK}<b>${line.dues.length}</b></button>` : ''}</div>` : ''}
  </section>`;
};

// Caselle al posto delle scritte (Pol, 24/12: infografico, iconico): perché una cosa è lì, con un'icona e poco testo.
export const RB_CLOCK = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7.6V12l3 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const RB_HEX = `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>`;
const badge = (k, ico, text, label) => `<span class="rbadge rb-${k}" title="${esc(label)}" aria-label="${esc(label)}">${ico}${text ? `<b>${esc(text)}</b>` : ''}</span>`;
export const reasonBadge = (why, missions, m = null, day = null) => {
  const k = why?.kind;
  if (k === 'today') return badge('due', RB_CLOCK, t('rb.today'), t('nx.today'));
  if (k === 'tomorrow') return badge('soon', RB_CLOCK, t('rb.tomorrow'), t('nx.tomorrow'));
  if (k === 'off') return badge('late', glyph.star, why.day ? dm(why.day) : '', why.day ? t('nx.off', { d: dm(why.day) }) : t('o.offTitle'));
  if (k === 'before') { const ev = missions[why.event]; return ev?.when ? badge('ev', icon('evento', 'ic'), ev.when.slice(11, 16), t('nx.before', { t: ev.when.slice(11, 16) })) : ''; }
  if (k === 'plan') return badge('plan', icon('evento', 'ic'), why.from ? t('rb.planFrom', { d: dm(why.from) }) : t('rb.plan'), t('nx.plan'));
  if (k === 'main') return badge('main', RB_HEX, t('rb.main'), t('nx.main'));
  if (k === 'follow' && !(m?.due && !m.repeat)) return badge('week', RB_HEX, why.story, `${t('nx.follow')}: ${why.story}`);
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
export const hoursBadge = m => offHours(m, Date.now()) ? badge('hours', RB_CLOCK, t('rb.hours'), t('rb.hours')) : '';
const linkBadge = link => link ? badge('link', link.kind === 'people' ? icon('persone', 'ic') : link.kind === 'place' ? glyph.pin : RB_HEX, link.kind === 'place' ? (link.value ? `${link.value}′` : '') : String(link.kind === 'ctx' ? t(`ctx.${link.value}`) : link.value), linkWhy(link)) : '';

// Poi: 3 righe con il motivo (e l'aggancio ad Adesso con la combo), il titolo e il prossimo passo da spuntare.
export const thenSection = (then, missions, { title = t('then'), n = 0, day = null, hours = false } = {}) => !then.length ? '' : `<section class="thens"><div class="sech"><h3>${title}${n ? ` <span class="mono muted">${n}</span>` : ''}</h3></div>
  ${then.map(x => { const m = missions[x.id]; if (!m) return ''; const c = missionContact(m);
    const badges = `${reasonBadge(x.why, missions, day ? m : null, day)}${hours ? hoursBadge(m) : ''}${x.solo ? badge('solo', icon('persone', 'ic'), '', t('nx.solo')) : ''}${linkBadge(x.link)}${x.combo ? badge('combo', '', `+${comboXp(x.combo)}`, t('combo')) : ''}`;
    const st = nextStep(m);
    return `<div class="mrow trow fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mbar"></span><span class="mc">${badges ? `<span class="rbs">${badges}</span>` : ''}<b>${esc(m.title)}</b>${st
      ? `<span class="nstep"><button class="tick" data-act="step" data-id="${esc(m.id)}" data-i="${st.i}" aria-label="${esc(t('stepDone'))}"></button><span>${esc(st.t)}${st.min ? `<span class="mono"> · ${st.min} min</span>` : ''}</span></span>`
      : metaLine(m)}</span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button></div>`; }).join('')}</section>`;

// Il cielo del giorno (Pol, 27/12, come il quadrante Solare dell'Apple Watch): una striscia sopra tutta la barra, col colore
// che il cielo ha a ogni ora. Toccando la striscia o le ore si apre la nuvoletta col sole sopra e sotto l'orizzonte.
const TZ_ROME = 'Europe/Rome', SKY_STEP = 10;
const lenOf = n => `${Math.floor(n / 60)} h ${String(n % 60).padStart(2, '0')}′`;
let skyMemo = null;
const sunOf = day => {
  if (skyMemo?.day === day) return skyMemo;
  const st = sunTimes(day);
  if (!st) return null;
  const rise = minuteOfDay(st.rise, TZ_ROME), set = minuteOfDay(st.set, TZ_ROME), mid = st.rise - rise * 60000;
  const elev = min => sunElevation(mid + min * 60000);
  const els = Array.from({ length: (LINE_TO - LINE_FROM) / SKY_STEP + 1 }, (_, i) => elev(LINE_FROM + i * SKY_STEP));
  const next = sunTimes(addDays(day, 1));
  return skyMemo = { day, rise, set, elev, els, next: next && 1440 + minuteOfDay(next.rise, TZ_ROME), len: lenOf(set - rise),
    bg: `linear-gradient(90deg,${els.map((e, i) => `${skyColor(e)} ${(i / (els.length - 1) * 100).toFixed(1)}%`).join(',')})` };
};
// Lo stesso cielo in verticale, accanto alla settimana dell'Agenda.
export const skyDown = (day, from, to) => {
  const sun = sunOf(day);
  if (!sun) return 'none';
  return `linear-gradient(${Array.from({ length: 49 }, (_, i) => skyColor(sun.elev(from + (to - from) * i / 48))).join(',')})`;
};
const hoursRow = (sun, open) => {
  const hours = [6, 9, 12, 15, 18, 21, 24].map(h => `<span style="left:${pos(h * 60)}%">${h}</span>`).join('');
  if (!sun) return `<div class="dhrs mono" aria-hidden="true">${hours}</div>`;
  return `<button class="dhrs mono" data-act="lineSel" data-k="s" data-id="0" aria-expanded="${open}" aria-label="${esc(t('sunBar', { r: hm(sun.rise), s: hm(sun.set), l: sun.len }))}">${hours}</button>`;
};
// La nuvoletta del sole: sulla stessa scala della barra. La curva è una sola onda, senza spezzature (Pol, 28/12): l'altezza
// vera del sole con la stessa scala sopra e sotto l'orizzonte. Cambia l'orizzonte: alto d'inverno, basso d'estate.
const SKY_H = 112, SKY_TOP = 14, SKY_LOW = 98;
const skyBubble = (sun, nowMin) => {
  const h = e => Math.sin(e * Math.PI / 180), top = h(Math.max(...sun.els)), low = h(Math.min(...sun.els));
  const y = e => SKY_TOP + (top - h(e)) / (top - low) * (SKY_LOW - SKY_TOP), SKY_Y = y(0);
  const d = `M${sun.els.map((e, i) => `${(i / (sun.els.length - 1) * 1000).toFixed(1)} ${y(e).toFixed(1)}`).join('L')}`;
  // Fuori dalla barra (dopo l'una, prima delle 6) il sole sta al bordo, come il segno rosso di adesso.
  const on = nowMin != null, at = on ? Math.max(LINE_FROM + 50, Math.min(LINE_TO - 50, nowMin)) : 0, sy = on ? y(sun.elev(at)) : 0;
  const to = nowMin == null ? '' : nowMin < sun.rise ? `↑ ${inH(nowMin, sun.rise)}` : nowMin < sun.set ? `↓ ${inH(nowMin, sun.set)}` : sun.next ? `↑ ${inH(nowMin, sun.next)}` : '';
  const band = (a, b, c) => `<rect x="0" width="1000" y="${y(a).toFixed(1)}" height="${(y(b) - y(a)).toFixed(1)}" fill="${skyColor(c)}"/>`;
  return `<div class="dbub dsky" style="--x:${on ? pos(at) : 50}%;--hy:${SKY_Y.toFixed(1)}px" role="status"><div class="dskc">
    <svg viewBox="0 0 1000 ${SKY_H}" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id="dskg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${skyColor(30)}"/><stop offset=".45" stop-color="${skyColor(14)}"/><stop offset=".72" stop-color="${skyColor(8)}"/><stop offset=".92" stop-color="${skyColor(3)}"/><stop offset="1" stop-color="${skyColor(0)}"/></linearGradient></defs>
      <rect width="1000" height="${SKY_Y}" fill="url(#dskg)"/>${band(0, -6, -6)}${band(-6, -12, -9)}${band(-12, -18, -12)}<rect x="0" width="1000" y="${y(-18).toFixed(1)}" height="${SKY_H}" fill="${skyColor(-18)}"/>
      <path class="dskp" d="${d}"/><line class="dskh" x1="0" x2="1000" y1="${SKY_Y}" y2="${SKY_Y}"/>
    </svg>
    ${on ? `<span class="dsks" style="left:${pos(at)}%;top:${sy.toFixed(1)}px;--hz:${(SKY_Y - sy + 9).toFixed(1)}px"></span>` : ''}
    <span class="dskl mono" style="left:max(10px, ${pos(sun.rise)}%)">↑ ${hm(sun.rise)}</span><span class="dskl r mono" style="right:max(10px, ${100 - pos(sun.set)}%)">↓ ${hm(sun.set)}</span>
    <span class="dskt"><b>${esc(sun.len)}</b>${to ? `<span class="mono">${esc(to)}</span>` : ''}</span>
  </div></div>`;
};

// "A motore acceso" (Pol, 25/12): l'avviso di chiusura cresce. Prima l'esagono fatto, poi il legame si allunga e si aggancia
// la prossima sullo stesso filo: il suo esagono è Inizia, col bordo che si svuota col tempo.
const LINK_ICO = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14a4.5 4.5 0 0 0 6.4 0l3-3a4.5 4.5 0 0 0-6.4-6.4l-1 1M14 10a4.5 4.5 0 0 0-6.4 0l-3 3a4.5 4.5 0 0 0 6.4 6.4l1-1" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>';
export const motoHtml = ({ xp, name, note = '', from, next = null, nextXp = 0, mins = 0, combo = 0, undo = true, extra = '', dur = null }) => `
  <div class="mohd"><span class="mono">+${xp} XP</span><span>${esc(name)}${note ? ` <span class="mono">${esc(note)}</span>` : ''}</span><span class="mosp"></span>${extra ? `<button class="mob" data-act="toastAct">${esc(extra)}</button>` : ''}${undo ? `<button class="mob" data-act="undo">${t('undo')}</button>` : ''}</div>
  ${dur ? durRow(dur) : ''}
  <div class="mohex"><svg class="mok fam-${from}" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/><path class="mov" pathLength="1" d="M7.5 12.3l3 3 6-6.3"/></svg>${next ? `<span class="molk"><span class="moln"></span>${combo ? `<span class="mocm mono">${LINK_ICO}+${combo}</span>` : ''}</span><button class="mogo" data-act="start" data-id="${esc(next.id)}" aria-label="${esc(t('startThis', { v: next.title }))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path class="mobg" d="${HEX}"/><path class="morg" pathLength="100" d="${HEX}"/><path class="mopl" d="M10 8v8l6-4Z"/></svg></button>` : ''}</div>
  ${next ? `<div class="motx"><button data-act="open" data-id="${esc(next.id)}"><b>${esc(next.title)}</b><span class="mono">${mins} min · +${nextXp} XP</span></button></div>` : ''}`;
