// I dettagli che si aprono da Tu, dalle tessere e dalla Mappa: trofeo, streak, notti, quartieri
// (grill-me con Pol del 24/12/2026, docs/design.md "Dettagli"). Solo disegno; i calcoli stanno in core/details.js e core/health.js.
import { FAMILY, entryContact, hmToMin, combRows } from '../core/index.js';
import { t, lang } from './i18n.js';
import { glyph } from './draw.js';
import { esc, HEX } from './today.js';
import { moodFaces } from './trend.js';

const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const date = (d, o) => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { timeZone: 'UTC', ...o }).replace(/\./g, '');
const wdn = d => `${date(d, { weekday: 'short' }).slice(0, 3)} ${Number(d.slice(8))}`;
const num = n => String(Math.round(n * 10) / 10).replace('.', lang() === 'it' ? ',' : '.');
const hx = (txt = '') => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/>${txt === '' ? '' : `<text x="12" y="15.2" text-anchor="middle">${txt}</text>`}</svg>`;

const shell = (kind, title, right, body) => `<div class="veil msheet-veil det-veil" data-act="detShut"><div class="msheet det det-${kind}" role="dialog" aria-modal="true" aria-label="${esc(title)}" data-act="noop">
  <div class="dgrab"><span class="grab" aria-hidden="true"></span></div>
  <div class="dettop"><h2>${esc(title)}</h2><span class="dnum mono">${right}</span><button class="x" data-act="detShut" aria-label="${t('close')}">${glyph.close}</button></div>${body}</div></div>`;
const of = (a, b) => `<b>${a}</b>/${b}`;
const two = list => `<div class="dtwo">${list.filter(Boolean).map(([v, l]) => `<div><b>${v}</b><span class="mono">${l}</span></div>`).join('')}</div>`;

// ---------- trofeo ----------
export const trophySheet = (v, enter) => {
  let i = 0;
  const cell = () => {
    const k = i++, f = v.fills[k], on = k < v.n;
    const act = f?.id ? `data-act="open" data-id="${esc(f.id)}"` : f?.day ? `data-act="detDay" data-day="${f.day}"` : !on && v.next ? `data-act="open" data-id="${esc(v.next)}"` : '';
    const cls = on ? 'on' : v.record && k < v.record ? 'rec' : '';
    return `<button class="dhc ${cls}" ${act || 'tabindex="-1" aria-hidden="true"'} style="--i:${k}"${act ? ` aria-label="${k + 1}"` : ''}>${hx()}</button>`;
  };
  const rows = combRows(v.of);
  const left = v.of - v.n;
  return shell('tro', v.title, v.of > 1 ? of(v.n, v.of) : '', `<div class="comb${v.of === 1 ? ' one' : ''}${enter ? ' fill' : ''}" style="--w:${Math.max(...rows)}">${rows.map(n => `<div>${Array.from({ length: n }, cell).join('')}</div>`).join('')}</div>
    ${v.done ? two([[v.day ? date(v.day, { day: 'numeric', month: 'long' }) : glyph.check, t('dt.won')]]) : v.of > 1 ? two([v.record ? [v.record, t('dt.record')] : null, [left, t('dt.left')]]) : ''}`);
};

// ---------- streak ----------
export const streakSheet = ({ month, current, best, sel, detail, missions }, slide = 0) => {
  const label = date(`${month.ym}-15`, { month: 'long', ...(month.ym.slice(0, 4) === (sel || month.ym).slice(0, 4) ? {} : { year: 'numeric' }) });
  const wk = Array.from({ length: 7 }, (_, i) => date(`2026-01-${String(5 + i).padStart(2, '0')}`, { weekday: 'narrow' }).toLowerCase());
  const day = detail && `<div class="dday2"><div class="ddh"><b>${wdn(detail.day)}</b><span class="mono">+${detail.xp} XP</span></div>${detail.list.map(e => {
    const c = entryContact(e.contact), m = missions[e.missionId];
    return `<button class="der fam-${FAMILY[c] || 'making'}" ${m ? `data-act="open" data-id="${esc(m.id)}"` : `data-act="entryEdit" data-day="${detail.day}" data-e="${esc(e.id)}"`}><i></i><span>${esc(m?.title || e.label || '')}</span><b class="mono">+${e.xp || 0}</b></button>`;
  }).join('')}</div>`;
  return shell('str', 'Streak', `<b>${current}</b>`, `<div class="dmon"><button data-act="detMonth" data-d="-1"${month.prev ? '' : ' disabled'} aria-label="${t('dt.prev')}">${glyph.back}</button><b>${esc(label)}</b><button class="nx" data-act="detMonth" data-d="1"${month.next ? '' : ' disabled'} aria-label="${t('dt.next')}">${glyph.back}</button></div>
    <div class="dcal${slide ? ` sl${slide > 0 ? 'r' : 'l'}` : ''}" id="detCal">${wk.map(w => `<i class="mono">${w}</i>`).join('')}${'<span></span>'.repeat(month.pad)}${month.cells.map(c => `<button class="dc lv${c.lv}${c.lk ? ' dlk' : ''}${c.rk ? ' drk' : ''}${c.future ? ' fu' : ''}${c.day === sel ? ' cur' : ''}" ${c.future ? 'disabled' : `data-act="detDay" data-day="${c.day}"`} aria-label="${esc(date(c.day, { day: 'numeric', month: 'long' }))}">${hx(Number(c.day.slice(8)))}</button>`).join('')}</div>
    ${day || two([[best, t('dt.best')], [month.cells.filter(c => c.on).length, t('dt.active')]])}`);
};

// ---------- notti ----------
// La barra va dalle 21 alle 16 del giorno dopo.
export const NIGHT_FROM = 21 * 60, NIGHT_TO = 40 * 60;
const nAbs = hm => { const m = hmToMin(hm); return m < 18 * 60 ? m + 1440 : m; };
export const nightPos = hm => Math.max(0, Math.min(100, 100 * (nAbs(hm) - NIGHT_FROM) / (NIGHT_TO - NIGHT_FROM)));
const bar = x => x.bed && x.wake ? `<u class="${x.late ? 'dlate' : ''}" style="left:${nightPos(x.bed)}%;width:${Math.max(1, nightPos(x.wake) - nightPos(x.bed))}%"></u>` : '';
const goalLine = x => x.goal != null ? `<s style="left:${nightPos(`${Math.floor(x.goal / 60)}:${String(x.goal % 60).padStart(2, '0')}`)}%"></s>` : '';
export const watchPick = (day, w, mine) => `<div class="dask"><button data-act="nightWho" data-who="watch" data-day="${day}"><b>Watch</b><span class="mono">${w.bed} → ${w.wake}</span></button><button data-act="nightWho" data-who="me" data-day="${day}"><b>${t('dt.mine')}</b><span class="mono">${mine.bed && mine.wake ? `${mine.bed} → ${mine.wake}` : mine.sleepH != null ? `${num(mine.sleepH)} h` : '—'}</span></button></div>`;
export const energyHex = (day, energy) => `<div class="dhx5" role="group" aria-label="${t('me.energy')}">${[1, 2, 3, 4, 5].map(n => `<button class="${energy != null && n <= energy ? 'on' : ''}" data-act="nightE" data-day="${day}" data-e="${n}" aria-label="${t('me.energy')} ${n}">${hx(n)}</button>`).join('')}</div>`;
export const nightsSheet = (rows, open) => shell('nig', t('dt.nights'), '', `<div class="dnights">${rows.map(x => {
  if (x.day !== open) return `<button class="dnr" data-act="detNight" data-day="${x.day}"><span class="mono">${wdn(x.day)}</span><span class="dtr">${bar(x)}${goalLine(x)}</span><b>${x.watch ? '?' : x.sleepH != null ? num(x.sleepH) : '+'}</b><span class="den" aria-hidden="true">${[1, 2, 3, 4, 5].map(n => `<i class="${x.energy != null && n <= x.energy ? 'on' : ''}"></i>`).join('')}</span></button>`;
  const e = x.bed && x.wake ? x : { ...x, bed: '01:00', wake: '09:00', ghost: true };
  return `<div class="dop${e.ghost ? ' ghost' : ''}" data-day="${x.day}"><div class="dopt"><span class="mono">${wdn(x.day)}</span><b id="ntH">${x.sleepH != null ? `${num(x.sleepH)} h` : '—'}</b></div>
    ${x.watch ? watchPick(x.day, x.watch, x) : `<div class="dopl mono"><span id="ntBed" style="left:${nightPos(e.bed)}%">${e.bed}</span><span id="ntWake" style="left:${nightPos(e.wake)}%">${e.wake}</span></div>
    <div class="dtr big" id="ntBar" data-nodrag data-bed="${e.bed}" data-wake="${e.wake}">${bar(e)}${goalLine(x)}<em data-k="bed" style="left:${nightPos(e.bed)}%"></em><em data-k="wake" style="left:${nightPos(e.wake)}%"></em></div>`}
    ${energyHex(x.day, x.energy)}${moodFaces(x.day, x.mood)}</div>`;
}).join('')}</div>`);

// ---------- quartieri ----------
const km1 = n => `${num(n)} km`;
export const quarterName = n => n.toLowerCase().replace(/(^|[\s\-'.(])\p{L}/gu, c => c.toUpperCase());
const pathOf = q => q.rings.map(r => { let s = ''; for (let i = 0; i < r.length; i += 2) s += `${i ? 'L' : 'M'}${r[i].toFixed(2)} ${r[i + 1].toFixed(2)}`; return `${s}Z`; }).join('');
let shapes = null;
const shapesOf = quarters => {
  if (shapes?.src !== quarters) {
    const b = quarters.reduce((a, q) => [Math.min(a[0], q.b[0]), Math.min(a[1], q.b[1]), Math.max(a[2], q.b[2]), Math.max(a[3], q.b[3])], [1e9, 1e9, -1e9, -1e9]);
    shapes = { src: quarters, box: `${b[0]} ${b[1]} ${b[2] - b[0]} ${b[3] - b[1]}`, d: Object.fromEntries(quarters.map(q => [q.n, pathOf(q)])) };
  }
  return shapes;
};
export const quartersSheet = ({ ex, quarters, sel, picked, fresh = null }) => {
  if (!ex || !quarters) return shell('qua', t('dt.quarters'), '', `<div class="dload mono">${t('map.loading')}</div>`);
  const sh = shapesOf(quarters), near = ex.unexplored.slice(0, 4), nearSet = new Set(near.map(q => q.n));
  const cur = sel || near[0]?.n || null, max = Math.max(1, ...Object.values(ex.visits));
  const rank = q => (q.n === cur ? 2 : nearSet.has(q.n) ? 1 : 0);
  const map = [...quarters].sort((a, b) => rank(a) - rank(b)).map(q => {
    const n = ex.visits[q.n] || 0;
    return `<path d="${sh.d[q.n]}" data-act="detQ" data-q="${esc(q.n)}" class="${n ? 'on' : nearSet.has(q.n) ? 'near' : ''}${q.n === cur ? ' cur' : ''}${q.n === fresh ? ' fresh' : ''}"${n ? ` style="--v:${(0.35 + 0.65 * Math.sqrt(n / max)).toFixed(2)}"` : ''}/>`;
  }).join('');
  const un = ex.unexplored.find(q => q.n === cur), n = ex.visits[cur] || 0;
  return shell('qua', t('dt.quarters'), of(ex.touched.size, ex.total), `<svg class="dmap" viewBox="${sh.box}" role="img" aria-label="${t('dt.quarters')}">${map}</svg>
    ${cur ? `<div class="dqs"><span><b>${esc(quarterName(cur))}</b><span class="mono">${un ? `${km1(un.km)} · ${un.min} min` : t(n === 1 ? 'dt.dayOne' : 'dt.days', { n })}</span></span>${un ? `<button class="dgo${picked ? ' on' : ''}" data-act="quarterGo" data-q="${esc(cur)}" aria-pressed="${!!picked}">${picked ? glyph.check : hx()}${t('dt.toToday')}</button>` : ''}</div>` : ''}
    <div class="dql">${near.filter(q => q.n !== cur).slice(0, 3).map(q => `<button data-act="detQ" data-q="${esc(q.n)}">${hx()}<b>${esc(quarterName(q.n))}</b><span class="mono">${km1(q.km)}</span></button>`).join('')}</div>`);
};
