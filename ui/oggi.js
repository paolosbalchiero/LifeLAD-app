// Le aggiunte a Oggi (tavola 11, scelte di Pol il 22/12): attese con Riprendi, Piccole cose, Non so che fare.
// "Non so che fare" in cima solo se non c'è niente in programma; altrimenti un bottoncino in fondo che apre un foglio.
import { FAMILY, missionContact, estimate, closeXp, OLD_TO_LAD, bareTitle } from '../core/index.js';
import { t } from './i18n.js';
import { icon, glyph } from './draw.js';
import { habitIcon } from './habicons.js';
import { esc, tag, weightMark, HEX, reasonBadge } from './today.js';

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

// Il brief del mattino (Pol, 25/12, disegno A): la catena delle missioni e sotto impegni, scadenze e mail; toccando un
// segno si apre il suo elenco.
const CLOCK_ICO = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M12 7.6V12l3 2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>';
const MAIL_ICO = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M3.5 6h17v12h-17Z M4 6.5l8 6.5 8-6.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
const brHm = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
// La missione della giornata: tocchi la storyline, poi scegli tra quelle che oggi si possono fare. Nel brief con gli
// esagoni grandi; tolto il brief resta una riga piccola finché non scegli.
const ASK_ROWS = 5;
export const askBox = (ask, missions, open = null, small = false, short = {}) => {
  const s = ask.length === 1 && open !== '' ? ask[0] : ask.find(x => x.name === open);
  const fam = x => `fam-${FAMILY[x.contact] ?? 'making'}`;
  const hex = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>`;
  // In Oggi (small) la stessa cosa del brief, in una riga sola: esagono col conteggio e nome corto (game/names).
  const heads = ask.map(x => `<button class="skn ${fam(x)}${s === x ? ' skon' : ''}" data-act="askTab" data-s="${esc(s === x ? '' : x.name)}" aria-expanded="${s === x}"><span class="skh">${hex}<i class="mono">${x.done}/${x.total}</i></span><b>${esc(small ? short[x.name] || x.name : x.name)}</b></button>`).join('');
  const rows = s ? s.ids.slice(0, ASK_ROWS).map(id => { const m = missions[id]; return `<button class="brl fam-${FAMILY[missionContact(m)] ?? 'making'}" data-act="askPick" data-id="${esc(id)}"><span class="brb"></span><b>${esc(m.short || bareTitle(m.title))}</b><span class="mono">${estimate(m)} min</span><span class="skp">${glyph.plus}</span></button>`; }).join('') : '';
  return `<div class="skb${small ? ' sksm' : ''}" role="group" aria-label="${esc(t('br.ask'))}"><h3>${t('br.ask')}</h3><div class="sks n${ask.length}">${heads}</div>${rows ? `<div class="brls">${rows}</div>` : ''}</div>`;
};
export const briefCard = (b, missions, open = null, ask = '') => {
  const name = m => esc(m.short || bareTitle(m.title));
  const fam = m => `fam-${FAMILY[missionContact(m)] ?? 'making'}`;
  const node = x => { const m = missions[x.id]; return `<button class="brn ${fam(m)}${x.done ? ' brok' : ''}" data-act="open" data-id="${esc(x.id)}"><span class="brh"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>${x.done ? glyph.check : icon(missionContact(m), 'ic')}</span><b>${name(m)}</b><span class="mono">${estimate(m)} min</span></button>`; };
  const chip = (k, ico, txt, label) => `<button class="brc${open === k ? ' bron' : ''}" data-act="briefTab" data-k="${k}" aria-expanded="${open === k}" aria-label="${esc(label)}">${ico}<span>${txt}</span></button>`;
  const line = (m, ico, txt, right, attr) => `<${attr.startsWith('href') ? 'a' : 'button'} class="brl ${m ? fam(m) : ''}" ${attr}><span class="brb"></span>${ico}<b>${txt}</b>${right ? `<span class="mono">${esc(right)}</span>` : ''}</${attr.startsWith('href') ? 'a' : 'button'}>`;
  const go = id => `data-act="open" data-id="${esc(id)}"`;
  const EV = icon('evento', 'ic');
  const rows = open === 'ev' ? b.events.map(e => line(missions[e.id], EV, name(missions[e.id]), brHm(e.start), go(e.id)))
    : open === 'due' ? b.dues.map(x => line(missions[x.id], CLOCK_ICO, name(missions[x.id]), t(x.due === b.day ? 'o2.today' : 'o2.tomorrow'), go(x.id)))
      : open === 'mail' ? b.mails.map(x => line(missions[x.id], MAIL_ICO, esc(x.who ? `${x.who}: ${x.t}` : x.t), x.at, x.id ? go(x.id) : x.u ? `href="${esc(x.u)}" target="_blank" rel="noopener"` : 'disabled')) : [];
  const chips = [b.events.length ? chip('ev', EV, b.events.length === 1 ? brHm(b.events[0].start) : b.events.length, t(b.events.length === 1 ? 'dv.evOne' : 'dv.evN', { n: b.events.length })) : '',
    b.dues.length ? chip('due', CLOCK_ICO, b.dues.length, t(b.dues.length === 1 ? 'dv.dueOne' : 'dv.dueN', { n: b.dues.length })) : '',
    b.mails.length ? chip('mail', MAIL_ICO, b.mails.length, t('br.mails', { n: b.mails.length })) : ''].join('');
  return `<section class="brief" aria-label="${esc(t('br.title'))}"><button class="ckx brx" data-act="briefShut" aria-label="${t('close')}">${glyph.close}</button>
    ${b.chain.length ? `<div class="brchain n${b.chain.length}">${b.chain.map(node).join('')}</div>` : ''}
    ${chips ? `<div class="brcs">${chips}</div>` : ''}${rows.length ? `<div class="brls">${rows.join('')}</div>` : ''}${ask}</section>`;
};

// La scelta della sera (Pol, 24/12): gli impegni di domani e tre missioni; ne tocchi una e domani è la principale.
const eveWhy = (x, missions, v, short) => {
  const m = missions[x.id], k = x.why?.kind;
  if (k === 'today' || k === 'plan') return reasonBadge({ kind: 'tomorrow' }, missions);
  if (k === 'before' || k === 'off') return reasonBadge(x.why, missions);
  if (m.due && !m.repeat) return reasonBadge(null, missions, m, v.today);
  return m.story ? reasonBadge({ kind: 'follow', story: short[m.story] || m.story }, missions) : '';
};
export const eveningCard = (v, missions, short = {}) => {
  const fam = m => `fam-${FAMILY[missionContact(m)] ?? 'making'}`, name = m => esc(m.short || bareTitle(m.title));
  return `<section class="brief eve" aria-label="${esc(t('eve.title'))}"><button class="ckx brx" data-act="eveShut" aria-label="${t('close')}">${glyph.close}</button>
    <h3>${t('eve.title')}</h3>
    ${v.events.length ? `<div class="brls">${v.events.map(e => { const m = missions[e.id]; return `<button class="brl ${fam(m)}" data-act="open" data-id="${esc(m.id)}"><span class="brb"></span>${icon('evento', 'ic')}<b>${name(m)}</b><span class="mono">${brHm(e.start)}</span></button>`; }).join('')}</div>` : ''}
    ${v.list.length ? `<div class="evl" role="group" aria-label="${esc(t('eve.pick'))}">${v.list.map(x => { const m = missions[x.id], on = v.chosen === x.id; return `<button class="evr ${fam(m)}${on ? ' evon' : v.chosen ? ' evoff' : ''}" data-act="evePick" data-id="${esc(m.id)}" aria-pressed="${on}"><span class="evh"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>${on ? glyph.check : icon(missionContact(m), 'ic')}</span><span class="evt"><b>${name(m)}</b><span class="evm"><span class="mono">${estimate(m)} min</span>${eveWhy(x, missions, v, short)}</span></span></button>`; }).join('')}</div>` : ''}
  </section>`;
};
