// La griglia delle tessere in Oggi (Pol, 28/12): 4×2, mezze, singole e doppie nell'ordine che sceglie Pol (core/tiles.js).
// Icona e numero; le doppie dicono anche la prossima cosa da fare. Toccandone una cresce fino a tutto schermo (ui/tilecard.js).
// Senza dato la tessera è grigia e toccarla serve a riempirla.
import { t } from './i18n.js';
import { esc, HEX } from './today.js';
import { bodyIcon, dayShort, kilo } from './trend.js';

// ---------- meteo ----------
const METEO_URL = 'https://api.open-meteo.com/v1/forecast?latitude=45.46&longitude=9.19&current=temperature_2m,weather_code&hourly=precipitation_probability,temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FRome&forecast_days=2';
const METEO_KEY = 'lifelad.meteo';
const METEO_MAX_AGE = 3600e3;
const METEO_STALE = 6 * 3600e3; // oltre, il meteo salvato non vale più come "adesso"
export const meteoFresh = (m, nowMs = Date.now()) => m && Number.isFinite(m.temp) && nowMs - m.at < METEO_STALE ? m : null;

export const meteoCached = () => { try { return JSON.parse(localStorage.getItem(METEO_KEY) || 'null'); } catch { return null; } };
export const loadMeteo = async (force = false, nowMs = Date.now()) => {
  const c = meteoCached();
  if (!force && c?.hours && nowMs - c.at < METEO_MAX_AGE) return c;
  const r = await fetch(METEO_URL);
  if (!r.ok) throw new Error('meteo');
  const j = await r.json();
  const hour = new Date(nowMs).getHours();
  const next = (j.hourly?.precipitation_probability || []).slice(hour, hour + 6);
  const out = {
    at: nowMs,
    temp: Math.round(j.current?.temperature_2m),
    code: Number(j.current?.weather_code ?? 0),
    max: Math.round(j.daily?.temperature_2m_max?.[0]),
    min: Math.round(j.daily?.temperature_2m_min?.[0]),
    rain: next.length ? Math.max(...next) : null,
    // Le prossime dodici ore, per la schermata del meteo.
    hours: (j.hourly?.temperature_2m || []).slice(hour, hour + 12).map((v, i) => ({ h: (hour + i) % 24, temp: Math.round(v), rain: j.hourly.precipitation_probability?.[hour + i] ?? 0, code: Number(j.hourly.weather_code?.[hour + i] ?? 0) }))
  };
  try { localStorage.setItem(METEO_KEY, JSON.stringify(out)); } catch {}
  return out;
};

// Codici WMO in quattro famiglie di icone: sole, nuvole, pioggia, neve.
const kind = code => code >= 71 && code <= 77 || code === 85 || code === 86 ? 'snow' : code >= 51 ? 'rain' : code >= 2 ? 'cloud' : 'sun';
const W_ICO = {
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6.6 16.68 9.3v5.4L12 17.4 7.32 14.7V9.3Z"/><path d="M12 1.8v1.8M12 20.4v1.8M3.2 6.9l1.5.9M19.3 16.2l1.5.9M3.2 17.1l1.5-.9M19.3 7.8l1.5-.9" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>',
  cloud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 18.5h9.2a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.7 1.3 3.4 3.4 0 0 0 1.1 6.7Z"/></svg>',
  rain: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 14.5h9.2a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.7 1.3 3.4 3.4 0 0 0 1.1 6.7Z"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/></g></svg>',
  snow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 14.5h9.2a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.7 1.3 3.4 3.4 0 0 0 1.1 6.7Z"/><g fill="currentColor"><circle cx="8.5" cy="19" r="1.2"/><circle cx="12.5" cy="20" r="1.2"/><circle cx="16.5" cy="19" r="1.2"/></g></svg>'
};
export const wIcon = (code, light = true) => kind(code) === 'sun' && !light ? MOON : W_ICO[kind(code)];
export const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.5 2.5c.6 3.3-1.6 4.9-3.1 6.9-1.3 1.7-2.2 3.4-2.2 5.4a4.8 4.8 0 0 0 9.6 0c0-1.6-.6-3-1.5-4.2.1 1.6-.5 2.7-1.4 3.2.3-3.6-.4-7.6-1.4-11.3Z"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>';

const frac = (v, max) => Math.max(0, Math.min(1, max ? v / max : 0));
// Storyline: esagono che si riempie dal basso.
const CLOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="3.4"/><path d="M12 7.8V12l2.6 1.8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const hexFill = (f, id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="${(22.5 - 21 * f).toFixed(1)}" width="24" height="24"/></clipPath></defs><path d="${HEX}" opacity=".22"/><path d="${HEX}" clip-path="url(#${id})"/></svg>`;
// Giornata (Pol, 29/12/2026): il contorno si chiude a spicchi, ognuno col colore del contatto che ha dato quegli XP
// (core/tiles.js xpSlices); sotto, il contorno tenue. Niente XP: il contorno tenue e basta.
const hexSlices = list => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke-width="3.4" stroke-linejoin="round"><path d="M12 3 19.79 7.5v9L12 21 4.21 16.5v-9Z" stroke="currentColor" opacity=".22"/>${list.map(x => `<path class="trun" d="M12 3 19.79 7.5v9L12 21 4.21 16.5v-9Z" pathLength="100" stroke="var(--${x.fam}-mark)" stroke-dasharray="0 ${(100 * x.from).toFixed(2)} ${(100 * x.len).toFixed(2)} 100"/>`).join('')}</g></svg>`;
const HEX_EMPTY = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19.79 7.5v9L12 21 4.21 16.5v-9Z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-dasharray="4 3"/></svg>`;
export const hexes = (done, total, max = 12) => {
  const n = Math.min(total, max), d = Math.round(done * n / Math.max(1, total));
  return `<span class="thex" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < d ? 'd' : ''}"><path d="${HEX}"/></svg>`).join('')}</span>`;
};
const loc = () => t('tl.loc');
const hours = h => `${h.toLocaleString(loc())}h`;
// Pagine della tessera storyline: le storyline (seguite tolte il 26/12); quella vuota se non ce n'è nessuna.
export const storyPages = d => d.stories.length ? d.stories : [null];

const face = (ico, num) => `${ico}<b>${num}</b>`;
const wide = (ico, num, text) => `${ico}<span class="tdx"><b>${num}</b>${text ? `<i>${esc(text)}</i>` : ''}</span>`;
const storyFace = (s, i) => s
  ? `<span class="tpg fam-${s.fam}">${wide(hexFill(frac(s.done, s.total), `tsf${i}`), `${s.done}/${s.total}`, s.next)}</span>`
  : `<span class="tpg tnone">${HEX_EMPTY}</span>`;

// Dove sta una tessera: percentuali della griglia e mezze righe da 48 px (40 più lo spazio).
export const tileBox = p => ({ left: `calc((100% + 8px) * ${p.c / 4})`, top: `${p.r * 48}px`, width: `calc((100% + 8px) * ${p.w / 4} - 8px)`, height: `${p.h * 48 - 8}px` });
const css = p => Object.entries(tileBox(p)).map(([k, v]) => `${k}:${v}`).join(';');
// Le tessere dei LAD hanno il colore del dettaglio del loro logo (Pol, 29/12): CookLAD arancione.
const fams = d => ({ xp: 'day', me: d.night ? 'skyn' : 'sky', bo: 'making', en: 'musica', st: 'doveri', tr: 'cura', du: 'due', sy: d.stories.find(x => x.name === d.storyName)?.fam, cook: 'musica' });
const blank = { me: d => !d.meteo, bo: d => d.sleepH == null, en: d => d.energy == null, st: d => !d.walk, du: d => !d.dues.length, cook: d => !d.meals?.list.length };
// Il colore che spunta di lato da una pila: quello della tessera dietro (Pol, 29/12, variante 1B).
export const PEEK = { day: 'var(--secondary-ink)', sky: '#8FB0FF', skyn: '#2B3A86', due: 'var(--yellow)', making: 'var(--making-mark)', musica: 'var(--musica-mark)', doveri: 'var(--doveri-mark)', cura: 'var(--cura-mark)', persone: 'var(--persone-mark)', none: 'var(--line)' };
export const POT = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 10h14v6a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3Z M2.8 10h18.4 M9 6.5V4.5 M15 6.5V4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const mealDots = slots => `<span class="tmls" aria-hidden="true">${slots.map(x => `<i class="${x ? 'on' : ''}"></i>`).join('')}</span>`;
export const tilesStrip = (d, { bump = new Set(), loading = false, edit = false, front = {} } = {}) => {
  const w = d.meteo, pages = storyPages(d), s = d.stories.find(x => x.name === d.storyName), fam = fams(d), body = k => bodyIcon(k).replace('class="gl" ', ''), tn = d.trend.train;
  const F = {
    xp: () => [face(hexSlices(d.xpSlices || []), d.xp), `${t('tl.xpLabel', { n: d.xp })}, ${t('tl.streakLabel', { n: d.streak })}`],
    me: () => w ? [face(W_ICO[kind(w.code)], `${w.temp}°`), t('tl.meteoLabel', { n: w.temp })] : [W_ICO.sun, t('tl.meteoNone')],
    bo: () => d.sleepH != null ? [face(MOON, hours(d.sleepH)), `${t('tl.sleep')} ${hours(d.sleepH)}`] : [MOON, t('tl.noNight')],
    en: () => d.energy != null ? [face(body('energy'), `${d.energy}/5`), t('tl.energy', { n: d.energy })] : [body('energy'), t('tr.energy')],
    st: () => d.walk ? [face(body('body'), kilo(d.walk.steps)), `${t('tl.steps', { n: d.walk.steps })}, ${dayShort(d.walk.day)}`] : [body('body'), t('tr.body')],
    tr: () => [face(body('train'), tn.goal ? `${tn.n}/${tn.goal}` : tn.n), `${t('tr.train')} ${tn.n}`],
    sy: () => [`<span class="tscr" id="tscr">${pages.map(storyFace).join('')}</span>`, s ? `${s.name}, ${s.done}/${s.total}` : t('tl.storyNone')],
    du: () => [wide(CLOCK, d.dues.length, d.dues[0]?.short), t(d.dues.length === 1 ? 'o2.duesOne' : 'o2.duesN', { n: d.dues.length })],
    cook: () => { const m = d.meals || { list: [], slots: [false, false, false], kcal: null }; return [`${POT}${mealDots(m.slots)}${m.kcal != null ? `<b>${m.kcal}</b>` : ''}`, t('tl.meals', { n: m.slots.filter(Boolean).length })]; }
  };
  const famOf = k => blank[k]?.(d) ? 'none' : fam[k];
  // Una pila: carte una sopra l'altra; col dito di lato quella davanti va in fondo (Pol, 29/12, "carta che va in fondo").
  // In modifica il − toglie quelle dei LAD.
  const stack = (k, list) => {
    const pages = [k, ...list], at = Math.max(0, pages.indexOf(front[k])), next = pages[(at + 1) % pages.length];
    const page = pk => `<span class="tpg ${famOf(pk) === 'none' ? 'tnone' : `fam-${famOf(pk)}`}${pk === pages[at] ? ' front' : ''}" data-pk="${pk}">${F[pk]()[0]}${edit && pk !== k ? `<em class="toff" data-act="tileOff" data-k="${pk}" role="button" aria-label="${esc(t('tl.off'))}">−</em>` : ''}</span>`;
    // Il segno della pila (Pol, 29/12): mini esagoni al centro in basso, pieno quello davanti; fermi mentre la tessera gira.
    const dots = `<span class="tdots" aria-hidden="true">${pages.map(pk => `<svg viewBox="0 0 24 24" class="${pk === pages[at] ? 'on' : ''}" data-dot="${pk}"><path d="${HEX}"/></svg>`).join('')}</span>`;
    return { html: `<span class="tstk" data-slot="${k}">${pages.map(page).join('')}</span>${dots}`, peek: PEEK[famOf(next)] || PEEK.none };
  };
  const tile = k => {
    const p = d.lay[k] || d.gone[k], no = blank[k]?.(d), [html, label] = F[k](), st = d.stacks?.[k]?.length ? stack(k, d.stacks[k]) : null;
    return `<button class="tile3 tz${p.size}${k === 'sy' ? ' tstory' : st ? ' tstack' : no ? ' tempty' : ` fam-${fam[k]}`}${bump.has(k) ? ' bump' : ''}${loading && k === 'me' && no ? ' tload' : ''}" style="${css(p)}${st ? `;--peek:${st.peek}` : ''}" data-act="tile" data-k="${k}" aria-label="${esc(label)}">${st ? st.html : html}</button>`;
  };
  // In modifica (Pol, 29/12, variante 2B): le tessere tremano; sotto, quelle dei LAD libere da trascinare su un posto.
  const tray = edit ? `<div class="ttray">${(d.free || []).map(k => `<span class="tchip ${famOf(k) === 'none' ? 'tc0' : `fam-${famOf(k)}`}" data-tray="${k}" data-act="trayArm" role="button">${F[k]()[0]}</span>`).join('')}<button class="tdone" data-act="tileDone">${t('tl.done')}</button></div>` : '';
  return `<div class="tiles3${edit ? ' tedit' : ''}">${d.order.filter(k => d.lay[k] || d.gone[k]).map(tile).join('')}</div>${tray}`;
};
