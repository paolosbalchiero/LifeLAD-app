// Fila di quattro tessere in Oggi (grill-me del 24/12 sera): icona e numero, toccandola si apre sotto un pannello del suo colore.
// Giornata (XP e streak), meteo (Open-Meteo, coordinate fisse del centro di Milano), notte, storyline (si scorre).
// Sono sempre quattro: senza dato la tessera è grigia e toccarla serve a riempirla.
import { t } from './i18n.js';
import { esc, HEX } from './today.js';

// ---------- meteo ----------
const METEO_URL = 'https://api.open-meteo.com/v1/forecast?latitude=45.46&longitude=9.19&current=temperature_2m,weather_code&hourly=precipitation_probability&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FRome&forecast_days=1';
const METEO_KEY = 'lifelad.meteo';
const METEO_MAX_AGE = 3600e3;
const METEO_STALE = 6 * 3600e3; // oltre, il meteo salvato non vale più come "adesso"
export const meteoFresh = (m, nowMs = Date.now()) => m && Number.isFinite(m.temp) && nowMs - m.at < METEO_STALE ? m : null;

export const meteoCached = () => { try { return JSON.parse(localStorage.getItem(METEO_KEY) || 'null'); } catch { return null; } };
export const loadMeteo = async (force = false, nowMs = Date.now()) => {
  const c = meteoCached();
  if (!force && c && nowMs - c.at < METEO_MAX_AGE) return c;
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
    rain: next.length ? Math.max(...next) : null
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
const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.5 2.5c.6 3.3-1.6 4.9-3.1 6.9-1.3 1.7-2.2 3.4-2.2 5.4a4.8 4.8 0 0 0 9.6 0c0-1.6-.6-3-1.5-4.2.1 1.6-.5 2.7-1.4 3.2.3-3.6-.4-7.6-1.4-11.3Z"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>';

const frac = (v, max) => Math.max(0, Math.min(1, max ? v / max : 0));
// Giornata: contorno dell'esagono che si chiude arrivando alla media. Storyline: esagono che si riempie dal basso.
const CLOCK = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.6" fill="none" stroke="currentColor" stroke-width="3.4"/><path d="M12 7.8V12l2.6 1.8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const hexRing = f => `<svg viewBox="0 0 24 24" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="3.4" stroke-linejoin="round"><path d="M12 3 19.79 7.5v9L12 21 4.21 16.5v-9Z" opacity=".22"/>${f > 0 ? `<path class="trun" d="M12 3 19.79 7.5v9L12 21 4.21 16.5v-9Z" pathLength="100" stroke-dasharray="${(100 * f).toFixed(1)} 100" stroke-linecap="round"/>` : ''}</g></svg>`;
const hexFill = (f, id) => `<svg viewBox="0 0 24 24" aria-hidden="true"><defs><clipPath id="${id}"><rect x="0" y="${(22.5 - 21 * f).toFixed(1)}" width="24" height="24"/></clipPath></defs><path d="${HEX}" opacity=".22"/><path d="${HEX}" clip-path="url(#${id})"/></svg>`;
const HEX_EMPTY = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 19.79 7.5v9L12 21 4.21 16.5v-9Z" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linejoin="round" stroke-dasharray="4 3"/></svg>`;
const CHECK = '<path d="M7.6 12.4l3 3 5.8-6.2" fill="none" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>';
const hexes = (done, total, max = 12) => {
  const n = Math.min(total, max), d = Math.round(done * n / Math.max(1, total));
  return `<span class="thex" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < d ? 'd' : ''}"><path d="${HEX}"/></svg>`).join('')}</span>`;
};
const dots = (n, max = 5) => `<span class="tdots" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const loc = () => t('tl.loc');
const hours = h => `${h.toLocaleString(loc())}h`;
const time = ms => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' });
const pct = f => `<span class="mono">${f}</span>`;

// Pagine della tessera storyline: le storyline (seguite tolte il 26/12); quella vuota se non ce n'è nessuna.
export const storyPages = d => d.stories.length ? d.stories : [null];

const face = (ico, num) => `${ico}<b>${num}</b>`;
const storyFace = (s, i) => s
  ? `<span class="tpg fam-${s.fam}">${face(hexFill(frac(s.done, s.total), `tsf${i}`), `${s.done}/${s.total}`)}</span>`
  : `<span class="tpg tnone">${HEX_EMPTY}</span>`;

// Segui: l'esagono si riempie; vale nella tessera e nelle carte di Missioni.
export const followBtn = (name, on) => `<button class="tweekb${on ? ' chosen' : ''}" data-act="follow" data-name="${esc(name)}" aria-pressed="${on}" aria-label="${esc(`${t('tl.follow')}: ${name}`)}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${HEX}"/>${CHECK}</svg></button>`;
const PANEL = {
  xp: d => `<span class="tph"><b>${d.xp} XP</b><button class="tfl" data-act="det" data-k="streak"><span class="mono">${t('tl.best', { n: d.best })}</span>${FLAME}<b>${d.streak}</b></button></span>
    <button class="tweek" data-act="det" data-k="streak" aria-label="Streak">${d.weekDays.map(w => `<svg viewBox="0 0 24 24" class="${w.active ? 'on' : w.future ? 'fu' : ''}"><path d="${HEX}"/></svg>`).join('')}</button>
    <span class="tpr">${pct(d.closed === 1 ? t('tl.closedOne') : t('tl.closed', { n: d.closed }))}${pct(`${d.timerMin}′`)}${pct(t('tl.avg', { n: d.xpAvg }))}</span>`,
  me: d => `<span class="tph"><b>Milano ${d.meteo.temp}°</b></span>
    <span class="tpr">${pct(`↑${d.meteo.max}°`)}${pct(`↓${d.meteo.min}°`)}${d.meteo.rain != null ? pct(t('tl.rain', { n: d.meteo.rain })) : ''}</span>
    <span class="tpr">${pct(t('tl.meteoAt', { t: time(d.meteo.at) }))}</span>`,
  bo: d => `<span class="tph"><b>${hours(d.sleepH)}</b>${d.energy != null ? dots(d.energy) : ''}</span>
    <span class="tpr">${d.bed && d.wake ? pct(`${d.bed} → ${d.wake}`) : ''}${d.energy != null ? pct(t('tl.energy', { n: d.energy })) : ''}${d.steps != null ? pct(t('tl.steps', { n: d.steps.toLocaleString(loc()) })) : ''}</span>`,
  // Le scadenze di oggi e domani: il numero lo dice già la tessera.
  du: d => d.dues.map(x => `<button class="dbrow fam-${x.fam}" data-act="open" data-id="${esc(x.id)}"><span class="lnbar o"></span><span>${esc(x.title)}</span><span class="mono">${t(x.today ? 'o2.today' : 'o2.tomorrow')}</span></button>`).join(''),
  sy: d => {
    const s = d.stories.find(x => x.name === d.storyName);
    return `<span class="tph"><b>${esc(s.name)}</b></span>
    ${hexes(s.done, s.total)}
    ${s.nextId ? `<button class="tnext" data-act="open" data-id="${esc(s.nextId)}"><span aria-hidden="true">→</span><span>${esc(s.next)}</span></button>` : ''}`;
  }
};

// Pannello sotto la fila: ha la punta sotto la sua tessera.
export const tilePanel = (d, open) => {
  const ix = ['xp', 'me', 'bo', 'sy', 'du'].indexOf(open);
  const fam = { xp: 'musica', me: 'making', bo: 'cura', du: d.dues.length ? 'due' : null, sy: d.stories.find(x => x.name === d.storyName)?.fam }[open];
  if (ix < 0 || !fam || (open === 'me' && !d.meteo) || (open === 'bo' && d.sleepH == null)) return '';
  return `<div class="tpanel fam-${fam}" id="tpanel" style="--tx:${(ix + .5) * 100 / (d.dues.length ? 5 : 4)}%">${PANEL[open](d)}${open === 'bo' ? `<button class="tcover" data-act="det" data-k="nights" data-id="${d.day}" aria-label="${t('dt.nights')}"></button>` : ''}</div>`;
};

export const tilesStrip = (d, { open = null, bump = new Set(), loading = false } = {}) => {
  const btn = (k, fam, html, label, empty) => `<button class="tile3${empty ? ' tempty' : ` fam-${fam}`}${bump.has(k) ? ' bump' : ''}${loading && k === 'me' && empty ? ' tload' : ''}" data-act="tile" data-k="${k}" aria-expanded="${open === k}" aria-label="${esc(label)}">${html}</button>`;
  const w = d.meteo, pages = storyPages(d);
  const s = d.stories.find(x => x.name === d.storyName);
  return `<div class="tiles3">
    ${btn('xp', 'musica', face(hexRing(frac(d.xp, d.xpAvg)), d.xp), `${t('tl.xpLabel', { n: d.xp })}, ${t('tl.streakLabel', { n: d.streak })}`)}
    ${btn('me', 'making', w ? face(W_ICO[kind(w.code)], `${w.temp}°`) : W_ICO.sun, w ? t('tl.meteoLabel', { n: w.temp }) : t('tl.meteoNone'), !w)}
    ${btn('bo', 'cura', d.sleepH != null ? face(MOON, hours(d.sleepH)) : MOON, d.sleepH != null ? `${t('tl.sleep')} ${hours(d.sleepH)}` : t('tl.noNight'), d.sleepH == null)}
    <button class="tile3 tstory${bump.has('sy') ? ' bump' : ''}" data-act="tile" data-k="sy" aria-expanded="${open === 'sy'}" aria-label="${esc(s ? `${s.name}, ${s.done}/${s.total}` : t('tl.storyNone'))}"><span class="tscr" id="tscr">${pages.map(storyFace).join('')}</span></button>
    ${d.dues.length ? btn('du', 'due', face(CLOCK, d.dues.length), t(d.dues.length === 1 ? 'o2.duesOne' : 'o2.duesN', { n: d.dues.length })) : ''}
  </div><div id="tpslot">${tilePanel(d, open)}</div>`;
};
