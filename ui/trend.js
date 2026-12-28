// Andamento nel Personaggio: il sonno sull'orologio e tre tessere (tavola docs/tavole/personaggio.png). Toccandone una
// si apre la sua scheda a tutto schermo, del suo colore, con grafico e storico (Pol, 25/12). Solo disegno.
import { hmToMin, MEASURES, YEAR_WEEKS, workoutCounts } from '../core/index.js';
import { t, lang } from './i18n.js';
import { HEX } from './today.js';
import { glyph, lad } from './draw.js';

const CHEV = `<span class="trgo">${glyph.chev}</span>`;

const FAM = { sleep: 'making', energy: 'musica', train: 'cura', body: 'doveri' };
const DRAW = {
  sleep: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.500Z"/>',
  energy: '<path d="M13.5 2 5 13.500h5.500L9.5 22 19 10h-6Z"/>',
  train: '<path d="M2 9.500h2V7h3.500v10H4v-2.500H2ZM22 9.500h-2V7h-3.500v10H20v-2.500h2ZM8.5 10.700h7v2.600h-7Z"/>',
  body: '<path d="M8 2.500c2.2 0 3.4 2 3.4 4.6 0 2-.8 3.2-.8 5H5.700c0-1.8-1-3-1-5 0-2.6 1.1-4.6 3.3-4.600ZM5.8 13.600h4.700c0 1.8-.8 3-2.3 3s-2.4-1.2-2.4-3ZM16 6.500c2.2 0 3.3 2 3.3 4.6 0 2-1 3.2-1 5h-4.900c0-1.8-.8-3-.8-5 0-2.6 1.2-4.6 3.4-4.600ZM13.5 17.600h4.700c0 1.8-.9 3-2.4 3s-2.3-1.2-2.3-3Z"/>'
};
export const bodyIcon = k => `<svg class="gl" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${DRAW[k]}</svg>`;
const comma = s => lang() === 'it' ? s.replace('.', ',') : s;
export const one = n => comma(String(Math.round(n * 10) / 10));
export const kilo = n => n >= 1000 ? `${comma((n / 1000).toFixed(1))}k` : String(Math.round(n));
const loc = () => (lang() === 'it' ? 'it-IT' : 'en-GB');
const long = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { day: 'numeric', month: 'long', timeZone: 'UTC' });
const mon = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { month: 'short', timeZone: 'UTC' }).replace('.', '');
const isMon = d => new Date(`${d}T12:00:00Z`).getUTCDay() === 1;
const hexes = (n, of) => Array.from({ length: Math.max(n, of) }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? '' : 'em'}" aria-hidden="true"><path d="${HEX}"/></svg>`).join('');

const W = 326, H = 142, BASE = 120;
const svg = body => `<svg class="trch" viewBox="0 0 ${W} ${H}">${body}</svg>`;
const rect = (x, y, w, h, cls = '') => `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="${Math.min(3.5, w / 2).toFixed(1)}"${cls ? ` class="${cls}"` : ''}/>`;
const hit = (x, w, day, label) => `<rect class="hit${day === picked ? ' on' : ''}" x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${H}" data-act="trDay" data-day="${day}" role="button" aria-label="${label}"/>`;
let picked = null; // il giorno (o la settimana) toccato nel grafico
const val = { sleep: r => r.sleepH, energy: r => r.energy, body: r => r.steps };
const TOP = { sleep: 12, energy: 5, body: 0 };
const topOf = (k, list) => Math.max(TOP[k], ...list.map(v => v || 0), 1);

// La notte sull'orologio, dalle 22 alle 16: la barra va da quando ti addormenti a quando ti svegli.
const FROM = 22 * 60, LONG = 18 * 60, NB = 118;
const clockY = m => Math.min(NB, (((m - FROM) % 1440 + 1440) % 1440) / LONG * NB);
const nights = (rows, tap = true) => {
  const w = (W - 22) / rows.length;
  const grid = [0, 4, 8, 12, 16].map(h => `<line x1="0" x2="${W - 20}" y1="${clockY(h * 60).toFixed(1)}" y2="${clockY(h * 60).toFixed(1)}"/><text x="${W}" y="${(clockY(h * 60) + 3.5).toFixed(1)}" text-anchor="end">${h}</text>`).join('');
  const bars = rows.map((r, i) => {
    const wake = hmToMin(r.wake), bed = hmToMin(r.bed) ?? (wake != null && r.sleepH ? wake - r.sleepH * 60 : null);
    // Solo le ore, senza orario: un segno in fondo, così la notte non sembra mancare.
    if (wake == null || bed == null) return r.sleepH != null ? rect(i * w + w / 2 - 2, NB - 4, 4, 4, 'half') : '';
    // Fuori dalla finestra (sonno di giorno): si taglia al bordo.
    const a = clockY(bed), b = clockY(wake);
    return rect(i * w + 1.5, Math.min(a, NB - 6), w - 3, Math.max(6, (b > a ? b : NB) - a), r.bed ? '' : 'half');
  }).join('');
  return `<g class="grid">${grid}</g>${bars}${rows.map((r, i) => isMon(r.day) ? `<text x="${((i + .5) * w).toFixed(1)}" y="138" text-anchor="middle">${Number(r.day.slice(8))}</text>` : '').join('')}${tap ? rows.map((r, i) => hit(i * w, w, r.day, long(r.day))).join('') : ''}`;
};
const daysChart = (k, rows) => {
  if (k === 'sleep') return svg(nights(rows));
  const w = W / rows.length, max = topOf(k, rows.map(val[k]));
  const marks = rows.map((r, i) => {
    const v = val[k](r);
    if (k === 'energy') return [1, 2, 3, 4, 5].map(n => `<circle cx="${((i + .5) * w).toFixed(1)}" cy="${BASE - 2 - n * 20}" r="3.9"${v >= n ? '' : ' class="em"'}/>`).join('');
    return v == null ? rect(i * w + 1.8, BASE - 4, w - 3.6, 4, 'em') : rect(i * w + 1.5, BASE - Math.max(3, v / max * 108), w - 3, Math.max(3, v / max * 108));
  }).join('');
  return svg(`${marks}${rows.map((r, i) => isMon(r.day) ? `<text x="${((i + .5) * w).toFixed(1)}" y="138" text-anchor="middle">${Number(r.day.slice(8))}</text>` : '').join('')}${rows.map((r, i) => hit(i * w, w, r.day, long(r.day))).join('')}`);
};
const yearChart = (k, y) => {
  const w = W / YEAR_WEEKS, max = k === 'train' ? Math.max(3, ...y.weeks.map(x => x.n)) : topOf(k, y.weeks.map(x => x.v));
  return svg(y.weeks.map((x, i) => x.n ? rect(i * w + .8, BASE - Math.max(3, x.v / max * 108), w - 1.6, Math.max(3, x.v / max * 108), k !== 'train' && x.n < 3 ? 'half' : '') : rect(i * w + .8, BASE - 4, w - 1.6, 4, 'em')).join('')
    + y.weeks.map((x, i) => i && mon(x.from) !== mon(y.weeks[i - 1].from) && Number(x.from.slice(5, 7)) % 2 && i < YEAR_WEEKS - 2 ? `<text x="${(i * w).toFixed(1)}" y="138">${mon(x.from)}</text>` : '').join('')
    + y.weeks.map((x, i) => hit(i * w, w, x.from, long(x.from))).join(''));
};

const chartOf = (k, x, y) => y ? yearChart(k, y) : k === 'train' ? weekHexes(x, 'div') : daysChart(k, x.rows);
const kinds = list => list.map(x => `${x.n} ${t(`tr.k.${x.k}`)}`).join(' · ');
const feel = m => m == null ? '' : `${t('me.mood')} ${one(m)}`;
const side = (k, x, y) => k === 'sleep' ? ((y ?? x.sleep).bed ? `${t('tr.bed')} ${(y ?? x.sleep).bed}` : '')
  : k === 'energy' ? feel((y ?? x.energy).mood) : k === 'body' ? ((y ?? x.body).hr != null ? `${t('tr.hr')} ${Math.round((y ?? x.body).hr)}` : '')
    : kinds((y ?? x.train).kinds);
const number = (k, v) => v == null ? '—' : k === 'body' ? kilo(v) : one(v);
const UNIT = { sleep: 'h', energy: '/5', body: '' };
const vsMark = (k, vs) => vs ? `<span class="trvs" aria-label="${t('tr.was')} ${number(k, vs.was)}">${vs.dir > 0 ? '↗' : vs.dir < 0 ? '↘' : '→'}<i class="mono">${number(k, vs.was)}</i></span>` : '';
const name = k => t(`tr.${k}`);

// Seconda misura dello stesso giorno, una riga di punti: umore sotto l'energia, battiti sotto i passi.
const strip = (vals, lo, hi) => {
  const w = W / vals.length, y = v => 34 - (Math.min(hi, Math.max(lo, v)) - lo) / (hi - lo) * 28;
  let pen = '';
  const line = vals.map((v, i) => { if (v == null) { pen = ''; return ''; } const c = `${pen ? 'L' : 'M'}${((i + .5) * w).toFixed(1)} ${y(v).toFixed(1)}`; pen = 'L'; return c; }).join('');
  return `<svg class="trch strip" viewBox="0 0 ${W} 40"><path d="${line}"/>${vals.map((v, i) => v == null ? '' : `<circle cx="${((i + .5) * w).toFixed(1)}" cy="${y(v).toFixed(1)}" r="${vals.length > 40 ? 1.8 : 3}"/>`).join('')}</svg>`;
};
const weekHexes = (x, tag) => `<div class="trwk">${x.train.weeks.map(w => `<${tag}><span>${hexes(w.n, x.train.goal || 3)}</span><i class="mono">${Number(w.from.slice(8))}–${Number(w.to.slice(8))}</i></${tag}>`).join('')}</div>`;

const big = x => `<button class="trbig fam-${FAM.sleep}" data-act="trOpen" data-k="sleep"><div class="trh"><b>${bodyIcon('sleep')}${name('sleep')}</b>${CHEV}</div>
    <div class="trn"><strong>${number('sleep', x.sleep.avg)}<small>${x.sleep.avg == null ? '' : UNIT.sleep}</small></strong>${vsMark('sleep', x.sleep.vs)}<span class="mono">${side('sleep', x)}</span></div>${svg(nights(x.rows, false))}</button>`;
const tile = (k, x) => {
  const last = x.rows.slice(-14), max = k === 'train' ? 1 : topOf(k, last.map(val[k]));
  const mini = k === 'train' ? `<span class="trhx">${hexes(x.train.n, x.train.goal || 3)}</span>`
    : `<svg class="trmini" viewBox="0 0 70 21" preserveAspectRatio="none" aria-hidden="true">${last.map((r, i) => { const v = val[k](r), h = v == null ? 1.5 : Math.max(2, v / max * 20); return rect(i * 5, 21 - h, 3.6, h, v == null ? 'em' : ''); }).join('')}</svg>`;
  const v = k === 'train' ? `${x.train.n}<small>${x.train.goal ? `/${x.train.goal}` : ''}</small>` : `${number(k, x[k].avg)}<small>${x[k].avg == null ? '' : UNIT[k]}</small>`;
  const extra = k === 'energy' && x.energy.mood != null ? face(x.energy.mood) : '';
  return `<button class="trt fam-${FAM[k]}" data-act="trOpen" data-k="${k}"><span>${bodyIcon(k)}${k === 'train' ? t('tr.trainShort') : name(k)}</span><strong>${v}${extra}</strong>${mini}</button>`;
};
export const trendSection = x => `<div class="trend">${big(x)}<div class="trts">${MEASURES.filter(m => m !== 'sleep').map(m => tile(m, x)).join('')}</div></div>`;

// ---------- la scheda a tutto schermo di una misura ----------
export const dayShort = d => new Date(`${d}T12:00:00Z`).toLocaleDateString(loc(), { weekday: 'short', day: 'numeric', timeZone: 'UTC' }).replace('.', '');
const monthName = ym => new Date(`${ym}-15T12:00:00Z`).toLocaleDateString(loc(), { month: 'long', timeZone: 'UTC' });
const cap = s => s.replace(/^\p{L}/u, c => c.toUpperCase());
const bar = (from, to, cls = '') => `<span class="hbar ${cls}"><i style="left:${(from * 100).toFixed(1)}%;width:${(Math.max(.015, to - from) * 100).toFixed(1)}%"></i></span>`;
const five = v => `<span class="hdots">${[1, 2, 3, 4, 5].map(n => `<i class="${v >= n ? 'on' : ''}"></i>`).join('')}</span>`;
const row = (act, day, label, mid, val, sub = '') => `<button class="hrow" data-act="${act}"${act === 'det' ? ` data-k="nights" data-id="${day}"` : ` data-day="${day}"`}><span class="mono hday">${label}</span>${mid}<b>${val}</b><span class="mono hs">${sub}</span></button>`;
const dayRows = (k, x) => {
  const list = [...x.rows].reverse();
  if (k === 'sleep') return list.filter(r => r.sleepH != null).map(r => { const a = hmToMin(r.bed), b = hmToMin(r.wake); return row('det', r.day, dayShort(r.day), a == null || b == null ? bar(0, 0, 'none') : bar(clockY(a) / NB, clockY(b) / NB), `${one(r.sleepH)}<small>h</small>`, r.bed || ''); });
  if (k === 'energy') return list.filter(r => r.energy != null || r.mood != null).map(r => row('det', r.day, dayShort(r.day), five(r.energy), r.mood == null ? '' : face(r.mood)));
  if (k === 'body') { const max = Math.max(1, ...list.map(r => r.steps || 0)); return list.filter(r => r.steps != null).map(r => row('diaryDay', r.day, dayShort(r.day), bar(0, r.steps / max), kilo(r.steps), r.hr == null ? '' : `${Math.round(r.hr)} ♥`)); }
  return list.flatMap(r => [...r.workouts].reverse().map(w => row('diaryDay', r.day, dayShort(r.day), `<span class="hk${workoutCounts(w) ? '' : ' low'}">${cap(t(`tr.k.${w.k}`))}</span>`, `${w.min}<small>′</small>`, w.at)));
};
const monthRows = (k, months) => {
  const max = k === 'sleep' ? 12 : k === 'energy' ? 5 : Math.max(1, ...months.map(m => m.v));
  return months.map(m => `<div class="hrow"><span class="mono hday">${monthName(m.ym).slice(0, 3)}</span>${bar(0, Math.min(1, m.v / max))}<b>${k === 'body' ? kilo(m.v) : one(m.v)}${k === 'sleep' ? '<small>h</small>' : ''}</b><span class="mono hs">${k === 'sleep' ? m.bed || '' : k === 'energy' ? (m.mood == null ? '' : face(m.mood)) : k === 'body' ? (m.hr == null ? '' : `${Math.round(m.hr)} ♥`) : ''}</span></div>`);
};
// ---------- 24 ore: il quadrante per quello che ha un orario, il segno del giorno per il resto ----------
const spot = (m, r) => { const a = m / 1440 * 2 * Math.PI; return [163 + r * Math.sin(a), 122 - r * Math.cos(a)]; };
const arc = (from, mins, cls = '') => { const n = Math.max(6, Math.min(1439, mins)), [x0, y0] = spot(from, 100), [x1, y1] = spot(from + n, 100); return `<path class="arc ${cls}" d="M${x0.toFixed(1)} ${y0.toFixed(1)}A100 100 0 ${n > 720 ? 1 : 0} 1 ${x1.toFixed(1)} ${y1.toFixed(1)}"/>`; };
const dial = (arcs, mid) => `<svg class="dial" viewBox="0 0 326 244"><circle class="ring" cx="163" cy="122" r="100"/>${[0, 6, 12, 18].map(h => { const [a, b] = spot(h * 60, 74); return `<text x="${a.toFixed(1)}" y="${(b + 4).toFixed(1)}" text-anchor="middle">${h}</text>`; }).join('')}${arcs}${mid.map((s, i) => `<text class="mid" x="163" y="${(122 + 8 + (i - (mid.length - 1) / 2) * 26).toFixed(0)}" text-anchor="middle">${s}</text>`).join('')}</svg>`;
const workMin = r => r.workouts.filter(workoutCounts).reduce((a, w) => a + w.min, 0);
const endOf = (at, min) => { const m = (hmToMin(at) + min) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`; };
const dayView24 = (k, x, r) => {
  if (!r) return dial('', []);
  if (k === 'sleep') { const a = hmToMin(r.bed), b = hmToMin(r.wake); return a == null || b == null ? dial('', []) : dial(arc(a, (b - a + 1440) % 1440), [r.bed, r.wake]); }
  if (k === 'train') { const l = r.workouts.filter(workoutCounts); return dial(l.map(w => arc(hmToMin(w.at), w.min)).join(''), l.length === 1 ? [l[0].at, endOf(l[0].at, l[0].min)] : []); }
  if (k === 'energy') return `<div class="d5">${[1, 2, 3, 4, 5].map(n => `<svg viewBox="0 0 24 24" class="${r.energy >= n ? '' : 'em'}" aria-hidden="true"><path d="${HEX}"/></svg>`).join('')}</div>${r.mood == null ? '' : `<div class="dmood">${face(r.mood)}</div>`}`;
  const top = Math.max(r.steps, x.body.avg || 0, 1);
  return `<div class="dcmp"><div><span class="mono">${dayShort(r.day)}</span>${bar(0, r.steps / top)}<b>${kilo(r.steps)}</b></div>${x.body.avg ? `<div class="low"><span class="mono">28${t('tr.d')}</span>${bar(0, x.body.avg / top)}<b>${kilo(x.body.avg)}</b></div>` : ''}</div>
    ${r.hr != null || r.kcal != null ? `<div class="dextra">${r.hr != null ? `<span><b>${Math.round(r.hr)}</b><i class="mono">${t('tr.hr')}</i></span>` : ''}${r.kcal != null ? `<span><b>${Math.round(r.kcal)}</b><i class="mono">kcal</i></span>` : ''}</div>` : ''}`;
};
// Le altre misure di quel giorno: toccandone una si passa a quella. Quello che manca non compare.
const others = (k, r) => !r ? '' : `<div class="trts dayts">${MEASURES.filter(m => m !== k).map(m => {
  const v = m === 'train' ? workMin(r) || null : val[m](r);
  return v == null ? '' : `<button class="trt fam-${FAM[m]}" data-act="trSwap" data-k="${m}" data-day="${r.day}"><span>${bodyIcon(m)}${m === 'train' ? t('tr.trainShort') : name(m)}</span><strong>${m === 'train' ? `${v}<small>′</small>` : `${number(m, v)}<small>${UNIT[m]}</small>`}</strong></button>`;
}).join('')}</div>`;
// La notte e l'energia si correggono dalla matita.
const dayNav = (d, fix) => !d.row ? '' : `<span class="dnav mono">${fix ? `<button data-act="det" data-k="nights" data-id="${d.row.day}" aria-label="${t('dt.nights')}">${glyph.pen}</button>` : ''}<button data-act="trDayGo" data-day="${d.prev || ''}"${d.prev ? '' : ' disabled'} aria-label="←">${glyph.back}</button><b>${dayShort(d.row.day)}</b><button class="nx" data-act="trDayGo" data-day="${d.next || ''}"${d.next ? '' : ' disabled'} aria-label="→">${glyph.back}</button></span>`;

export const measureSheet = (k, x, { year = null, months = [], sel = null, one24 = null, top = '' } = {}) => {
  picked = sel;
  const tr = k === 'train', y = year, w = y && sel ? y.weeks.find(q => q.from === sel) : null, r = !y && sel ? x.rows.find(q => q.day === sel) : null;
  const h = one24, v = h ? (h.row ? (tr ? workMin(h.row) : val[k](h.row)) : null) : r ? val[k](r) : w ? (tr ? w.n : w.v) : tr ? (y ? y.n : x.train.n) : (y ?? x[k]).avg;
  const num = tr ? v ?? '—' : number(k, v), unit = h && tr ? (v == null ? '' : '′') : tr ? (!y && x.train.goal ? `/${x.train.goal}` : '') : v == null ? '' : UNIT[k];
  const info = r ? `${cap(long(r.day))}${k === 'sleep' && r.bed ? `<br>${r.bed}–${r.wake}` : k === 'body' ? `${r.hr != null ? `<br>${t('tr.hr')} ${Math.round(r.hr)}` : ''}${r.kcal != null ? `<br>${Math.round(r.kcal)} kcal` : ''}` : ''}` : w ? cap(long(w.from)) : side(k, x, y);
  const mode = h ? 'h' : y ? 'y' : 'd', seg = [['h', '24h'], ['d', `28${t('tr.d')}`], ['y', `1${t('tr.y')}`]].map(([q, l]) => `<button class="mono${mode === q ? ' on' : ''}" data-act="trSpan" data-v="${q}" aria-pressed="${mode === q}">${l}</button>`).join('');
  const second = h || tr || k === 'sleep' ? null : y ? y.weeks.map(q => q.s) : x.rows.map(q => k === 'energy' ? q.mood : q.hr);
  const seen = (second || []).filter(q => q != null), lo = Math.min(...seen), hi = Math.max(...seen);
  const under = seen.length > 1 ? `<div class="trsub"><b>${k === 'energy' ? `${face(x.energy.mood ?? 3)}${cap(t('me.mood'))}` : cap(t('tr.hr'))}</b><span class="mono">${k === 'energy' ? one((y ?? x.energy).mood) : `${Math.round(lo)}–${Math.round(hi)}`}</span></div>${k === 'energy' ? strip(second, 1, 5) : strip(second, lo - 2, hi + 2)}` : '';
  const chart = h ? dayView24(k, x, h.row) : chartOf(k, x, y), list = h ? [] : y ? monthRows(k, months) : dayRows(k, x);
  picked = null;
  return `<div class="veil msheet-veil mc-veil" data-act="trShut"><div class="msheet mcard${top ? ' tcard' : ''} fam-${FAM[k]}" role="dialog" aria-modal="true" aria-label="${name(k)}" data-act="noop">
    <div class="shgrab"><span class="grab" aria-hidden="true"></span><button class="x" data-act="trShut" aria-label="${t('close')}">${glyph.close}</button></div>${top}
    <div class="trh"><b>${bodyIcon(k)}${name(k)}</b><span class="trseg">${seg}</span></div>
    <div class="trn"><strong>${num}<small>${unit}</small></strong>${y || tr || sel || h ? '' : vsMark(k, x[k].vs)}${h ? dayNav(h, k === 'sleep' || k === 'energy') : `<span class="mono">${info}</span>`}</div>
    ${chart}${under}
    ${tr ? `<button class="tgo" data-act="wipOpen">${bodyIcon('train')}<span>${t('tr.openTrain')}</span>${CHEV}</button>` : ''}
    ${h ? others(k, h.row) : `<div class="hist">${list.join('')}</div>`}</div></div>`;
};
// Collegamento tra le app: ancora da fare.
export const wipSheet = () => `<div class="veil ask-veil wip-veil" data-act="wipShut"><div class="ask wip" role="dialog" aria-modal="true" aria-label="Work in progress" data-act="noop">
  ${lad({ state: 'pronto', family: 'making', anim: 'thud', size: 104, label: 'Lad' })}<b>Work in progress</b><span class="mono">LifeLAD ⇄ TrainLAD</span></div></div>`;

// La riga di segni sotto la data dei giorni passati: quello che manca non compare; toccandola si corregge.
export const bodyLine = b => !b ? '' : `<button class="sgn mono" data-act="det" data-k="nights" data-id="${b.day}">${[
  b.ask ? ['sleep', '?'] : b.sleepH != null && ['sleep', one(b.sleepH)], b.energy != null && ['energy', b.energy], b.mood != null && ['mood', ''], b.steps != null && ['body', kilo(b.steps)]
].filter(Boolean).map(([k, v]) => k === 'mood' ? `<span class="fam-persone" aria-label="${t('me.mood')} ${b.mood}">${face(b.mood)}</span>` : `<span class="fam-${FAM[k]}" aria-label="${name(k)} ${v}">${bodyIcon(k)}<b>${v}</b></span>`).join('')}</button>`;
export const workoutRow = w => `<div class="arow wko fam-cura"><span class="mono at">${w.at}</span><span class="abar"></span><span class="ac"><b>${bodyIcon('train')} ${t(`tr.k.${w.k}`).replace(/^\p{L}/u, c => c.toUpperCase())}</b></span><span class="mono ax">${w.min}′</span></div>`;

// ---------- energia e umore ----------
const near = m => m == null ? null : m <= 2 ? 1 : m >= 4 ? 5 : 3;
export const face = m => { const q = (near(m) - 3) / 2; return `<svg class="gl fc" viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/><path d="M9 10v.1M15 10v.1M8.5 ${(14.6 - q * 1.2).toFixed(1)}Q12 ${(14.6 + q * 2.6).toFixed(1)} 15.5 ${(14.6 - q * 1.2).toFixed(1)}"/></svg>`; };
export const moodFaces = (day, mood) => `<span class="mfs" role="group" aria-label="${t('me.mood')}">${[1, 3, 5].map(m => `<button class="${near(mood) === m ? 'on' : ''}" data-act="moodSet" data-day="${day}" data-m="${m}" aria-label="${t(`tr.m${m}`)}">${face(m)}</button>`).join('')}</span>`;
// In Oggi: un tocco sull'energia e la riga si accorcia all'umore; alla prossima apertura non c'è più.
export const feelRow = (day, x) => `<section class="feel">${x.energy == null ? `<span class="fen" role="group" aria-label="${t('me.energy')}">${bodyIcon('energy')}${[1, 2, 3, 4, 5].map(n => `<button data-act="nightE" data-day="${day}" data-e="${n}" aria-label="${t('me.energy')} ${n}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/><text x="12" y="15.4" text-anchor="middle">${n}</text></svg></button>`).join('')}</span><i></i>` : ''}${moodFaces(day, x.mood)}</section>`;
