// Griglia 2×2 di tessere in Oggi (grill-me del 24/12, "Oggi dinamica"; Pol: meglio la griglia che la striscia): icona grande
// e numero, toccandola si gira e mostra il dettaglio. Giornata (XP e streak), meteo (Open-Meteo, coordinate fisse del centro
// di Milano), corpo, storyline della settimana.
import { t } from './i18n.js';
import { esc, HEX } from './today.js';

// ---------- meteo ----------
const METEO_URL = 'https://api.open-meteo.com/v1/forecast?latitude=45.46&longitude=9.19&current=temperature_2m,weather_code&hourly=precipitation_probability&daily=temperature_2m_max,temperature_2m_min&timezone=Europe%2FRome&forecast_days=1';
const METEO_KEY = 'lifelad.meteo';
const METEO_MAX_AGE = 3 * 3600e3;

export const meteoCached = () => { try { return JSON.parse(localStorage.getItem(METEO_KEY) || 'null'); } catch { return null; } };
export const loadMeteo = async (nowMs = Date.now()) => {
  const c = meteoCached();
  if (c && nowMs - c.at < METEO_MAX_AGE) return c;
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
  sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.6"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.3 5.3l1.7 1.7M17 17l1.7 1.7M5.3 18.7 7 17M17 7l1.7-1.7"/></g></svg>',
  cloud: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 18.5h9.2a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.7 1.3 3.4 3.4 0 0 0 1.1 6.7Z"/></svg>',
  rain: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 14.5h9.2a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.7 1.3 3.4 3.4 0 0 0 1.1 6.7Z"/><g stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8.5 17.5l-1 2.5M12.5 17.5l-1 2.5M16.5 17.5l-1 2.5"/></g></svg>',
  snow: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.5 14.5h9.2a4 4 0 0 0 .4-8 5.6 5.6 0 0 0-10.7 1.3 3.4 3.4 0 0 0 1.1 6.7Z"/><g fill="currentColor"><circle cx="8.5" cy="19" r="1.2"/><circle cx="12.5" cy="20" r="1.2"/><circle cx="16.5" cy="19" r="1.2"/></g></svg>'
};
const FLAME = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12.5 2.5c.6 3.3-1.6 4.9-3.1 6.9-1.3 1.7-2.2 3.4-2.2 5.4a4.8 4.8 0 0 0 9.6 0c0-1.6-.6-3-1.5-4.2.1 1.6-.5 2.7-1.4 3.2.3-3.6-.4-7.6-1.4-11.3Z"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>';

const ring = (v, max) => {
  const f = Math.max(0, Math.min(1, max ? v / max : 0)), c = 2 * Math.PI * 15;
  return `<svg class="tring" viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="15" class="tr0"/><circle cx="18" cy="18" r="15" class="tr1" stroke-dasharray="${(c * f).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 18 18)"/></svg>`;
};
const hexes = (done, total, max = 8) => {
  const n = Math.min(total, max), d = Math.round(done * n / Math.max(1, total));
  return `<span class="thex" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < d ? 'd' : ''}"><path d="${HEX}"/></svg>`).join('')}</span>`;
};

// Ogni tessera ha il colore di una famiglia e mostra già sul davanti le cose principali; girandola, il dettaglio in più.
const tile = (k, fam, { flip, bump }, front, back, label, backAct = '') => `<div class="tile2 t-${k} fam-${fam}${flip.has(k) ? ' flip' : ''}${bump.has(k) ? ' bump' : ''}" data-act="tileFlip" data-k="${k}" role="button" tabindex="0" aria-label="${esc(label)}" aria-pressed="${flip.has(k)}">
  <span class="tf">${front}</span><span class="tb">${back}${backAct}</span></div>`;
const dots = (n, max = 5) => `<span class="tdots" aria-hidden="true">${Array.from({ length: max }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const kSteps = n => n >= 1000 ? `${(n / 1000).toFixed(1).replace('.0', '')}k` : String(n);

export const tilesStrip = (d, ui) => {
  const out = [];
  // Giornata: XP con l'anello verso la media, chiuse e minuti, la fiamma della streak.
  out.push(tile('xp', 'musica', ui,
    `<span class="ttop"><span class="mono">${t('tl.today')}</span><span class="tfl">${FLAME}<b>${d.streak}</b></span></span>
     <span class="tmid">${ring(d.xp, d.xpAvg)}<b>${d.xp}</b><span class="mono">XP</span></span>
     <span class="tbot mono">${d.closed === 1 ? t('tl.closedOne') : t('tl.closed', { n: d.closed })} · ${d.timerMin}′</span>`,
    `<span class="mono">${t('tl.avg', { n: d.xpAvg })}</span><span class="tweek">${d.week.map(w => `<i class="${w.active ? 'on' : w.future ? 'fu' : ''}"></i>`).join('')}</span><span class="mono">${t('tl.best', { n: d.best })}</span>`,
    `${t('tl.xpLabel', { n: d.xp })}, ${t('tl.streakLabel', { n: d.streak })}`));
  // Meteo: icona e temperatura, massima e minima, pioggia.
  if (d.meteo) {
    const m = d.meteo, k = kind(m.code);
    out.push(tile('me', 'making', ui,
      `<span class="ttop"><span class="mono">Milano</span><span class="tico w-${k}">${W_ICO[k]}</span></span>
       <span class="tmid"><b class="tbig">${m.temp}°</b></span>
       <span class="tbot mono">↑${m.max}° ↓${m.min}°${m.rain != null ? ` · ☂ ${m.rain}%` : ''}</span>`,
      `<span class="mono">${m.rain != null ? t('tl.rain', { n: m.rain }) : ''}</span><span class="mono">${t('tl.meteoAt', { t: new Date(m.at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }) })}</span>`,
      t('tl.meteoLabel', { n: m.temp })));
  }
  // Corpo: ore di sonno, energia a pallini, passi.
  out.push(tile('bo', 'cura', ui,
    `<span class="ttop"><span class="mono">${t('tl.night')}</span><span class="tico mo">${MOON}</span></span>
     <span class="tmid"><b class="tbig">${d.sleepH != null ? `${d.sleepH}h` : '—'}</b></span>
     <span class="tbot">${d.energy != null ? dots(d.energy) : '<span class="mono">—</span>'}<span class="mono">${d.steps != null ? `${kSteps(d.steps)} ${t('tl.stepsW')}` : ''}</span></span>`,
    `<span class="mono">${d.bed && d.wake ? `${t('tl.bed')} ${d.bed} · ${t('tl.wake')} ${d.wake}` : t('tl.noNight')}</span><span class="mono">${d.energy != null ? t('tl.energy', { n: d.energy }) : t('tl.noEnergy')}</span><span class="mono">${d.steps != null ? t('tl.steps', { n: d.steps.toLocaleString('it-IT') }) : t('tl.noSteps')}</span>`,
    t('tl.sleepLabel')));
  // Storyline della settimana, nel colore della sua famiglia: nome, esagoni, prossimo passo.
  if (d.story) {
    out.push(tile('sy', d.story.fam || 'musica', ui,
      `<span class="ttop"><span class="tsn">${esc(d.story.name)}</span><span class="mono">${d.story.done}/${d.story.total}</span></span>
       <span class="tmid">${hexes(d.story.done, d.story.total, 12)}</span>
       <span class="tbot tnx">${esc(d.story.next ? `→ ${d.story.next}` : '')}</span>`,
      `<span class="mono">${t('tl.next')}</span><span class="tnx">${esc(d.story.next || '—')}</span>`,
      d.story.name, d.story.nextId ? `<button class="tgo" data-act="open" data-id="${esc(d.story.nextId)}">${t('sheet.open')}</button>` : ''));
  }
  return `<div class="tiles2">${out.join('')}</div>`;
};
