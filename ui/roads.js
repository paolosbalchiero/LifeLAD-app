// Schermata Missioni (docs/design.md, "Missioni rifatta"): strade delle seguite, alveare delle altre, sciolte per durata, contatti.
// Solo disegno e movimenti: i calcoli sono in core/roads.js, le azioni le fa app.js.
import { FAMILY, missionContact, estimate, bareTitle, isBlocked, FADE_DAYS } from '../core/index.js';
import { t } from './i18n.js';
import { icon, glyph, lad, FAMILY_ANIM } from './draw.js';
import { followBtn } from './tiles.js';
import { esc, HEX } from './today.js';

const FADE_MAX = 45; // il fondo ingrigisce al massimo fin qui: spento sembrerebbe disattivato
const CHECK = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.5 4.5 8.5-9.5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Col mese in lettere: "1/2" accanto a un conto sembrerebbe un altro conto.
const dm = d => new Date(`${d.slice(0, 10)}T12:00:00Z`).toLocaleDateString(t('tl.loc'), { day: 'numeric', month: 'short', timeZone: 'UTC' }).replace('.', '');
const short = m => esc(m.short || bareTitle(m.title));
const fam = s => `fam-${FAMILY[s.contact]}`;
// Quanto dura, senza scriverlo: un esagono che si riempie come un orologio, pieno a un'ora (Pol, 25/12: niente scrittine).
const pie = f => {
  if (f >= 1) return HEX;
  const at = d => { const r = 9.1 / Math.cos((d % 60 - 30) * Math.PI / 180), a = d * Math.PI / 180; return `${(12 + r * Math.sin(a)).toFixed(2)} ${(12 - r * Math.cos(a)).toFixed(2)}`; };
  const end = f * 360, pts = [at(0)];
  for (let d = 60; d < end; d += 60) pts.push(at(d));
  return `M12 12L${pts.join('L')}L${at(end)}Z`;
};
const dial = (mins, label) => `<svg class="hdial" viewBox="0 0 24 24" role="img" aria-label="${esc(label)}"><path d="${HEX}"/><path class="dlf" d="${pie(Math.max(1, Math.ceil(mins / 15)) / 4)}"/></svg>`;
const min = m => dial(estimate(m), `${estimate(m)} min`);
const hex = cls => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="${HEX}"/></svg>`;
// Esagono chiaro con l'avanzamento lungo il bordo: il nome resta sulla tinta chiara e si legge.
const ring = (f, more = '') => `<svg class="rgx" viewBox="-1 -1 26 26" aria-hidden="true"><path d="${HEX}" class="rg0"/><path d="${HEX}" class="rgt"/>${f > 0 ? `<path d="${HEX}" class="rgk" pathLength="100" stroke-dasharray="${(100 * f).toFixed(1)} 200"/>` : ''}</svg>${more}`;
const addBtn = (m, picks, cls) => { const on = picks.has(m.id); return `<button class="${cls}" data-act="pickGo" data-id="${esc(m.id)}" aria-pressed="${on}" aria-label="${esc(`${t(on ? 'mi.out' : 'mi.in')}: ${m.title}`)}"><span>${on ? CHECK : glyph.plus}</span></button>`; };

// Una mossa grande con Inizia, due piccole da aprire, il lucchetto più vicino, Segui e il conto che apre la storyline intera.
const panel = (s, { missions, picks }) => {
  const [a, ...rest] = s.moves.map(id => missions[id]), lock = missions[s.locked[0]];
  // Adesso niente si può fare: la prossima si vede lo stesso, senza Inizia.
  const small = a ? rest : [missions[s.next]].filter(m => m && m !== lock);
  // Albero (26/12): la main quest della storyline, con la sua data.
  const mq = s.ids.map(id => missions[id]).find(m => m?.main && m.status !== 'done');
  return `<div class="rpan" data-act="noop">
    ${a ? `<div class="rbig"><button class="rgo" data-act="start" data-id="${esc(a.id)}" aria-label="${esc(t('startThis', { v: a.title }))}">${glyph.play}</button><button class="rbt" data-act="open" data-id="${esc(a.id)}"><b>${short(a)}</b>${min(a)}</button>${addBtn(a, picks, 'radd')}</div>` : ''}
    ${small.length ? `<div class="rsm">${small.map(m => `<button data-act="open" data-id="${esc(m.id)}"><b>${short(m)}</b>${min(m)}</button>`).join('')}</div>` : ''}
    ${mq ? `<button class="rmq" data-act="openStory" data-id="${esc(mq.id)}">${icon('boss', 'ic')}<b>${short(mq)}</b>${mq.aim || mq.due || mq.when ? `<span class="mono">${dm(mq.aim || mq.due || mq.when)}</span>` : ''}</button>` : ''}
    <div class="rft">${lock ? `<button class="rlk mono" data-act="open" data-id="${esc(lock.id)}">${glyph.lock}<span>${short(lock)}</span></button>` : '<span class="rlk"></span>'}${followBtn(s.name, s.followed)}<button class="rcnt mono" data-act="openStory" data-id="${esc(s.next || s.ids[0])}" aria-label="${esc(`${s.name}: ${s.done}/${s.total}`)}">${s.done}/${s.total}${glyph.chev}</button></div>
  </div>`;
};

const road = (s, ctx, open) => {
  const { missions, nowMs } = ctx;
  const cells = s.ids.map((id, i) => {
    const m = missions[id], done = m.status === 'done', here = i === s.at, now = i === s.shadow, locked = !done && isBlocked(m, missions, nowMs);
    const k = here ? 'n' : done ? 'd' : locked ? 'b' : 't';
    const inside = `${here ? (now ? hex('rh0') : '') + lad({ family: FAMILY[s.contact], size: 42, label: '' }) : hex(done ? 'rhd' : 'rh0')}${locked && !here ? `<i>${glyph.lock}</i>` : ''}`;
    // Chiusa si tocca tutta la strada e si apre; aperta ogni esagono porta alla sua missione.
    return `<${open ? 'button' : 'span'} class="rhx${now ? ' rnow' : ''}" data-i="${i}" ${open ? `data-act="open" data-id="${esc(id)}" aria-label="${esc(`${m.title} · ${t(`sp.${k}`)}`)}"` : `data-m="${esc(id)}"`}>${inside}</${open ? 'button' : 'span'}>`;
  }).join('');
  const end = s.finished ? `<span class="rhx">${lad({ family: FAMILY[s.contact], anim: FAMILY_ANIM[FAMILY[s.contact]], size: 42, label: '' })}</span>` : '';
  return `<section class="roadc ${fam(s)}" data-road="${esc(s.name)}" style="--fade:${s.finished ? 0 : Math.round(s.idle / FADE_DAYS * FADE_MAX)}%"${s.finished ? '' : ` data-act="road" data-s="${esc(s.name)}"`}>
    <${s.finished ? 'div' : 'button'} class="roadh"${s.finished ? '' : ` data-act="road" data-s="${esc(s.name)}" aria-expanded="${open}"`}><b>${esc(s.name)}</b><span class="mono">${s.due ? `${dm(s.due)} · ` : ''}${s.done}/${s.total}</span></${s.finished ? 'div' : 'button'}>
    <div class="roadx">${cells}${end}</div>
    ${s.finished ? ctx.next : open ? panel(s, ctx) : ''}
  </section>`;
};

const hive = (b, ctx, { open, more }) => {
  const list = [...b.others, ...(more ? b.later : []), ...(b.later.length ? [null] : [])];
  let html = '';
  for (let i = 0, r = 0; i < list.length; r++) {
    const row = list.slice(i, i += r % 2 ? 3 : 4), sel = row.find(s => s && s.name === open);
    html += `<div class="hvr${sel ? ' hvo' : ''}">${row.map(s => s
      ? `<button class="hvx ${fam(s)}${sel && sel !== s ? ' hvd' : ''}" data-act="road" data-s="${esc(s.name)}" aria-expanded="${s === sel}" aria-label="${esc(`${s.name}, ${s.done}/${s.total}${s.due ? `, ${dm(s.due)}` : ''}`)}">${ring(s.done / s.total)}<span><b lang="${t('tl.loc').slice(0, 2)}">${esc(ctx.names[s.name] || s.name)}</b><i class="mono">${s.soon ? dm(s.due) : `${s.done}/${s.total}`}</i></span></button>`
      : `<button class="hvx hvm" data-act="moreStill" aria-expanded="${more}" aria-label="${esc(t('mi.later', { n: b.later.length }))}">${ring(0)}<span><b class="mono">${more ? '−' : '+'}${b.later.length}</b></span></button>`).join('')}</div>${sel ? `<section class="hvp ${fam(sel)}">${panel(sel, ctx)}</section>` : ''}`;
  }
  return html ? `<div class="hvw">${html}</div>` : '';
};

export const LOOSE_MAX = 3;
const looseCols = (b, { missions, picks }, all) => !b.loose.some(c => c.length) ? '' : `<div class="lcols">${b.loose.map((ids, i) => {
  const full = all.has(i), more = ids.length - LOOSE_MAX;
  // Le altre spuntano da sotto la terza: due bordi coi loro colori. Aperte, un − le rimette via.
  const peek = more > 0 ? `<button class="lmore" data-act="looseAll" data-i="${i}" aria-expanded="${full}" aria-label="${esc(t('moreN', { n: more }))}">${full ? '<b class="mono">−</b>' : ids.slice(LOOSE_MAX, LOOSE_MAX + 2).map(id => `<i class="fam-${FAMILY[missionContact(missions[id])]}"></i>`).join('')}</button>` : '';
  return `<div class="lcol"><div class="lhead">${ids.length ? dial([15, 30, 60][i], ['15 min', '30 min', '1 h +'][i]) : ''}</div>${ids.slice(0, full ? 99 : LOOSE_MAX).map(id => {
    const m = missions[id];
    return `<div class="lcard lc${i} fam-${FAMILY[missionContact(m)]}" data-act="open" data-id="${esc(id)}" role="button" tabindex="0"><b>${short(m)}</b>${addBtn(m, picks, 'ladd')}</div>`;
  }).join('')}${peek}</div>`;
}).join('')}</div>`;

const contactRow = contacts => `<div class="ctrow">${contacts.map(c => `<button class="fam-${FAMILY[c.id]}" data-act="contact" data-c="${c.id}" aria-label="${esc(t('contactTile', { name: t(`contact.${c.id}`), n: c.open, s: c.stories }))}"><span>${hex('')}${icon(c.id, 'ic')}</span><i class="mono">${c.open}</i></button>`).join('')}</div>`;

const lens = on => `<button class="lens" data-act="lens" aria-pressed="${on}" aria-label="${esc(t('searchPh'))}">${on ? glyph.close : glyph.search}</button>`;
export const missionsHero = ({ lensOpen }) => `<button class="ladbtn mlad" data-act="openMe" aria-label="Lad">${lad({ state: 'pronto', size: 78, label: 'Lad' })}</button><h1>${t('nav.missions')}</h1>${lens(lensOpen)}`;
// Scorrendo resta questa: il Lad riporta in cima, ogni esagono alla sua strada.
export const missionsStick = b => `<button class="msl" data-act="nav" data-tab="missions" aria-label="${t('nav.missions')}">${lad({ state: 'pronto', size: 44, label: '' })}</button><div>${b.roads.map(s => `<button class="mshx ${fam(s)}" data-act="toRoad" data-s="${esc(s.name)}" aria-label="${esc(`${s.name}: ${s.done}/${s.total}`)}">${ring(s.done / s.total, `<i class="mono">${s.done}/${s.total}</i>`)}</button>`).join('')}</div>${lens(false)}`;

export const missionsPage = (b, contacts, ctx, { open, more, looseAll, lead = '' }) => {
  const byName = new Map([...b.others, ...b.later].map(s => [s.name, s]));
  // Fine strada: tre proposte per la prossima da seguire.
  const next = `<div class="rnext">${b.next.map(n => byName.get(n)).map(s => `<button class="${fam(s)}" data-act="follow" data-name="${esc(s.name)}" aria-label="${esc(`${t('tl.follow')}: ${s.name}`)}">${ring(s.done / s.total)}<b>${esc(ctx.names[s.name] || s.name)}</b></button>`).join('')}</div>`;
  const c = { ...ctx, next: b.next.length ? next : '' };
  return `${lead}${b.roads.length ? `<div class="roads">${b.roads.map(s => road(s, c, s.name === open)).join('')}</div>` : ''}${hive(b, c, { open, more })}${looseCols(b, c, looseAll)}${contactRow(contacts)}`;
};

// ---------- dopo il disegno ----------
// La strada resta dove l'hai lasciata; la prima volta è centrata sul Lad.
const roadX = {};
export const placeRoads = box => {
  for (const c of box.querySelectorAll('.roadc')) {
    const x = c.querySelector('.roadx'), at = x.querySelector('.lad')?.parentElement, k = c.dataset.road;
    if (roadX[k] === undefined && at) roadX[k] = at.offsetLeft - x.clientWidth / 2 + at.offsetWidth / 2;
    x.scrollLeft = roadX[k] || 0;
    if (!x.heard) { x.heard = true; x.addEventListener('scroll', () => { roadX[k] = x.scrollLeft; }, { passive: true }); }
  }
};
export const forgetRoads = (name = null) => { for (const k of name ? [name] : Object.keys(roadX)) delete roadX[k]; };

// Il Lad cammina fino al punto nuovo e gli esagoni si riempiono al suo passaggio; i lucchetti appena aperti saltano via.
export const playNews = (box, news) => {
  for (const c of box.querySelectorAll('.roadc')) {
    const n = news[c.dataset.road], x = c.querySelector('.roadx'), me = x?.querySelector('.lad');
    if (!n || !me) continue;
    const cells = [...x.querySelectorAll('.rhx')], here = cells.indexOf(me.parentElement), step = Math.min(n.walk, here), w = me.parentElement.offsetWidth;
    if (step) {
      const ms = Math.min(1600, 450 + 260 * step);
      const hops = Array.from({ length: step * 2 + 1 }, (_, i) => ({ transform: `translate(${-w * (step - i / 2)}px, ${i % 2 ? -7 : 0}px)` }));
      me.animate(hops, { duration: ms, delay: 350, fill: 'backwards', easing: 'linear' });
      cells.slice(here - step, here).forEach((cell, i) => cell.firstElementChild.animate([{ opacity: .15, transform: 'scale(.6)' }, { opacity: 1, transform: 'scale(1.15)', offset: .6 }, { opacity: 1, transform: 'none' }], { duration: 320, delay: 350 + ms * (i + .4) / step, fill: 'backwards' }));
    }
    for (const cell of cells) {
      if (!n.freed.includes(cell.dataset.m || cell.dataset.id) || cell.contains(me)) continue;
      const i = document.createElement('i');
      i.innerHTML = glyph.lock;
      cell.append(i);
      i.animate([{ transform: 'none', opacity: .8 }, { transform: 'rotate(-14deg)', offset: .2 }, { transform: 'rotate(14deg)', offset: .4 }, { transform: 'translateY(-26px) rotate(40deg)', opacity: 0 }], { duration: 900, delay: 700, fill: 'both', easing: 'ease-out' }).finished.then(() => i.remove(), () => i.remove());
    }
  }
};
