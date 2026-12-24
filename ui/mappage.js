// Schermata Mappa (tavola 8, B "Le tue strade" con "Da fare fuori" di A). Solo disegno: le azioni le fa app.js.
import { personChips } from './people.js';
import { FAMILY, PLACE_GROUPS, placeType, placeContact, placeLinks, fromHome } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, HEX, tag, tagTo } from './today.js';
import { missionRow } from './missions.js';

const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const km1 = km => km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace('.', lang() === 'it' ? ',' : '.')} km`;
const linkify = text => esc(text).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https?:\/\//, '').slice(0, 40)}</a>`);
const hexIc = cls => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="${HEX}"/></svg>`;
export const FIRST_OUT = 4;

// Lo scheletro si disegna una volta sola: il canvas resta vivo tra un aggiornamento e l'altro.
export const mapSkeleton = () => `<div class="mhead"><h1>${t('nav.map')}</h1><span class="mono muted" id="mapSub"></span></div>
  <section class="mapw" id="mapW"><canvas aria-label="${t('map.aria')}" role="img"></canvas>
    <div class="mzoom"><button data-act="mz" data-z="in" aria-label="${t('map.zoomIn')}">${glyph.plus}</button><button data-act="mz" data-z="out" aria-label="${t('map.zoomOut')}"><svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg></button><button data-act="mz" data-z="home" aria-label="${t('map.home')}">${icon('casa', 'ic')}</button></div>
    <span class="mattr mono">© OpenStreetMap · Comune di Milano</span>
    <p class="mload mono" id="mapLoad">${t('map.loading')}</p></section>
  <div class="mchips" id="mapChips"></div>
  <div class="mside" id="mapSide"></div>`;

export const mapSub = ex => ex ? t('map.sub', { a: ex.touched.size, b: ex.total, k: Math.round(ex.km) }) : '';

export const mapChips = (show, { tracks, hasMissions }) => {
  const chip = (k, label) => `<button class="mchip${show[k] !== false ? ' on' : ''}" data-act="mf" data-k="${k}" aria-pressed="${show[k] !== false}">${esc(label)}</button>`;
  const light = k => { const on = show.trk !== false && (show.trkKind || 'all') === k; return `<button class="mchip lit${on ? ' on' : ''}" data-act="mt" data-k="${k}" aria-pressed="${on}">${esc(t(`map.trk.${k}`))}</button>`; };
  return [
    tracks ? `<span class="mlit">${['all', 'w', 'b'].map(light).join('')}</span>` : '',
    chip('d', t('map.f.d')),
    hasMissions ? chip('m', t('map.f.m')) : '',
    ...PLACE_GROUPS.map(g => chip(g, t(`map.g.${g}`)))
  ].join('');
};

const exploreCard = (ex, state) => {
  if (!ex) return `<section class="blk"><div class="xcard"><span class="mono muted">${state === 'none' ? t('map.noTracks') : t('map.tracksLoading')}</span></div></section>`;
  const since = ex.since ? new Date(`${ex.since}T12:00:00Z`).toLocaleDateString(loc(), { month: 'long', year: 'numeric', timeZone: 'UTC' }) : '';
  return `<section class="blk"><div class="xcard" data-act="det" data-k="quarters" role="button" tabindex="0">
    <div class="xrow"><b class="xbig">${ex.touched.size}<span>/${ex.total}</span></b><span class="mono">${t('map.quarters')}</span></div>
    <div class="qbar" aria-hidden="true"><i style="width:${(100 * ex.touched.size / Math.max(1, ex.total)).toFixed(1)}%"></i></div>
    <span class="mono muted">${t('map.walked', { d: ex.days, k: Math.round(ex.km), s: since })}</span></div></section>`;
};

const outSection = (ids, ctx, all) => !ids.length ? '' : `<section class="blk mout"><div class="sech"><h3>${t('map.outside')}</h3><span class="mono muted">${ids.length}</span></div>
  ${ids.slice(0, all ? ids.length : FIRST_OUT).map(id => missionRow(ctx.missions[id], ctx)).join('')}
  ${!all && ids.length > FIRST_OUT ? `<button class="more" data-act="moreOut">${t('map.allN', { n: ids.length })}</button>` : ''}</section>`;

const discoverSection = (ex, qi, todo, home) => {
  const q = ex?.unexplored[qi % Math.max(1, ex.unexplored.length)];
  if (!q && !todo.length) return '';
  return `<div class="mdisc">
    ${q ? `<div class="drow"><button class="dmain" data-act="mapQ" data-q="${esc(q.n)}"><span class="dx">${hexIc('qhx')}</span><span class="pc"><b>${esc(q.n)}</b><span class="mono muted">${t('map.never', { k: km1(q.km), m: q.min })}</span></span></button>${ex.unexplored.length > 1 ? `<button class="pill2" data-act="mapQnext">${t('map.another')}</button>` : ''}</div>` : ''}
    ${todo.map(d => { const w = fromHome(home, d); return `<button class="drow dmain" data-act="pin" data-k="d" data-id="${esc(d.id)}"><span class="dx todo">?</span><span class="pc"><b>${esc(d.title)}</b><span class="mono muted">${[d.place, w ? `${km1(w.km)} · ${w.min}′` : ''].filter(Boolean).map(esc).join(' · ')}</span></span></button>`; }).join('')}</div>`;
};

const discCards = (done, photos) => !done.length ? '' : `<div class="mdone">
  ${done.map(d => `<button class="dcard" data-act="pin" data-k="d" data-id="${esc(d.id)}">${d.photo ? (photos[d.photo] ? `<img src="${photos[d.photo]}" alt="">` : '<span class="ph0"></span>') : `<span class="ph0 star">${glyph.star}</span>`}<span class="pc"><b>${esc(d.title || d.place)}</b><span class="mono muted">${esc(d.place || '')}</span></span></button>`).join('')}</div>`;

export const mapSide = ({ ex, tracksState, out, ctx, outAll, qi, disc, home, photos, geo, progress }) => {
  const list = Object.values(disc || {});
  return `${exploreCard(ex, tracksState)}
  ${outSection(out, ctx, outAll)}
  ${discoveries({ next: discoverSection(ex, qi, list.filter(d => d.todo), home), found: discCards(list.filter(d => !d.todo).sort((a, b) => (b.t || 0) - (a.t || 0)), photos), n: list.filter(d => !d.todo).length, geo, progress })}`;
};

// Scheda di un posto: quanto è lontano a piedi, come arrivarci, orari, cosa prendo, con chi, missioni, indicazioni.
export const placeSheetHtml = ({ p, home, missionIds, missions, ctx, all, story = null }) => {
  const c = placeContact(p);
  const ty = placeType(p);
  const w = fromHome(home, p);
  const ppl = String(p.people || '').split(/,|\s+e\s+|\//).map(x => x.trim()).filter(Boolean);
  const links = placeLinks(p, home);
  return `<div class="veil msheet-veil" data-act="shut"><div class="msheet psheet" role="dialog" aria-modal="true" aria-label="${esc(p.name)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="shtop fam-${FAMILY[c]}">
      <div class="row1">${tagTo(c)}<span class="mono due">${esc(t(`map.k.${ty.label}`))}${p.tgtg && ty.g !== 'tgtg' ? ' · Too Good To Go' : ''}</span></div>
      <h2 class="stitle">${esc(p.name)}${p.branch ? ` <span class="br">${esc(p.branch)}</span>` : ''}</h2>
      ${p.addr ? `<button class="mono klink" data-act="placeMap" data-id="${esc(p.id)}">${esc(p.addr)}${p.approx ? ` · ${t('map.approx')}` : ''}</button>` : ''}
      ${w ? `<div class="pway" data-act="placeMap" data-id="${esc(p.id)}"><b>${t('map.onFoot', { m: w.min })}</b><span class="mono">${t('map.fromHome', { k: km1(w.km) })}</span></div>` : ''}
      ${p.how ? `<p class="how">${linkify(p.how)}</p>` : ''}
      ${links.length ? `<div class="plinks">${links.map(l => `<a class="pill2" href="${esc(l.u)}" target="_blank" rel="noopener">${t(`map.l.${l.k}`)}<span class="mono">↗</span></a>`).join('')}</div>` : ''}
    </div>
    ${p.desc || p.notes ? `<section class="blk">${p.desc ? `<p class="note">${esc(p.desc)}</p>` : ''}${p.notes ? `<p class="note">${linkify(p.notes)}</p>` : ''}</section>` : ''}
    ${p.hours || p.fav?.length || ppl.length || story?.people.length ? `<section class="blk"><dl class="kv">
      ${p.hours ? `<dt class="mono">${t('map.hours')}</dt><dd>${esc(p.hours)}${p.hoursCheck ? ` <span class="mono muted">· ${t('map.check')}</span>` : ''}</dd>` : ''}
      ${p.fav?.length ? `<dt class="mono">${t('map.fav')}</dt><dd>${p.fav.map(f => `<span class="chip">${esc(f)}</span>`).join('')}</dd>` : ''}
      ${story?.people.length ? `<dt class="mono">${t('p.seeHere')}</dt><dd>${story.people.map(x => `<button class="chip pchip" data-act="person" data-k="${esc(x.key)}">${icon('persone', 'ic s13')}${esc(x.name)}</button>`).join('')}</dd>` : ppl.length ? `<dt class="mono">${t('sheet.with')}</dt><dd>${personChips(ppl)}</dd>` : ''}
    </dl></section>` : ''}
    ${missionIds.length ? `<section class="blk"><div class="sech"><h3>${t('map.missionsHere')}</h3><span class="mono muted">${missionIds.length}</span></div>
      ${missionIds.slice(0, all ? missionIds.length : 4).map(id => missionRow(missions[id], ctx)).join('')}
      ${!all && missionIds.length > 4 ? `<button class="more" data-act="morePlace">${t('map.allN', { n: missionIds.length })}</button>` : ''}</section>` : ''}
    ${story?.done.length ? `<section class="blk"><div class="sech"><h3>${t('p.doneHere')}</h3><span class="mono muted">${story.last ? t('p.lastOn', { d: new Date(story.last.t).toLocaleDateString(loc(), { day: 'numeric', month: 'long', timeZone: 'Europe/Rome' }) }) : ''}</span></div>${story.done.slice(0, 3).map(id => missionRow(missions[id], ctx)).join('')}</section>` : ''}
  </div></div>`;
};

// Scheda di una Scoperta: foto, nota, dove, quanto è lontana.
export const discSheetHtml = ({ d, home, photo }) => {
  const w = fromHome(home, d);
  const when = d.t ? new Date(d.t).toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' }) : '';
  const osm = d.lat ? `https://www.openstreetmap.org/?mlat=${d.lat}&mlon=${d.lon}#map=18/${d.lat}/${d.lon}` : '';
  return `<div class="veil msheet-veil" data-act="shut"><div class="msheet psheet" role="dialog" aria-modal="true" aria-label="${esc(d.title)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="shtop disc${d.todo ? ' todo' : ''}">
      <div class="row1"><span class="tag"><span class="dx${d.todo ? ' todo' : ''}">${d.todo ? '?' : glyph.star}</span>${d.todo ? t('map.todo') : t('map.discovery')}</span><span class="mono due">${esc(when)}</span></div>
      <h2 class="stitle">${esc(d.title)}</h2>
      ${d.place ? `<span class="mono">${esc(d.place)}${d.approx ? ` · ${t('map.approx')}` : ''}</span>` : ''}
      ${w ? `<div class="pway"><b>${t('map.onFoot', { m: w.min })}</b><span class="mono">${t('map.fromHome', { k: km1(w.km) })}</span></div>` : ''}
      ${osm || d.src ? `<div class="plinks">${osm ? `<a class="pill2" href="${esc(osm)}" target="_blank" rel="noopener">${t('map.l.osm')}<span class="mono">↗</span></a>` : ''}${d.src && d.src.startsWith('https://') ? `<a class="pill2" href="${esc(d.src)}" target="_blank" rel="noopener">${t('sc.source')}<span class="mono">↗</span></a>` : ''}</div>` : ''}
    </div>
    ${photo ? `<img class="dphoto" src="${photo}" alt="${esc(d.title)}">` : ''}
    ${d.note ? `<section class="blk"><p class="note">${linkify(d.note)}</p></section>` : ''}
  </div></div>`;
};

export const pinLabel = (pin, { places, missions }) => pin.k === 'p' ? places[pin.id]?.name : pin.k === 'm' ? missions[pin.id]?.title : '';

// ---------- Scoperte di Milano (grill-me del 24/12) ----------
// Nella Mappa: accendi la posizione (resta sul telefono), poi i quartieri da completare.
// Una sezione sola (24/12): dove andare, cosa hai trovato, i quartieri da completare.
const discoveries = ({ next, found, n, geo, progress }) => {
  const got = progress.reduce((a, q) => a + q.found, 0), total = progress.reduce((a, q) => a + q.total, 0);
  if (!next && !found && !total) return '';
  return `<section class="blk msco"><div class="sech"><h3>${t('map.found')}</h3>${total ? `<span class="mono muted">${t('sc.count', { a: got, b: total })}</span>` : n ? `<span class="mono muted">${n}</span>` : ''}</div>
    ${next}${found}
    ${total ? `${geo === 'on' ? '' : `<div class="scgeo"><button class="pill2 strong" data-act="geoOn">${t('sc.geoBtn')}</button></div>`}
    <div class="scq">${progress.map(q => `<button class="scqr" data-act="mapQ" data-q="${esc(q.n)}"><span class="pc"><b>${esc(q.n)}</b><span class="mono muted">${t('sc.count', { a: q.found, b: q.total })}</span></span><span class="scbar" aria-hidden="true"><i style="width:${Math.round(100 * q.found / q.total)}%"></i></span></button>`).join('')}</div>` : ''}
  </section>`;
};

// Scheda di una scoperta da trovare: quartiere e indizio, e la prova con la foto.
export const catalogSheetHtml = (it, { near = false, busy = false } = {}) => `<div class="veil msheet-veil" data-act="shut"><div class="msheet psheet scsheet" role="dialog" aria-modal="true" aria-label="${esc(t('sc.toFind'))}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="shtop disc todo">
      <div class="row1"><span class="tag"><span class="dx todo">?</span>${t('sc.toFind')}</span><span class="mono due">${esc(it.q || '')}</span></div>
      ${near ? `<h2 class="stitle">${t('sc.here')}</h2>` : `<h2 class="stitle">${t('sc.hintTitle')}</h2>`}
      <p class="how">${esc(it.hint)}</p>
    </div>
    <section class="blk"><label class="scshot${busy ? ' busy' : ''}"><input type="file" accept="image/*" capture="environment" data-sc="${esc(it.id)}"${busy ? ' disabled' : ''}><span>${busy ? t('sc.saving') : near ? t('sc.shoot') : t('sc.foundIt')}</span></label>
    <p class="mono muted ohint">${t('sc.proof')}</p></section>
  </div></div>`;
