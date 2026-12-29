// Le aggiunte a Oggi (tavola 11, scelte di Pol il 22/12): attese con Riprendi, Piccole cose, Non so che fare.
// "Non so che fare" in cima solo se non c'è niente in programma; altrimenti un bottoncino in fondo che apre un foglio.
import { FAMILY, missionContact, estimate, closeXp, OLD_TO_LAD, bareTitle } from '../core/index.js';
import { t } from './i18n.js';
import { icon, glyph } from './draw.js';
import { habitIcon } from './habicons.js';
import { esc, tag, weightMark, HEX } from './today.js';
import { bodyIcon } from './trend.js';

const mins = ms => Math.max(1, Math.ceil(ms / 60000));

// Attese: tratteggiata mentre aspetti, colorata quando è finita. Riprendi spunta il passo e fa ripartire il timer.
export const waitStrips = (list, missions, nowMs) => list.map(w => {
  const m = missions[w.id];
  const c = missionContact(m);
  const left = w.end && !w.ready ? t('o.inMin', { n: mins(w.end - nowMs) }) : '';
  return `<div class="wstrip${w.ready ? ' ready' : ''} fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}">
    <span class="wic">${glyph.clock}</span>
    <span class="wtx"><span class="mono">${w.ready ? t('o.waitDone') : t('waiting')}</span><b>${esc(m.title)}</b><span class="mono wsub">${esc(w.t)}</span></span>
    <span class="wr">${left ? `<span class="mono wcd">${left}</span>` : ''}<button class="wres" data-act="resume" data-id="${esc(m.id)}">${glyph.play}<span>${t('o.resume')}</span></button></span>
  </div>`;
}).join('');

// Scarta, sotto Ferma quando il timer è acceso.
export const dropLine = () => `<div class="dropl"><span class="mono">${t('o.dropQ')}</span><button class="lnk" data-act="discard">${t('o.drop')}</button></div>`;

// Piccole cose: 6 del momento della giornata, "Tutte" per le altre; tetto in XP.
export const habitsSection = (h, { all = false, popped = null } = {}) => {
  const shown = all ? h.list : h.list.slice(0, 6);
  // Compatte (grill-me del 24/12): due per riga, "Tutte" in alto a destra, i punti accanto alla barra.
  return `<section class="habs"><div class="sech"><h3>${t('o.habits')}</h3>${all ? '' : `<button class="lnk" data-act="habAll">${t('o.allN', { n: h.list.length })}</button>`}</div>
    <div class="hcapw" data-act="habAll"><div class="hcap" aria-hidden="true"><i style="width:${Math.min(100, Math.round(100 * h.xp / h.cap))}%"></i></div><span class="mono muted">${t('o.habitsXp', { a: h.xp, b: h.cap })}</span></div>
    <div class="hchips">${shown.map(x => { const c = OLD_TO_LAD[x.contact] || x.contact; return `<button class="hc fam-${FAMILY[c]}${x.done ? ' on' : ''}${popped === x.id ? ' hpop' : ''}" data-act="habit" data-h="${x.id}"${x.done ? ' disabled aria-pressed="true"' : ''}>${habitIcon(x.id) || icon(c, 'ic')}<span class="hct">${esc(x.t)}</span><b class="mono">${x.done ? '✓' : `+${x.xp}`}</b></button>`; }).join('')}</div></section>`;
};

const bars = n => `<svg class="bat" viewBox="0 0 30 20" aria-hidden="true"><rect x="1" y="2" width="24" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><rect x="26" y="7" width="3" height="6" rx="1" fill="currentColor"/>${[0, 1, 2].map(i => `<rect x="${4 + i * 7}" y="5" width="5" height="10" rx="1.5" fill="currentColor" opacity="${i < n ? 1 : 0.18}"/>`).join('')}</svg>`;
export const energyPick = on => `<div class="epick" role="radiogroup" aria-label="${t('o.energyQ')}">${[1, 2, 3].map(e => `<button class="${on === e ? 'on' : ''}" role="radio" aria-checked="${on === e}" data-act="idkE" data-e="${e}">${bars(e)}<span>${t(`o.e${e}`)}</span></button>`).join('')}</div>`;

const sugRow = (m, day) => {
  const c = missionContact(m);
  return `<div class="srow fam-${FAMILY[c]}" data-act="open" data-id="${esc(m.id)}"><span class="mbar"></span><span class="mc">${tag(c, 'tc')}<b>${esc(m.title)}</b><span class="mono meta">${weightMark(m)}<span>${estimate(m)} min</span><span>+${closeXp(m)} XP</span></span></span><button class="play" data-act="start" data-id="${esc(m.id)}" aria-label="${esc(t('startThis', { v: m.title }))}">${glyph.play}</button></div>`;
};

export const idkBody = (s, missions) => !s.energy ? '' : `
  ${s.ids.length ? `<div class="sugs${s.swap ? ' swap' : ''}">${s.ids.map(id => sugRow(missions[id])).join('')}</div>` : `<p class="mono muted">${t('o.noneFit')}</p>`}
  ${s.left || s.seen.length > s.ids.length ? `<button class="reroll" data-act="idkMore">${glyph.dice}<span>${t('o.reroll')}</span>${s.left ? `<span class="mono">${t('o.leftN', { n: s.left })}</span>` : ''}</button>` : ''}
  ${s.moves.length ? `<div class="moves"><span class="mono muted">${t('o.moves')}</span>${s.moves.map(mv => `<button class="mv" data-act="habit" data-h="${mv.id}">${esc(mv.t)}<b class="mono">+${mv.xp}</b></button>`).join('')}</div>` : ''}
  ${s.sos.length ? `<div class="moves"><span class="mono muted">${t('o.sos')}</span>${s.sos.map(id => `<button class="mv sos" data-act="open" data-id="${esc(id)}">${esc(missions[id].title)}</button>`).join('')}</div>` : ''}`;

// Niente in programma: la scheda di Adesso diventa la scelta.
export const idkCard = (s, missions) => `<article class="now idkcard" aria-label="${t('o.idk')}">
  <div class="row1"><span class="tag">${glyph.dice}<span>${t('o.idk')}</span></span><span class="mono">${t('nothingNow')}</span></div>
  <h2 class="ntitle">${t('o.energyQ')}</h2>${energyPick(s.energy)}${idkBody(s, missions)}</article>`;

// Altrimenti: in fondo, piccolo.
export const idkLink = () => `<div class="idkl"><button class="idkbtn" data-act="idkOpen">${glyph.dice}<span>${t('o.idk')}</span></button></div>`;

export const idkSheet = (s, missions) => `<div class="veil msheet-veil idk-veil" data-act="idkShut"><div class="msheet idk" role="dialog" aria-modal="true" aria-label="${t('o.idk')}" data-act="noop">
  <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="idkShut" aria-label="${t('close')}">${glyph.close}</button></div>
  <div class="phead"><h2>${t('o.idk')}</h2></div><span class="mono muted">${t('o.energyQ')}</span>${energyPick(s.energy)}<div id="idkBody">${idkBody(s, missions)}</div>
</div></div>`;

// Fuori posto (regole §10): l'elenco che si apre toccando le stelle, con Fatta / Sposta / Non serve.
const hhmm = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const dmy = d => `${Number(d.slice(8, 10))}/${Number(d.slice(5, 7))}`;
export const offSheet = (w, missions) => `<div class="veil msheet-veil off-veil" data-act="offShut"><div class="msheet idk off" role="dialog" aria-modal="true" aria-label="${t('o.offTitle')}" data-act="noop">
  <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="offShut" aria-label="${t('close')}">${glyph.close}</button></div>
  <div class="phead"><h2>${t('o.offTitle')}</h2><span class="stars" aria-hidden="true">${glyph.star.repeat(w.stars)}</span></div>
  ${w.items.length ? `<div class="offl">${w.items.map(it => { const m = missions[it.id]; if (!m) return ''; const c = missionContact(m); return `<div class="offr fam-${FAMILY[c]}">
    <button class="offt" data-act="open" data-id="${esc(m.id)}"><span class="mbar"></span><span class="mc">${tag(c, 'tc')}<b>${esc(m.title)}</b><span class="mono late">${it.why === 'skipped' ? t('o.skippedAt', { t: hhmm(it.start) }) : t('o.overdueOn', { d: dmy(it.day) })}</span></span></button>
    <div class="offb"><button class="go" data-act="close" data-id="${esc(m.id)}" data-force="1">${glyph.check}<span>${t('done')}</span></button><button data-act="move" data-id="${esc(m.id)}">${t('ag.move')}</button><button data-act="settle" data-how="drop" data-id="${esc(m.id)}">${t('ag.drop')}</button></div></div>`; }).join('')}</div>` : `<p class="mono muted">${t('o.onTrack')}</p>`}
  <p class="mono muted ohint">${t('o.offHint')}</p>
</div></div>`;

const MAIL_ICO = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6h17v12h-17Z M4 6.5l8 6.5 8-6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const brHm = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
// Il resoconto del mattino (Pol, 29/12): un foglio che si apre da solo, un riquadro per ogni controllo; Visto e sparisce.
const BANG = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v8.5M12 18v.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>';
const HEXI = `<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}" fill="currentColor"/></svg>`;
const POT = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z M2.8 10h18.4 M9 6.5V4.5 M15 6.5V4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const brWhen = w => `${dmy(w.slice(0, 10))} ${w.slice(11, 16)}`;
// Promemoria completati o cancellati fuori da LifeLAD (Pol, 29/12): un gesto voluto, che il foglio chiede di confermare.
const BELL = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15Z M10 20.5h4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
export const remBox = (items = [], missions = {}) => {
  if (!items.length) return '';
  const fam = m => `fam-${FAMILY[missionContact(m)] ?? 'making'}`;
  return `<section class="rpb"><div class="rph">${BELL}<span class="rpt"><b>${t('rm.title')}</b><span class="mono">${t(items.length === 1 ? 'rm.revOne' : 'rm.revN', { n: items.length })}</span></span></div>
    <div class="brls">${items.map(x => { const m = missions[x.id]; return `<div class="brl ${fam(m)} rmr"><span class="brb"></span><button class="rpx" data-act="open" data-id="${esc(x.id)}"><b>${esc(m.short || bareTitle(m.title))}</b><span class="mono">${t(x.k === 'done' ? 'rm.wasDone' : 'rm.wasGone')}</span></button>
      <span class="rmb"><button class="go" data-act="remRev" data-id="${esc(x.id)}" data-how="done">${glyph.check}<span>${t('done')}</span></button><button data-act="remRev" data-id="${esc(x.id)}" data-how="drop">${t('ag.drop')}</button><button data-act="remRev" data-id="${esc(x.id)}" data-how="keep">${t('rm.keep')}</button></span></div>`; }).join('')}</div></section>`;
};
export const briefSheet = (b, missions, clock, rev = []) => {
  const fam = m => `fam-${FAMILY[missionContact(m)] ?? 'making'}`, name = m => esc(m.short || bareTitle(m.title));
  // `news`: null = non riuscito, 0 = niente di nuovo.
  const box = (ico, title, checked, news, rows) => `<section class="rpb${news === null ? ' rpbad' : ''}"><div class="rph">${ico}<span class="rpt"><b>${title}</b>${checked ? `<span class="mono">${checked}</span>` : ''}</span><span class="rps">${news === null ? BANG : news ? '' : glyph.check}<span>${news === null ? t('rp.fail') : news ? t(news === 1 ? 'rp.one' : 'rp.many', { n: news }) : t('rp.none')}</span></span></div>${rows.length ? `<div class="brls">${rows.join('')}</div>` : ''}</section>`;
  const c = b.calendar, m = b.mail;
  const changes = c.changes.map(x => { const e = missions[x.id]; return `<button class="brl ${fam(e)}" data-act="open" data-id="${esc(x.id)}"><span class="brb"></span><span class="rpl"><b>${name(e)}</b><span class="mono">${t(x.k === 'new' ? 'rp.new' : 'rp.moved')} · ${x.from ? `${brWhen(x.from)} → ` : ''}${brWhen(e.when)}</span></span></button>`; });
  const mails = m.list.map(x => { const e = x.id && missions[x.id], tag2 = x.u ? 'a' : 'button';
    return `<${tag2} class="brl ${e ? fam(e) : ''}" ${x.u ? `href="${esc(x.u)}" target="_blank" rel="noopener"` : e ? `data-act="open" data-id="${esc(x.id)}"` : 'disabled'}><span class="brb"></span><span class="rpl"><b>${esc(x.t)}</b><span class="mono">${esc([x.who, x.at].filter(Boolean).join(' · '))}</span></span></${tag2}>`; });
  return `<div class="veil msheet-veil off-veil" data-act="offShut"><div class="msheet idk off rp" role="dialog" aria-modal="true" aria-label="${esc(t('br.title'))}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span></div>
    <div class="phead"><h2>${t('br.title')}</h2><span class="mono muted">${esc(clock)}</span></div>
    ${remBox(rev, missions)}
    ${box(icon('evento', 'ic'), t('rp.cal'), c.n === null ? '' : t(c.n === 1 ? 'rp.calOne' : 'rp.calN', { n: c.n }), c.n === null ? null : c.changes.length, changes)}
    ${box(MAIL_ICO, t('rp.mail'), m.n === null ? '' : t(m.n === 1 ? 'rp.mailOne' : 'rp.mailN', { n: m.n }), m.n === null ? null : m.list.length, mails)}
    ${b.dishes ? box(POT, t('rp.cook'), '', b.dishes, []) : ''}
    ${b.notes.length ? `<section class="rpb"><h3>${t('rp.notes')}</h3><ul class="rpn">${b.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul></section>` : ''}
    <button class="rpgo" data-act="briefSeen">${glyph.check}<span>${t('rp.seen')}</span></button>
  </div></div>`;
};

// Il foglio della sera (Pol, 29/12), gemello di Stamattina: fatte oggi, domani e il + per metterci una missione.
const EVE_ROWS = 3;
export const eveningSheet = (v, missions, all = false, rev = []) => {
  const fam = m => `fam-${FAMILY[missionContact(m)] ?? 'making'}`, name = m => esc(m.short || bareTitle(m.title));
  const row = (id, side) => { const m = missions[id]; return `<button class="brl ${fam(m)}" data-act="open" data-id="${esc(id)}"><span class="brb"></span><b>${name(m)}</b><span class="mono">${side}</span></button>`; };
  const h = Math.floor(v.mins / 60), time = v.mins ? ` · ${h ? `${h} h ` : ''}${v.mins % 60 || !h ? `${v.mins % 60} min` : ''}`.trimEnd() : '';
  const rest = v.done.length - EVE_ROWS, more = !all && rest > 1, n = v.events.length;
  const next = [...v.events.map(e => row(e.id, e.time)), ...v.dues.map(id => row(id, t('rp.due'))),
    ...v.planned.map(id => { const m = missions[id]; return `<div class="brl ${fam(m)}"><span class="brb"></span><button class="rpx" data-act="open" data-id="${esc(id)}"><b>${name(m)}</b></button><button class="ckx" data-act="eveOff" data-id="${esc(id)}" aria-label="${esc(t('ag.planClear'))}">${glyph.close}</button></div>`; })];
  return `<div class="veil msheet-veil off-veil" data-act="offShut"><div class="msheet idk off rp" role="dialog" aria-modal="true" aria-label="${esc(t('rp.evening'))}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span></div>
    <div class="phead"><h2>${t('rp.evening')}</h2></div>
    ${remBox(rev, missions)}
    ${v.done.length ? `<section class="rpb"><div class="rph">${HEXI}<span class="rpt"><b>${t(v.done.length === 1 ? 'dv.doneOne' : 'dv.doneN', { n: v.done.length })}</b><span class="mono">${v.xp} XP${time}</span></span></div>
      <div class="brls">${(more ? v.done.slice(0, EVE_ROWS) : v.done).map(x => row(x.id, `+${x.xp}`)).join('')}${more ? `<button class="brl rpmore" data-act="eveAll">${t('rp.more', { n: rest })}</button>` : ''}</div></section>` : ''}
    <section class="rpb"><div class="rph">${icon('evento', 'ic')}<span class="rpt"><b>${t('ag.tomorrow')}</b><span class="mono">${n ? t(n === 1 ? 'dv.evOne' : 'dv.evN', { n }) : t('rp.free')}</span></span></div>
      ${next.length ? `<div class="brls">${next.join('')}</div>` : ''}
      <button class="rpadd" data-act="eveAdd" data-day="${v.tomorrow}">${glyph.plus}<span>${t('rp.add')}</span></button></section>
    <button class="rpgo" data-act="eveSeen">${glyph.check}<span>${t('rp.seen')}</span></button>
  </div></div>`;
};

// La domenica (Pol, 29/12, variante A di docs/tavole/domenica.png): la settimana in un foglio, solo segni e numeri.
const kNum = n => n >= 1000 ? `${(n / 1000).toLocaleString(t('tl.loc'), { maximumFractionDigits: 1 })}k` : String(n);
const HEXW = 'M12 1.5 21.1 6.75v10.5L12 22.5 2.9 17.25V6.75Z';
export const sundaySheet = w => {
  const wd = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(t('tl.loc'), { weekday: 'narrow', timeZone: 'UTC' }).toUpperCase();
  const top = Math.max(...w.days.map(x => x.xp), 1);
  const delta = w.delta == null ? '' : `<span class="wkdl ${w.delta >= 0 ? 'up' : ''}">${w.delta >= 0 ? '▲' : '▼'} ${Math.abs(w.delta)}%</span><span class="mono muted">${w.prev}</span>`;
  const cols = w.days.map(x => `<div class="${x.best ? 'best' : ''}">${x.best ? `<em class="wkbest" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${HEXW}"/></svg></em>` : ''}<span class="wkst" style="height:${(100 * x.xp / top).toFixed(1)}%">${x.slices.map(s => `<span style="flex:${s.xp};background:var(--${s.fam}-mark)"></span>`).join('')}</span><i class="mono">${wd(x.day)}</i></div>`).join('');
  const act = w.days.map(x => `<span class="${x.active ? 'on' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEXW}"/></svg><i class="mono">${wd(x.day)}</i></span>`).join('');
  const dm = d => `${Number(d.slice(8))}/${Number(d.slice(5, 7))}`;
  return `<div class="veil msheet-veil off-veil" data-act="offShut"><div class="msheet idk off rp wk" role="dialog" aria-modal="true" aria-label="${esc(t('rp.week'))}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span></div>
    <div class="phead"><h2>${t('rp.week')}</h2><span class="mono muted">${dm(w.from)}–${dm(w.to)}</span></div>
    <section class="rpb"><div class="wkbig"><b>${w.xp}</b><small>XP</small>${delta}</div><div class="wkcols">${cols}</div></section>
    <section class="rpb"><div class="wkact">${act}</div></section>
    <section class="rpb"><div class="wkbody"><span>${bodyIcon('sleep')}<b>${w.sleep == null ? '–' : `${w.sleep.toLocaleString(t('tl.loc'))}h`}</b></span><span>${bodyIcon('train')}<b>${w.train.goal ? `${w.train.n}/${w.train.goal}` : w.train.n}</b></span><span>${bodyIcon('body')}<b>${w.steps == null ? '–' : kNum(w.steps)}</b></span></div></section>
    <button class="rpgo" data-act="sunSeen">${glyph.check}<span>${t('rp.seen')}</span></button>
  </div></div>`;
};

