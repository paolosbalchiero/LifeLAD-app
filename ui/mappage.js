// Schermata Mappa: Esplora e Mezzi, a tutto schermo col foglio (docs/design.md). Solo disegno: le azioni le fa app.js.
import { personChips, pastSection } from './people.js';
import { FAMILY, PLACE_GROUPS, placeType, placeContact, placeLinks, fromHome, nearStops, stopsOf, footMin, mapsPlace } from '../core/index.js';
import { PLACE_ICONS, HOME_ICON, HERE_ICON, BIKE_ICON, pathSvg } from './placeicons.js';
import { habitIcon } from './habicons.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, HEX, tagTo } from './today.js';
import { missionRow } from './missions.js';

const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const km1 = km => km < 1 ? `${Math.round(km * 1000)} m` : `${km.toFixed(1).replace('.', lang() === 'it' ? ',' : '.')} km`;
const linkify = text => esc(text).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u.replace(/^https?:\/\//, '').slice(0, 40)}</a>`);
const hexIc = cls => `<svg viewBox="0 0 24 24" class="${cls}" aria-hidden="true"><path d="${HEX}"/></svg>`;
const FIRST_OUT = 4;

// Lo scheletro si disegna una volta sola: il canvas resta vivo tra un aggiornamento e l'altro.
export const mapSkeleton = () => `<section class="mapw" id="mapW"><canvas aria-label="${t('map.aria')}" role="img"></canvas>
    <div class="mseg" id="mapSeg"></div>
    <div class="mleg" id="mapLeg" role="group" aria-label="${t('map.legend')}"></div>
    <div class="mrt" id="mapRt"></div>
    <span class="mattr mono" id="mapAttr"></span>
    <p class="mload mono" id="mapLoad">${t('map.loading')}</p></section>
  <section class="mpsheet" id="mapSheet"><button class="mpgrab" data-act="mapSheet" aria-label="${t('map.sheet')}" aria-expanded="false"><i></i></button>
    <div class="mpin"><div id="mapPeek"></div><div class="mside" id="mapSide"></div></div></section>`;

export const mapSeg = mode => ['explore', 'transit'].map(k => `<button class="${mode === k ? 'on' : ''}" data-act="mapMode" data-k="${k}" aria-pressed="${mode === k}">${t(`map.mode.${k}`)}</button>`).join('');
// Mezzi: quali considerare. Toccandone uno restano solo quelli, ritoccandolo tornano tutti.
export const transitLegend = kind => ['all', 'M', 'T', 'B'].map(k => `<button class="${kind === k ? 'on' : ''}" data-act="mtk" data-k="${k}" aria-pressed="${kind === k}">${t(`map.tk.${k}`)}</button>`).join('');
export const mapLegend = kinds => [`<button class="mall${kinds === 'all' ? ' on' : ''}" data-act="mk" data-k="all" aria-pressed="${kinds === 'all'}">${t('map.all')}</button>`,
  ...PLACE_GROUPS.map(g => { const on = kinds !== 'all' && kinds.includes(g); return `<button class="${on ? 'on' : ''}" data-act="mk" data-k="${g}" aria-pressed="${on}" aria-label="${esc(t(`map.g.${g}`))}">${pathSvg(PLACE_ICONS[g])}</button>`; })].join('');
// Scarpa: tutte le strade, solo a piedi, solo in bici, nessuna.
const shoe = trk => `<button class="${trk === 'off' ? 'off' : trk === 'all' ? '' : 'on'}" data-act="mshoe" aria-label="${esc(t(`map.trk.${trk}`))}">${trk === 'b' ? pathSvg(BIKE_ICON) : habitIcon('h-piedi')}</button>`;
export const mapButtons = ({ mode, trk, tracks, geo }) => `${mode === 'explore' && tracks ? shoe(trk) : ''}<button class="${geo ? 'here' : ''}" data-act="mhere" aria-label="${t('map.here')}">${pathSvg(HERE_ICON)}</button><button data-act="mhome" aria-label="${t('map.home')}">${pathSvg(HOME_ICON)}</button>`;

// ---------- foglio di Esplora ----------
const discRow = (it, w) => `<button class="mfind" data-act="pin" data-k="c" data-id="${esc(it.id)}"><i></i><span class="pc"><b>${esc(it.q || t('map.discovery'))}</b><span class="muted">${esc(it.hint || '')}</span></span>${w ? `<span class="mono muted">${w.min}′</span>` : ''}</button>`;
const discCards = (done, photos) => !done.length ? '' : `<div class="mdone">
  ${done.map(d => `<button class="dcard" data-act="pin" data-k="d" data-id="${esc(d.id)}">${d.photo ? (photos[d.photo] ? `<img src="${photos[d.photo]}" alt="">` : '<span class="ph0"></span>') : `<span class="ph0 star">${glyph.star}</span>`}<span class="pc"><b>${esc(d.title || d.place)}</b><span class="mono muted">${esc(d.place || '')}</span></span></button>`).join('')}</div>`;
const findSection = ({ disc, catalog, from, photos, progress }) => {
  const list = Object.values(disc || {}), done = list.filter(d => !d.todo).sort((a, b) => (b.t || 0) - (a.t || 0));
  const got = progress.reduce((a, q) => a + q.found, 0), total = progress.reduce((a, q) => a + q.total, 0);
  const near = catalog.filter(it => !disc?.[`c-${it.id}`] && it.lat != null).map(it => ({ it, w: fromHome(from, it) })).sort((a, b) => (a.w?.km ?? 9e9) - (b.w?.km ?? 9e9)).slice(0, 3);
  const todo = list.filter(d => d.todo);
  if (!near.length && !todo.length && !done.length) return '';
  return `<section class="blk msco"><div class="sech"><h3>${t('map.found')}</h3><span class="mono muted">${total ? `${got}/${total}` : done.length || ''}</span></div>
    ${near.map(o => discRow(o.it, o.w)).join('')}
    ${todo.map(d => { const w = fromHome(from, d); return `<button class="mfind" data-act="pin" data-k="d" data-id="${esc(d.id)}"><i></i><span class="pc"><b>${esc(d.title)}</b><span class="mono muted">${esc(d.place || '')}</span></span>${w ? `<span class="mono muted">${w.min}′</span>` : ''}</button>`; }).join('')}
    ${discCards(done, photos)}
    ${progress.length ? `<div class="scq">${progress.map(q => `<button class="scqr" data-act="mapQ" data-q="${esc(q.n)}"><span class="pc"><b>${esc(q.n)}</b><span class="mono muted">${q.found}/${q.total}</span></span><span class="scbar" aria-hidden="true"><i style="width:${Math.round(100 * q.found / q.total)}%"></i></span></button>`).join('')}</div>` : ''}</section>`;
};
const quarterSection = (ex, qi) => {
  if (!ex) return '';
  const q = ex.unexplored[qi % Math.max(1, ex.unexplored.length)];
  return `<section class="blk"><div class="sech" data-act="det" data-k="quarters" role="button" tabindex="0"><h3>${t('map.quartersT')}</h3><span class="mono muted">${ex.touched.size}/${ex.total}</span></div>
    <button class="qbar" data-act="det" data-k="quarters" aria-label="${t('map.quartersT')} ${ex.touched.size}/${ex.total}"><i style="width:${(100 * ex.touched.size / Math.max(1, ex.total)).toFixed(1)}%"></i></button>
    ${q ? `<div class="drow"><button class="dmain" data-act="mapQ" data-q="${esc(q.n)}"><span class="dx">${hexIc('qhx')}</span><span class="pc"><b>${esc(q.n)}</b><span class="mono muted">${km1(q.km)} · ${q.min}′</span></span></button>${ex.unexplored.length > 1 ? `<button class="pill2" data-act="mapQnext">${t('map.another')}</button>` : ''}</div>` : ''}</section>`;
};
export const exploreSheet = ({ out, ctx, outAll, ex, qi, ...rest }) => {
  const head = `<div class="sech mphead"><h3>${t('map.outside')}</h3><span class="mono muted">${out.length}</span></div>`;
  const more = out.slice(1, outAll ? out.length : FIRST_OUT);
  const quarters = quarterSection(ex, qi);
  // Niente da fare fuori: davanti restano i quartieri.
  return {
    peek: out.length ? head + missionRow(ctx.missions[out[0]], ctx) : quarters,
    side: `${more.length ? `<section class="blk mout">${more.map(id => missionRow(ctx.missions[id], ctx)).join('')}
      ${!outAll && out.length > FIRST_OUT ? `<button class="more" data-act="moreOut">${t('map.allN', { n: out.length })}</button>` : ''}</section>` : ''}
      ${findSection(rest)}${out.length ? quarters : ''}`
  };
};

// ---------- foglio di Mezzi ----------
const lineCls = l => (l.k === 'M' ? ` m${l.num}` : l.k === 'B' ? ' bus' : '');
const lineChip = (l, on = false) => `<button class="mln${lineCls(l)}${on ? ' on' : ''}" data-act="mline" data-i="${l.i}" aria-pressed="${on}" aria-label="${esc(`${l.id} ${l.name}`)}">${esc(l.id)}</button>`;
const chipsOf = (tr, s, on) => `<span class="mlns">${s.lines.map(i => lineChip(tr.lines[i], i === on)).join('')}</span>`;
const stopRow = (tr, s, min) => `<div class="mstop"><button data-act="mstop" data-i="${s.i}"><b>${esc(s.n)}</b><span class="mono muted">${[s.x, min ? `${min}′` : ''].filter(Boolean).map(esc).join(' · ')}</span></button>${chipsOf(tr, s)}</div>`;
const shutBtn = () => `<button class="iconbtn" data-act="mnone" aria-label="${t('close')}">${glyph.close}</button>`;
// `on`: gli stessi mezzi, ma solo quelli scelti (metro, tram): valgono per le fermate vicine e l'elenco delle linee.
export const transitSheet = ({ tr, on = tr, from, stop, line }) => {
  if (!tr) return { peek: '', side: '' };
  const near = nearStops(on, from, 7), all = [['M', 'T'], ['B']].map(ks => on.lines.filter(l => ks.includes(l.k) && l.paths.length)).filter(ls => ls.length).map(ls => `<section class="blk"><div class="mlns wrap">${ls.map(l => lineChip(l, l.i === line)).join('')}</div></section>`).join('');
  if (stop) {
    const u = mapsPlace({ lat: stop.at.lat.toFixed(5), lon: stop.at.lon.toFixed(5) }, stop.n);
    return {
      peek: `<div class="mthead"><span class="pc"><b class="mbig">${esc(stop.n)}</b><span class="mono muted">${[stop.x, t('map.onFoot', { m: footMin(Math.hypot(stop.p[0] - from[0], stop.p[1] - from[1])) })].filter(Boolean).map(esc).join(' · ')}</span></span>${shutBtn()}</div>
        <div class="mtrow">${chipsOf(tr, stop)}<a class="pill2 strong" href="${esc(u)}" target="_blank" rel="noopener">${t('map.maps')} ↗</a></div>`,
      side: `<section class="blk">${near.filter(o => o.s.i !== stop.i).map(o => stopRow(tr, o.s, o.min)).join('')}</section>`
    };
  }
  if (line != null) {
    const l = tr.lines[line], list = stopsOf(tr, line);
    return {
      peek: `<div class="mthead"><span class="mln big${l.k === 'M' ? lineCls(l) : ' on'}">${esc(l.id)}</span><span class="pc"><b class="mbig s">${esc(l.name)}</b><span class="mono muted">${t('map.stopsN', { n: list.length })}</span></span>${shutBtn()}</div>`,
      side: `<section class="blk">${list.map(s => stopRow(tr, { ...s, lines: s.lines.filter(i => i !== line) })).join('')}</section>`
    };
  }
  const [first, ...others] = near;
  return { peek: first ? stopRow(tr, first.s, first.min) : '', side: `<section class="blk">${others.map(o => stopRow(tr, o.s, o.min)).join('')}</section>${all}` };
};

// Scheda di un posto: quanto è lontano a piedi, come arrivarci, orari, cosa prendo, con chi, missioni, indicazioni.
export const placeSheetHtml = ({ p, home, missionIds, missions, ctx, all, story = null }) => {
  const c = placeContact(p);
  const ty = placeType(p);
  const w = fromHome(home, p);
  const ppl = String(p.people || '').split(/,|\s+e\s+|\//).map(x => x.trim()).filter(Boolean);
  const links = placeLinks(p);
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
    ${story ? pastSection(story.past, missions, t('p.doneHere')) : ''}
  </div></div>`;
};

// Scheda di una Scoperta: foto, nota, dove, quanto è lontana.
export const discSheetHtml = ({ d, home, photo }) => {
  const w = fromHome(home, d);
  const when = d.t ? new Date(d.t).toLocaleDateString(loc(), { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Rome' }) : '';
  const maps = d.lat ? mapsPlace(d, d.title) : '';
  return `<div class="veil msheet-veil" data-act="shut"><div class="msheet psheet" role="dialog" aria-modal="true" aria-label="${esc(d.title)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="shtop disc${d.todo ? ' todo' : ''}">
      <div class="row1"><span class="tag"><span class="dx${d.todo ? ' todo' : ''}">${d.todo ? '?' : glyph.star}</span>${d.todo ? t('map.todo') : t('map.discovery')}</span><span class="mono due">${esc(when)}</span></div>
      <h2 class="stitle">${esc(d.title)}</h2>
      ${d.place ? `<span class="mono">${esc(d.place)}${d.approx ? ` · ${t('map.approx')}` : ''}</span>` : ''}
      ${w ? `<div class="pway"><b>${t('map.onFoot', { m: w.min })}</b><span class="mono">${t('map.fromHome', { k: km1(w.km) })}</span></div>` : ''}
      ${maps || d.src ? `<div class="plinks">${maps ? `<a class="pill2" href="${esc(maps)}" target="_blank" rel="noopener">${t('map.l.maps')}<span class="mono">↗</span></a>` : ''}${d.src && d.src.startsWith('https://') ? `<a class="pill2" href="${esc(d.src)}" target="_blank" rel="noopener">${t('sc.source')}<span class="mono">↗</span></a>` : ''}</div>` : ''}
    </div>
    ${photo ? `<img class="dphoto" src="${photo}" alt="${esc(d.title)}">` : ''}
    ${d.note ? `<section class="blk"><p class="note">${linkify(d.note)}</p></section>` : ''}
  </div></div>`;
};

export const pinLabel = (pin, { places, missions }) => pin.k === 'p' ? places[pin.id]?.name : pin.k === 'm' ? missions[pin.id]?.title : '';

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
