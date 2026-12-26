// Schermata Missioni come archivio (docs/design.md, "Missioni come archivio", 26/12/2026): le storyline seguite coi
// rami come linee della metro, l'alveare di tutte le altre, le sciolte in un alveare per contatto. Niente consigli.
// Solo disegno e movimenti: i calcoli sono in core/roads.js, le azioni le fa app.js.
import { FAMILY, missionContact, estimate, bareTitle, isBlocked, FADE_DAYS, branchStrips, hotDate } from '../core/index.js';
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


// ---------- le linee ----------
// Ogni ramo corre da sinistra a destra: le fatte piccole e accostate, il Lad, le fermate da fare; in fondo la linea
// sale nel tronco che porta alla main quest. Impellenti (bordo spesso e data) solo per data: l'archivio non consiglia.
const DIAMOND = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5 21.5 12 12 21.5 2.5 12Z"/></svg>';
const HEXSVG = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/></svg>`;
const LOOP = '<svg class="hdial" viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 9.5a6 6 0 0 1 10.6-2.2M17.5 14.5a6 6 0 0 1-10.6 2.2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M17.8 3.6v4.4h-4.4M6.2 20.4V16h4.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const picked = (id, ctx) => ctx.picks.has(id) ? `<s class="lpk">${CHECK}</s>` : '';
const stop = (m, ctx) => {
  const { missions, nowMs } = ctx, d = hotDate(m, ctx.day), locked = isBlocked(m, missions, nowMs);
  return `<button class="tup${d ? ' hot' : ''}${m.tappa ? ' tp' : ''}" data-act="open" data-id="${esc(m.id)}" data-pick="${esc(m.id)}" aria-label="${esc(m.title)}">${m.tappa ? DIAMOND : HEXSVG}${locked ? `<i>${glyph.lock}</i>` : ''}${d ? `<em class="mono">${dm(d)}</em>` : ''}${picked(m.id, ctx)}</button>`;
};
const minis = (ids, missions) => ids.map(id => `<button class="tud" data-act="open" data-id="${esc(id)}" aria-label="${esc(missions[id].title)}">${HEXSVG}</button>`).join('');
const strip = (st, s, ctx, last) => {
  const { missions } = ctx, head = missions[st.head];
  const me = `<span class="tume">${lad({ family: FAMILY[s.contact], size: 24, label: '' })}</span>`;
  return `<div class="tur${last ? ' last' : ''}"><span class="tul">${short(head)}</span><div class="tux">${minis(st.done, missions)}${st.open.length ? me : ''}${st.open.map(id => stop(missions[id], ctx)).join('')}</div><i class="tuj"></i></div>`;
};
export const branches = (s, ctx) => {
  const { missions } = ctx, b = branchStrips(missions, s.name, ctx.day), mq = missions[b.main];
  const d = mq && (mq.aim || mq.due || mq.when);
  // Finita: il Lad festeggia sulla main quest.
  const end = s.finished ? `<span class="tuq tuqd">${lad({ family: FAMILY[s.contact], anim: FAMILY_ANIM[FAMILY[s.contact]], size: 34, label: '' })}</span>`
    : mq ? `<button class="tuq${hotDate(mq, ctx.day) ? ' hot' : ''}" data-act="open" data-id="${esc(mq.id)}" data-pick="${esc(mq.id)}" aria-label="${esc(mq.title)}">${icon('boss', 'ic')}</button>` : '';
  const top = mq ? `<div class="tum${b.strips.length ? '' : ' alone'}"><span class="tumd">${minis(b.done, missions)}</span><button class="tumt" data-act="open" data-id="${esc(mq.id)}"><b>${short(mq)}</b>${d ? `<span class="mono">${dm(d)}</span>` : ''}</button><span class="tuj">${end}</span></div>`
    : b.done.length || s.finished ? `<div class="tum alone"><span class="tumd">${minis(b.done, missions)}</span><span></span><span class="tuj">${end}</span></div>` : '';
  return `<div class="tuw">${top}${b.strips.map((st, i) => strip(st, s, ctx, i === b.strips.length - 1)).join('')}</div>`;
};
const head = s => `<div class="roadh"><button class="tuh" data-act="openStory" data-id="${esc(s.next || s.ids[0])}"><b>${esc(s.name)}</b></button><span class="mono">${s.due && !s.finished ? `${dm(s.due)} · ` : ''}${s.done}/${s.total}</span>${followBtn(s.name, s.followed)}</div>`;
const branchCard = (s, ctx) => `<section class="roadc tuc ${fam(s)}" data-road="${esc(s.name)}" style="--fade:${s.finished ? 0 : Math.round(s.idle / FADE_DAYS * FADE_MAX)}%">${head(s)}${branches(s, ctx)}</section>`;

// ---------- l'alveare delle storyline ----------
// Alveare vero (Pol, 26/12): le file da 4 e da 3 si alternano sempre; una fila corta si riempie di posti vuoti
// a destra invece di centrarsi, se no finisce sopra quella di prima.
const pad = (cells, r) => [...cells, ...Array(Math.max(0, (r % 2 ? 3 : 4) - cells.length)).fill('<span class="hvx hvgap" aria-hidden="true"></span>')].join('');
const rows = cells => { let html = ''; for (let i = 0, r = 0; i < cells.length; r++) html += `<div class="hvr">${pad(cells.slice(i, i += r % 2 ? 3 : 4), r)}</div>`; return html; };
// Tutte le aperte, le ferme più sbiadite; in fondo "✓ n" apre le finite. Toccandone una si apre sotto la sua fila.
const hive = (b, ctx, { open, more }) => {
  const list = [...b.others, ...b.later, ...(b.finished.length ? [null] : []), ...(more ? b.finished : [])];
  const cell = (s, sel) => s
    ? `<button class="hvx ${fam(s)}${sel && sel !== s ? ' hvd' : ''}${b.later.includes(s) ? ' hvf' : ''}${s.finished ? ' hvk' : ''}" data-act="road" data-s="${esc(s.name)}" aria-expanded="${s === sel}" aria-label="${esc(`${s.name}, ${s.done}/${s.total}${s.due ? `, ${dm(s.due)}` : ''}`)}">${ring(s.done / s.total)}<span><b lang="${t('tl.loc').slice(0, 2)}">${esc(ctx.names[s.name] || s.name)}</b><i class="mono">${s.finished ? CHECK : s.soon ? dm(s.due) : `${s.done}/${s.total}`}</i></span></button>`
    : `<button class="hvx hvm" data-act="moreStill" aria-expanded="${more}" aria-label="${esc(t('mi.finished', { n: b.finished.length }))}">${ring(0)}<span><b class="mono">${more ? '−' : CHECK}${more ? '' : ` ${b.finished.length}`}</b></span></button>`;
  let html = '';
  for (let i = 0, r = 0; i < list.length; r++) {
    const row = list.slice(i, i += r % 2 ? 3 : 4), sel = row.find(s => s && s.name === open);
    html += `<div class="hvr${sel ? ' hvo' : ''}">${pad(row.map(s => cell(s, sel)), r)}</div>${sel ? `<section class="hvp tuc ${fam(sel)}">${head(sel)}${branches(sel, ctx)}</section>` : ''}`;
  }
  return html ? `<div class="hvw">${html}</div>` : '';
};

// ---------- le sciolte ----------
// Un grappolo di esagoni per contatto, il primo col contatto che apre la sua pagina. Dentro: lo spicchio della durata,
// il giro per le ripetibili, l'ora per gli impegni.
const looseCell = (m, ctx) => {
  const d = hotDate(m, ctx.day);
  const mark = m.type === 'evento' && m.when?.length >= 16 ? `<i class="mono lhh">${m.when.slice(11, 16)}</i>` : m.repeat || m.again ? LOOP : min(m);
  return `<button class="hvx lhx fam-${FAMILY[missionContact(m)]}${d ? ' hot' : ''}" data-act="open" data-id="${esc(m.id)}" data-pick="${esc(m.id)}" aria-label="${esc(m.title)}">${ring(0)}<span>${mark}<b lang="${t('tl.loc').slice(0, 2)}">${short(m)}</b>${d ? `<i class="mono">${dm(d)}</i>` : ''}</span>${picked(m.id, ctx)}</button>`;
};
const looseHive = (b, ctx) => b.hive.map(g => `<div class="hvw lhv">${rows([`<button class="hvx lct fam-${FAMILY[g.c]}" data-act="contact" data-c="${g.c}" aria-label="${esc(t(`contact.${g.c}`))}">${hex('lcth')}<span>${icon(g.c, 'ic')}<i class="mono">${g.ids.length}</i></span></button>`, ...g.ids.map(id => looseCell(ctx.missions[id], ctx))])}</div>`).join('');

const lens = on => `<button class="lens" data-act="lens" aria-pressed="${on}" aria-label="${esc(t('searchPh'))}">${on ? glyph.close : glyph.search}</button>`;
export const missionsHero = ({ lensOpen }) => `<button class="ladbtn mlad" data-act="openMe" aria-label="Lad">${lad({ state: 'pronto', size: 78, label: 'Lad' })}</button><h1>${t('nav.missions')}</h1>${lens(lensOpen)}`;
// Scorrendo resta questa: il Lad riporta in cima, ogni esagono alla sua storyline.
export const missionsStick = b => `<button class="msl" data-act="nav" data-tab="missions" aria-label="${t('nav.missions')}">${lad({ state: 'pronto', size: 44, label: '' })}</button><div>${b.roads.map(s => `<button class="mshx ${fam(s)}" data-act="toRoad" data-s="${esc(s.name)}" aria-label="${esc(`${s.name}: ${s.done}/${s.total}`)}">${ring(s.done / s.total, `<i class="mono">${s.done}/${s.total}</i>`)}</button>`).join('')}</div>${lens(false)}`;

export const missionsPage = (b, ctx, { open, more, lead = '' }) =>
  `${lead}${b.roads.length ? `<div class="roads">${b.roads.map(s => branchCard(s, ctx)).join('')}</div>` : ''}${hive(b, ctx, { open, more })}${looseHive(b, ctx)}`;

// ---------- dopo il disegno ----------
// Chiusa una missione: la sua fermata si rimpicciolisce e scivola tra le fatte, poi il Lad salta alla fermata dopo.
// I lucchetti appena aperti saltano via.
export const playNews = (box, news) => {
  for (const n of Object.values(news)) {
    for (const id of n.closed || []) {
      const el = box.querySelector(`.tud[data-id="${CSS.escape(id)}"]`), me = el?.closest('.tur')?.querySelector('.tume');
      if (!el) continue;
      el.animate([{ transform: 'translateX(22px) scale(1.9)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 480, delay: 350, easing: 'cubic-bezier(.3,.7,.3,1)', fill: 'backwards' });
      me?.animate([{ transform: 'translateX(-30px)' }, { transform: 'translate(-15px, -16px)', offset: .5 }, { transform: 'none' }], { duration: 520, delay: 700, easing: 'ease-in-out', fill: 'backwards' });
    }
    for (const id of n.freed || []) {
      const cell = box.querySelector(`.tup[data-id="${CSS.escape(id)}"]`);
      if (!cell) continue;
      const i = document.createElement('i');
      i.innerHTML = glyph.lock;
      cell.append(i);
      i.animate([{ transform: 'none', opacity: .8 }, { transform: 'rotate(-14deg)', offset: .2 }, { transform: 'rotate(14deg)', offset: .4 }, { transform: 'translateY(-26px) rotate(40deg)', opacity: 0 }], { duration: 900, delay: 900, fill: 'both', easing: 'ease-out' }).finished.then(() => i.remove(), () => i.remove());
    }
  }
};
