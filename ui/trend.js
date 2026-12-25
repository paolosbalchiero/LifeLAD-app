// Andamento in cima al Personaggio (tavola docs/tavole/personaggio.png, sonno B): una misura grande, tre tessere.
// Toccando una tessera diventa lei la grande; toccando un giorno si apre quel giorno in Agenda. Solo disegno.
import { hmToMin, MEASURES, YEAR_WEEKS } from '../core/index.js';
import { t, lang } from './i18n.js';
import { HEX } from './today.js';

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
const hit = (x, w, day, label) => `<rect class="hit" x="${x.toFixed(1)}" y="0" width="${w.toFixed(1)}" height="${H}" data-act="diaryDay" data-day="${day}" role="button" aria-label="${label}"/>`;
const val = { sleep: r => r.sleepH, energy: r => r.energy, body: r => r.steps };
const TOP = { sleep: 12, energy: 5, body: 0 };
const topOf = (k, list) => Math.max(TOP[k], ...list.map(v => v || 0), 1);

// La notte sull'orologio, dalle 22 alle 16: la barra va da quando ti addormenti a quando ti svegli.
const FROM = 22 * 60, LONG = 18 * 60, NB = 118;
const clockY = m => Math.min(NB, (((m - FROM) % 1440 + 1440) % 1440) / LONG * NB);
const nights = rows => {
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
  return `<g class="grid">${grid}</g>${bars}${rows.map((r, i) => isMon(r.day) ? `<text x="${((i + .5) * w).toFixed(1)}" y="138" text-anchor="middle">${Number(r.day.slice(8))}</text>` : '').join('')}${rows.map((r, i) => hit(i * w, w, r.day, long(r.day))).join('')}`;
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

const kinds = list => list.map(x => `${x.n} ${t(`tr.k.${x.k}`)}`).join(' · ');
const feel = m => m == null ? '' : `${t('me.mood')} ${one(m)}`;
const side = (k, x, y) => k === 'sleep' ? ((y ?? x.sleep).bed ? `${t('tr.bed')} ${(y ?? x.sleep).bed}` : '')
  : k === 'energy' ? feel((y ?? x.energy).mood) : k === 'body' ? ((y ?? x.body).hr != null ? `${t('tr.hr')} ${Math.round((y ?? x.body).hr)}` : '')
    : kinds((y ?? x.train).kinds);
const number = (k, v) => v == null ? '—' : k === 'body' ? kilo(v) : one(v);
const UNIT = { sleep: 'h', energy: '/5', body: '' };
const vsMark = (k, vs) => vs ? `<span class="trvs" aria-label="${t('tr.was')} ${number(k, vs.was)}">${vs.dir > 0 ? '↗' : vs.dir < 0 ? '↘' : '→'}<i class="mono">${number(k, vs.was)}</i></span>` : '';
const name = k => t(`tr.${k}`);

const big = (k, x, year) => {
  const y = year, tr = k === 'train';
  const head = tr ? (y ? [y.n, ''] : [x.train.n, x.train.goal ? `/${x.train.goal}` : '']) : [number(k, (y ?? x[k]).avg), (y ?? x[k]).avg == null ? '' : UNIT[k]];
  const chart = y ? yearChart(k, y) : tr ? `<div class="trwk">${x.train.weeks.map(w => `<button data-act="diaryDay" data-day="${w.from}" aria-label="${w.n}/${x.train.goal} · ${long(w.from)}"><span>${hexes(w.n, x.train.goal || 3)}</span><i class="mono">${Number(w.from.slice(8))}–${Number(w.to.slice(8))}</i></button>`).join('')}</div>` : daysChart(k, x.rows);
  const seg = [[0, `28 ${t('tr.d')}`], [1, t('tr.year')]].map(([v, l]) => `<button class="mono${!!y === !!v ? ' on' : ''}" data-act="trSpan" data-v="${v}" aria-pressed="${!!y === !!v}">${l}</button>`).join('');
  return `<section class="trbig fam-${FAM[k]}"><div class="trh"><b>${bodyIcon(k)}${name(k)}</b><span class="trseg">${seg}</span></div>
    <div class="trn"><strong>${head[0]}<small>${head[1]}</small></strong>${y || tr ? '' : vsMark(k, x[k].vs)}<span class="mono">${side(k, x, y)}</span></div>${chart}</section>`;
};
const tile = (k, x) => {
  const last = x.rows.slice(-14), max = k === 'train' ? 1 : topOf(k, last.map(val[k]));
  const mini = k === 'train' ? `<span class="trhx">${hexes(x.train.n, x.train.goal || 3)}</span>`
    : `<svg class="trmini" viewBox="0 0 70 21" preserveAspectRatio="none" aria-hidden="true">${last.map((r, i) => { const v = val[k](r), h = v == null ? 1.5 : Math.max(2, v / max * 20); return rect(i * 5, 21 - h, 3.6, h, v == null ? 'em' : ''); }).join('')}</svg>`;
  const v = k === 'train' ? `${x.train.n}<small>${x.train.goal ? `/${x.train.goal}` : ''}</small>` : `${number(k, x[k].avg)}<small>${x[k].avg == null ? '' : UNIT[k]}</small>`;
  return `<button class="trt fam-${FAM[k]}" data-act="trBig" data-k="${k}"><span>${bodyIcon(k)}${k === 'train' ? t('tr.trainShort') : name(k)}</span><strong>${v}</strong>${mini}</button>`;
};
export const trendSection = (x, { k = 'sleep', year = null } = {}) => `<div class="trend">${big(k, x, year)}<div class="trts">${MEASURES.filter(m => m !== k).map(m => tile(m, x)).join('')}</div></div>`;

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
