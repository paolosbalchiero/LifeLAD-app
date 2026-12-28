// Mappa (tavola 8, B "Le tue strade" con "Da fare fuori" di A): calcoli puri, senza disegno.
// Proiezione uguale a dashbored: km da (9.19, LAT0), x verso est, y verso sud.
import { isDone, isBlocked, restsToday } from './missions.js';
import { distanceKm, walkMinutes, splitNames } from './planner.js';
import { OLD_TO_LAD, missionContact } from './rules.js';
import { wanted } from './wanted.js';

export const LAT0 = 45.4642;
const KX = Math.cos(LAT0 * Math.PI / 180);
import { haloCenter, HALO_KM } from './scoperte.js';
export const project = (lon, lat) => [(lon - 9.19) * KX * 111.32, (LAT0 - lat) * 110.57];
export const unproject = ([x, y]) => ({ lon: 9.19 + x / (KX * 111.32), lat: LAT0 - y / 110.57 });

const bbox = f => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < f.length; i += 2) {
    if (f[i] < x0) x0 = f[i];
    if (f[i] > x1) x1 = f[i];
    if (f[i + 1] < y0) y0 = f[i + 1];
    if (f[i + 1] > y1) y1 = f[i + 1];
  }
  return [x0, y0, x1, y1];
};

// streets.json (OpenStreetMap): per ogni strato [nome, delta in 1e-5 gradi da st.o]; 's' = fermate [nome, X, Y].
export const prepStreets = st => {
  const [L0, A0] = st.o;
  const out = { s: [] };
  for (const [k, arr] of Object.entries(st.L)) {
    if (k === 's') { out.s = arr.map(([n, X, Y]) => ({ n, p: project(L0 + X / 1e5, A0 + Y / 1e5) })); continue; }
    out[k] = arr.map(([n, d]) => {
      const f = new Float32Array(d.length);
      let X = 0, Y = 0;
      for (let i = 0; i < d.length; i += 2) {
        X += d[i]; Y += d[i + 1];
        const q = project(L0 + X / 1e5, A0 + Y / 1e5);
        f[i] = q[0]; f[i + 1] = q[1];
      }
      return { n, f, b: bbox(f) };
    }).filter(o => o.f.length > 2);
  }
  return out;
};

// map.json: quartieri del Comune di Milano, anelli di [lon, lat].
export const prepQuarters = mp => (mp.q || []).map(q => {
  const rings = q.r.map(r => { const f = new Float32Array(r.length * 2); r.forEach(([lo, la], i) => { const p = project(lo, la); f[2 * i] = p[0]; f[2 * i + 1] = p[1]; }); return f; });
  let sx = 0, sy = 0, n = 0;
  const r0 = rings[0] || new Float32Array();
  for (let i = 0; i < r0.length; i += 2) { sx += r0[i]; sy += r0[i + 1]; n++; }
  return { n: q.n, rings, b: bbox(rings.flatMap(r => [...r])), c: n ? [sx / n, sy / n] : [0, 0] };
}).filter(q => q.rings.length);

const inRing = (x, y, f) => {
  let c = false;
  for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) {
    const xi = f[i], yi = f[i + 1], xj = f[j], yj = f[j + 1];
    if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const inQuarter = (q, [x, y]) => x >= q.b[0] && x <= q.b[2] && y >= q.b[1] && y <= q.b[3] && q.rings.some(r => inRing(x, y, r));
export const quarterAt = (quarters, pt) => quarters.find(q => inQuarter(q, pt)) || null;

// tracks.json (Salute di Apple, personale): { giorno: [{t, a, min, km, p:[[lat, lon]…]}] }.
// Contano le camminate e le corse fatte per lo più dentro la mappa (Milano e dintorni, da lifelad-v63).
const WALK = ['Walking', 'Running'], RIDE = ['Cycling'];
export const MAP_AREA = { s: 45.36, w: 8.98, n: 45.63, e: 9.42 };
export const inMilan = ([la, lo]) => la > MAP_AREA.s && la < MAP_AREA.n && lo > MAP_AREA.w && lo < MAP_AREA.e;
const milanTracks = (tracks, kinds) => {
  const out = [];
  for (const [d, list] of Object.entries(tracks || {})) {
    for (const w of list || []) {
      const p = w.p || [];
      if (!kinds.includes(w.t) || p.length < 2 || p.filter(inMilan).length <= p.length / 2) continue;
      const f = new Float32Array(p.length * 2);
      p.forEach(([la, lo], i) => { const q = project(lo, la); f[2 * i] = q[0]; f[2 * i + 1] = q[1]; });
      out.push({ d, a: w.a || '', km: Number(w.km) || 0, min: Number(w.min) || 0, f, b: bbox(f) });
    }
  }
  return out.sort((a, b) => (a.d + a.a).localeCompare(b.d + b.a));
};
export const milanWalks = tracks => milanTracks(tracks, WALK);
export const milanRides = tracks => milanTracks(tracks, RIDE);

// Quartieri attraversati: un punto ogni 4 basta (i punti di Salute sono fitti).
// `gone`: quartieri dove Pol è andato chiudendo la loro missione, prima che arrivi la camminata.
export const exploration = (walks, quarters, home, gone = []) => {
  const touched = new Set(), byDay = {};
  const mark = (n, d) => { touched.add(n); (byDay[n] ??= new Set()).add(d); };
  for (const w of walks) {
    let last = null;
    for (let i = 0; i < w.f.length; i += 8) {
      const pt = [w.f[i], w.f[i + 1]];
      if (last && inQuarter(last, pt)) continue; // stesso quartiere del punto prima
      const q = quarterAt(quarters, pt);
      if (q) { mark(q.n, w.d); last = q; }
    }
  }
  for (const n of gone) if (quarters.some(q => q.n === n)) { touched.add(n); byDay[n] ??= new Set([n]); }
  const hp = home ? project(home.lon, home.lat) : [0, 0];
  const unexplored = quarters.filter(q => !touched.has(q.n))
    .map(q => { const km = Math.hypot(q.c[0] - hp[0], q.c[1] - hp[1]); return { n: q.n, c: q.c, km, min: walkMinutes(km) }; })
    .sort((a, b) => a.km - b.km);
  return {
    touched, visits: Object.fromEntries(Object.entries(byDay).map(([n, s]) => [n, s.size])), total: quarters.length, unexplored,
    km: walks.reduce((s, w) => s + w.km, 0),
    days: new Set(walks.map(w => w.d)).size,
    since: walks[0]?.d || null
  };
};

// Tipi di posto (come dashbored): gruppo per i filtri e nome del tipo.
export const PLACE_TYPES = {
  home: { g: '', label: 'home' },
  persona: { g: 'persone', label: 'persona' }, studio: { g: 'persone', label: 'studio' },
  'spesa-grande': { g: 'spesa', label: 'spesaGrande' }, 'spesa-rapida': { g: 'spesa', label: 'spesaRapida' },
  palestra: { g: 'palestra', label: 'palestra' }, ristorante: { g: 'ristoranti', label: 'ristorante' },
  panificio: { g: 'ristoranti', label: 'panificio' }, tgtg: { g: 'tgtg', label: 'tgtg' },
  biliardo: { g: 'svago', label: 'biliardo' }, lavoro: { g: 'lavoro', label: 'lavoro' }
};
export const PLACE_GROUPS = ['persone', 'spesa', 'palestra', 'ristoranti', 'tgtg', 'lavoro', 'svago'];
export const placeType = p => p?.home ? PLACE_TYPES.home : p?.tgtg ? PLACE_TYPES.tgtg : PLACE_TYPES[p?.kind] || PLACE_TYPES.persona;
export const placeContact = p => OLD_TO_LAD[p.contact] || p.contact || 'casa';
export const homeOf = places => Object.values(places || {}).find(p => p.home && p.lat) || null;

// Missioni legate a un posto: con placeId, oppure con una delle persone del posto.
export const placeMissions = (place, missions, day) => {
  const ppl = splitNames(place.people).map(n => n.toLowerCase());
  return Object.values(missions).filter(m => !isDone(m, day) && (m.placeId === place.id
    || (ppl.length && splitNames(m.people).some(n => ppl.includes(n.toLowerCase())))))
    .sort((a, b) => (a.placeId === place.id ? 0 : 1) - (b.placeId === place.id ? 0 : 1) || (a.due || '9').localeCompare(b.due || '9'))
    .map(m => m.id);
};

// Puntini: posti (filtrati per gruppo), missioni aperte con coordinate o posto, Scoperte.
export const mapPins = ({ places, missions, disc, catalog = [] }, day, nowMs, show = {}) => {
  const on = k => show[k] !== false;
  const out = [];
  for (const p of Object.values(places || {})) {
    if (!p.lat || !p.lon) continue;
    const ty = placeType(p);
    if (!p.home && !on(ty.g)) continue;
    out.push({ k: 'p', id: p.id, xy: project(p.lon, p.lat), c: placeContact(p), home: !!p.home, g: p.home ? '' : ty.g });
  }
  if (on('m')) {
    for (const m of Object.values(missions || {})) {
      if (isDone(m, day)) continue;
      const at = m.lat && m.lon ? m : null;
      if (!at || (m.placeId && places?.[m.placeId])) continue;
      out.push({ k: 'm', id: m.id, xy: project(at.lon, at.lat), c: missionContact(m), blocked: isBlocked(m, missions, nowMs) });
    }
  }
  if (on('d')) for (const d of Object.values(disc || {})) if (d.lat && d.lon) out.push({ k: 'd', id: d.id, xy: project(d.lon, d.lat), todo: !!d.todo });
  // Scoperte di Milano ancora da trovare: solo l'alone sulla zona (core/scoperte.js).
  if (on('d')) for (const it of catalog) if (!disc?.[`c-${it.id}`] && it.lat != null) out.push({ k: 'c', id: it.id, xy: haloCenter(it), halo: HALO_KM });
  return out.sort((a, b) => !!a.home - !!b.home);
};

// Da fare fuori: missioni aperte segnate "fuori" o con un posto che non è casa (non le session, che si fissano, né gli eventi, che stanno in Agenda); prima le ricercate e le scadenze.
export const outsideMissions = ({ missions, log, places = {} }, day, nowMs) => {
  const w = new Set(wanted(missions, Object.values(log || {}).flatMap(d => d.entries || []), day).missions);
  return Object.values(missions).filter(m => !isDone(m, day) && !restsToday(m, day) && m.type !== 'evento' && ((m.ctx || []).includes('fuori') || (places[m.placeId] && !places[m.placeId].home && !(m.ctx || []).includes('session'))))
    .map(m => ({ m, bl: isBlocked(m, missions, nowMs) }))
    .sort((a, b) => a.bl - b.bl || w.has(b.m.id) - w.has(a.m.id) || (a.m.due || '9').localeCompare(b.m.due || '9') || (a.m.createdAt || 0) - (b.m.createdAt || 0))
    .map(o => o.m.id);
};

// Collegamenti esterni del posto, aperti solo se Pol li tocca (come dashbored).
// Link alle mappe, sempre uguali (Pol, 25/12): gli indirizzi unificati di Apple, che nell'UE il telefono passa all'app
// di navigazione predefinita. developer.apple.com/documentation/mapkit/unified-map-urls
export const mapsPlace = ({ lat, lon }, name = '') => `https://maps.apple.com/place?coordinate=${lat},${lon}${name ? `&name=${encodeURIComponent(name)}` : ''}`;
export const mapsDir = ({ lat, lon }, mode = 'walking') => `https://maps.apple.com/directions?destination=${lat},${lon}&mode=${mode}`;
export const mapsSearch = text => `https://maps.apple.com/search?query=${encodeURIComponent(text)}`;
// Il posto di una missione nella scheda (Pol, 27/12/2026: cercare il nome su Mappe porta nel posto sbagliato).
// In ordine: il posto salvato (scheda con le coordinate), le coordinate della missione, un posto salvato con lo
// stesso nome, l'indirizzo scritto nel testo. Col solo nome niente ricerca: { id: null, u: null } (si sceglie da Dove).
const STREET = /\b(via|viale|corso|piazza|piazzale|largo|vicolo|ripa|strada|alzaia|bastioni|galleria)\b|\bcontr(?:à|a'|ada)(?=\s)/i;
const norm = v => String(v || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
export const missionPlace = (m, places = {}) => {
  if (m.placeId && places[m.placeId]) return { id: m.placeId, u: null };
  const text = String(m.place || '').trim();
  if (Number.isFinite(Number(m.lat)) && Number.isFinite(Number(m.lon)) && m.lat != null && m.lon != null && m.lat !== '') return { id: null, u: mapsPlace({ lat: m.lat, lon: m.lon }, text) };
  if (!text) return null;
  const head = norm(text.split(',')[0]);
  const same = Object.entries(places).find(([, p]) => p?.lat != null && head && [p.name, p.branch ? `${p.name} ${p.branch}` : ''].some(n => n && norm(n) === head));
  if (same) return { id: same[0], u: null };
  const addr = text.split(',').slice(1).join(',').trim();
  if (addr && STREET.test(addr) && /\d/.test(addr)) return { id: null, u: mapsSearch(addr) };
  if (STREET.test(text) && /\d/.test(text)) return { id: null, u: mapsSearch(text) };
  return { id: null, u: null };
};
export const placeLinks = p => {
  const out = [];
  if (!p.lat || !p.lon) return out;
  if (!p.home) out.push({ k: 'dir', u: mapsDir(p) });
  out.push({ k: 'maps', u: mapsPlace(p, p.name) });
  return out;
};

export const fromHome = (home, p) => {
  if (!home || !p?.lat || p.home) return null;
  const km = distanceKm(home, p);
  return { km, min: walkMinutes(km) };
};
