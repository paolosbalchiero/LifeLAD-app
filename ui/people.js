// Persone (review con Pol del 24/12/2026): scheda della persona, nomi toccabili, elenco in Missioni, cerchia nel Personaggio.
import { FAMILY, hive, shortName, missionContact } from '../core/index.js';
import { t, lang } from './i18n.js';
import { icon, glyph } from './draw.js';
import { esc, dm, tagTo, HEX } from './today.js';
import { missionRow } from './missions.js';

const hex = name => `<span class="phex" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${HEX}"/></svg><b>${esc(shortName(name).charAt(0).toUpperCase())}</b></span>`;

// Alveare dei legami: esagoni toccabili, il gruppo scritto una volta sola accanto ai suoi.
const W = 68, R = 34, RH = 59;
const hexAt = (x, y, r = R) => 'M' + Array.from({ length: 6 }, (_, k) => { const a = Math.PI / 180 * (60 * k - 90); return `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`; }).join('L') + 'Z';
const hiveHtml = c => {
  const cells = hive(c.links), xs = cells.map(k => k.x), rows = cells.map(k => k.row);
  const at = k => ({ x: k.x * W, y: k.row * RH });
  const nodes = cells.map(k => {
    const { x, y } = at(k), full = k.me ? c.name : k.name, raw = shortName(full), n = raw.length > 10 ? raw.slice(0, 9) + '…' : raw;
    const body = `<path d="${hexAt(x, y)}"/><text x="${x}" y="${y + (k.group === 'other' ? 1 : 4.5)}"${n.length > 8 ? ' class="hvs"' : ''}>${esc(n)}</text>${k.group === 'other' ? `<text class="hvh" x="${x}" y="${y + 14}">${esc(k.how.length > 11 ? k.how.slice(0, 10) + '…' : k.how)}</text>` : ''}`;
    return k.me ? `<g class="hvme">${body}</g>` : `<g class="hvn hv-${k.group}" data-act="person" data-k="${esc(k.key)}" role="button" tabindex="0" aria-label="${esc(`${full}, ${k.how}`)}">${body}</g>`;
  }).join('');
  // Scritte dei gruppi: fuori dagli esagoni, dalla parte libera.
  const of = g => cells.filter(k => k.group === g), has = g => of(g).length > 0;
  const labels = ['parent', 'child', 'sibling', 'partner'].filter(has).map(g => {
    const list = of(g), text = list.length === 1 ? list[0].how : t(`p.hv.${g}`);
    const side = g === 'sibling' || g === 'partner', crowdUp = side && has('parent') && list.length === 1, down = g === 'child' || (crowdUp && !has('child'));
    if (crowdUp && !down) { const { x, y } = at(list[0]), s = g === 'sibling' ? -1 : 1; return { x: x + s * (R + 4), y: y + 4, text, a: s < 0 ? 'end' : 'start' }; }
    const row = (down ? Math.max : Math.min)(...list.map(k => k.row)), edge = list.filter(k => k.row === row);
    return { x: edge.reduce((a, k) => a + k.x, 0) / edge.length * W, y: row * RH + (down ? R + 19 : -R - 11), text, a: 'middle' };
  });
  const lx = labels.flatMap(l => { const w = l.text.length * 7; return l.a === 'middle' ? [l.x - w / 2, l.x + w / 2] : l.a === 'end' ? [l.x - w] : [l.x + w]; });
  const x0 = Math.min(Math.min(...xs) * W - R, ...lx) - 2, x1 = Math.max(Math.max(...xs) * W + R, ...lx) + 2;
  const y0 = Math.min(Math.min(...rows) * RH - R - 4, ...labels.map(l => l.y - 12)), y1 = Math.max(Math.max(...rows) * RH + R + 4, ...labels.map(l => l.y + 5));
  return `<section class="blk pbox"><div class="sech"><h3>${t('p.links')}</h3></div><div class="hive"><svg viewBox="${x0.toFixed(0)} ${y0.toFixed(0)} ${(x1 - x0).toFixed(0)} ${(y1 - y0).toFixed(0)}" style="width:${(x1 - x0).toFixed(0)}px">${nodes}${labels.map(l => `<text class="hvl" x="${l.x.toFixed(0)}" y="${l.y.toFixed(0)}" style="text-anchor:${l.a}">${esc(l.text)}</text>`).join('')}</svg></div></section>`;
};

// Un nome che si tocca: apre la scheda (data-p = il nome come compare, l'app lo risolve con gli alias).
export const personChip = name => `<button class="chip pchip" data-act="person" data-p="${esc(name)}">${icon('persone', 'ic s13')}${esc(name)}</button>`;
export const personChips = names => names.map(personChip).join('');

const NEAR = { 1: 'p.close1', 2: 'p.close2', 3: 'p.close3' };

// Lo storico, in fondo alla scheda: un mese alla volta, dalla più recente. Lo stesso per persone e posti.
const monthName = ym => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', { month: 'long', timeZone: 'UTC', ...(ym.slice(0, 4) === String(new Date().getFullYear()) ? {} : { year: 'numeric' }) });
export const pastSection = (past, missions, title) => {
  if (!past.length) return '';
  const months = [...new Set(past.map(p => p.day.slice(0, 7)))];
  return `<section class="blk pasts"><div class="sech"><h3>${title}</h3><span class="mono muted">${past.length}</span></div>${months.map(ym => `<h4 class="mono muted">${esc(monthName(ym))}</h4>
    ${past.filter(p => p.day.startsWith(ym)).map(p => { const m = missions[p.id]; return `<div class="lnrow pastrow fam-${FAMILY[missionContact(m)]}" data-act="open" data-id="${esc(p.id)}"><span class="mono lnt">${Number(p.day.slice(8))}</span><span class="lnbar"></span><span class="lnc"><b>${esc(m.title)}</b></span></div>`; }).join('')}`).join('')}</section>`;
};

// Le aree si mostrano solo se dicono qualcosa in più di "Persone".
const tellsAreas = c => c.areas.some(a => a !== 'persone');
export const personSheetHtml = ({ c, missions, ctx, all }) => {
  const evRow = id => { const m = missions[id]; return `<div class="lnrow" data-act="open" data-id="${esc(id)}"><span class="mono lnt">${dm(m.when)} ${m.when.slice(11, 16)}</span><span class="lnbar"></span><span class="lnc"><b>${esc(m.title)}</b></span></div>`; };
  return `<div class="veil msheet-veil" data-act="shut"><div class="msheet psheet person" role="dialog" aria-modal="true" aria-label="${esc(c.name)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="shut" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="shtop fam-persone">
      <div class="row1"><span class="tag">${icon(c.kind === 'org' ? 'lavoro' : 'persone', 'ic')}<span>${t(c.kind === 'org' ? 'p.org' : 'p.person')}</span></span><span class="mono due">${c.closeness ? t(NEAR[c.closeness]) : ''}</span></div>
      <div class="phead2">${hex(c.name)}<h2 class="stitle">${esc(c.name)}</h2></div>
      ${c.fullName && c.fullName !== c.name ? `<span class="mono">${esc(c.fullName)}</span>` : ''}
      ${c.role ? `<p class="how">${esc(c.role)}</p>` : `<p class="how muted">${t('p.toFill')}</p>`}
    </div>
    ${c.links.length ? hiveHtml(c) : ''}
    ${c.events.length ? `<section class="blk"><div class="sech"><h3>${t('p.next')}</h3></div>${c.events.slice(0, 3).map(evRow).join('')}</section>` : ''}
    ${c.open.length ? `<section class="blk"><div class="sech"><h3>${t('p.openWith', { v: c.name })}</h3><span class="mono muted">${c.open.length}</span></div>
      ${c.open.slice(0, all ? c.open.length : 4).map(id => missionRow(missions[id], ctx)).join('')}
      ${!all && c.open.length > 4 ? `<button class="more" data-act="morePerson">${t('map.allN', { n: c.open.length })}</button>` : ''}</section>` : ''}
    ${c.stories.length || tellsAreas(c) ? `<section class="blk"><dl class="kv">
      ${c.stories.length ? `<dt class="mono">${t('p.stories')}</dt><dd>${c.stories.map(s => `<button class="chip pchip" data-act="storyName" data-s="${esc(s)}">${esc(s)}</button>`).join('')}</dd>` : ''}
      ${tellsAreas(c) ? `<dt class="mono">${t('p.areas')}</dt><dd>${c.areas.map(a => `<span class="chip fam-${FAMILY[a]} achip">${tagTo(a)}</span>`).join('')}</dd>` : ''}
    </dl></section>` : ''}
    ${c.often.length ? `<section class="blk pbox"><div class="sech"><h3>${t('p.often')}</h3></div><div class="ptiles">${c.often.map(o => `<button class="ptile poft" data-act="person" data-k="${esc(o.key)}">${hex(o.name)}<span class="ptn">${esc(o.name)}</span><span class="mono">${t('p.daysN', { n: o.n })}</span></button>`).join('')}</div></section>` : ''}
    ${c.places.length ? `<section class="blk"><div class="sech"><h3>${t('p.places')}</h3></div><div class="ptiles">${c.places.map(pl => `<button class="ptile plc" data-act="placeCard" data-id="${esc(pl.id)}"><span class="phex" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="${HEX}"/></svg>${icon('casa', 'ic s13')}</span><span class="ptn">${esc(pl.name)}</span></button>`).join('')}</div></section>` : ''}
    ${c.notes ? `<section class="blk"><p class="note">${esc(c.notes)}</p></section>` : ''}
    ${pastSection(c.past, missions, t('p.past'))}
  </div></div>`;
};

// La precisazione tra parentesi ("Nome (fratello di…)") va nella seconda riga, così non si taglia il nome.
const tile = p => {
  const [, name, extra] = /^(.*?)\s*(?:\((.*)\))?$/.exec(p.name);
  return `<button class="ptile${p.card ? '' : ' auto'}" data-act="person" data-k="${esc(p.key)}" aria-label="${esc(p.name)}">${hex(p.name)}<span class="ptn">${esc(name)}</span>${p.open ? `<span class="mono">${p.open === 1 ? t('p.openOne') : t('openN', { n: p.open })}</span>` : `<span class="mono muted ptx">${extra ? esc(extra) : '—'}</span>`}</button>`;
};

// In Missioni, sotto storyline e contatti: quattro caselle che si aprono, una alla volta; sotto, chi non ha ancora una scheda.
const GROUP_LOOK = { famiglia: ['casa', 'persone'], amici: ['persone', 'persone'], musica: ['studio', 'musica'], lavoro: ['lavoro', 'doveri'] };
export const peopleSection = (groups, list, { open = null, allOpen = false } = {}) => {
  const auto = list.filter(p => !p.card && p.open), ix = groups.findIndex(g => g.id === open), g = groups[ix];
  const box = x => {
    const [ic, fam] = GROUP_LOOK[x.id], who = x.rows.flat();
    return `<button class="pgr fam-${fam}" data-act="pplGroup" data-k="${x.id}" aria-expanded="${x.id === open}"><span class="pgt">${icon(ic, 'ic')}<b>${t(`p.gr.${x.id}`)}</b><span class="mono">${x.n}</span></span><span class="pgi" aria-hidden="true">${who.slice(0, 5).map(p => `<i><svg viewBox="0 0 24 24"><path d="${HEX}"/></svg><b>${esc(shortName(p.name).charAt(0).toUpperCase())}</b></i>`).join('')}</span></button>`;
  };
  const panel = g ? `<div class="pgp fam-${GROUP_LOOK[g.id][1]}">${g.rows.map(r => `<div class="ptiles">${r.map(tile).join('')}</div>`).join('')}</div>` : '';
  // Il pannello si apre subito sotto la riga della casella toccata.
  const cut = g ? ix - ix % 2 + 2 : groups.length;
  return `<section class="blk ppl"><div class="sech"><h3>${t('p.people')}</h3><span class="mono muted">${groups.reduce((a, x) => a + x.n, 0)}</span></div>
    <div class="pgrs">${groups.slice(0, cut).map(box).join('')}</div>${panel}${cut < groups.length ? `<div class="pgrs">${groups.slice(cut).map(box).join('')}</div>` : ''}
    ${auto.length ? `<div class="sech sub"><h3>${t('p.others')}</h3><span class="mono muted">${auto.length}</span></div><div class="ptiles">${(allOpen ? auto : auto.slice(0, 6)).map(tile).join('')}</div>${!allOpen && auto.length > 6 ? `<button class="more" data-act="morePeople">${t('moreN', { n: auto.length - 6 })}</button>` : ''}` : ''}
  </section>`;
};

// Nella pagina del contatto Persone: la cerchia stretta; tutti gli altri stanno nei gruppi di Missioni.
export const circleSection = list => {
  const near = list.filter(p => p.card && p.closeness === 1);
  return near.length ? `<section class="blk ppl"><div class="sech"><h3>${t('p.circle')}</h3><span class="mono muted">${near.length}</span></div><div class="ptiles">${near.map(tile).join('')}</div></section>` : '';
};
