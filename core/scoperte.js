// Scoperte di Milano (grill-me con Pol del 24/12/2026, docs/design.md "Scoperte di Milano").
// Il catalogo sta nel repository privato (scoperte/catalogo.json); quello che si scopre va in `disc` del repository privato.
// Si scopre essendoci davvero: a meno di 60 m, con la posizione del telefono (resta sul dispositivo).
// Prima di arrivarci la mappa mostra solo un alone sulla zona e l'indizio.
import { project } from './map.js';
import { distanceKm } from './planner.js';
import { gameDay } from './dates.js';
import { newId } from './today.js';

export const FOUND_M = 60;      // raggio della scoperta
export const MAX_ACC_M = 80;    // posizione troppo imprecisa: non conta
export const HALO_KM = 0.15;    // raggio dell'alone sulla mappa
export const DISC_XP = 10;      // regole §5

export const discId = item => `c-${item.id}`;
export const isFound = (item, disc = {}) => !!disc[discId(item)];

// Centro dell'alone spostato in modo fisso (dall'id) fino a 80 m: la zona, non il punto.
const seed = s => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
export const haloCenter = item => {
  const h = seed(item.id), ang = ((h >>> 0) % 360) * Math.PI / 180, r = 0.04 + ((h >>> 8) % 40) / 1000;
  const [x, y] = project(item.lon, item.lat);
  return [x + Math.cos(ang) * r, y + Math.sin(ang) * r];
};

// La più vicina non ancora scoperta entro il raggio, se la posizione è abbastanza precisa.
export const nearbyFind = (catalog = [], disc = {}, pos) => {
  if (!pos || !(pos.accuracy <= MAX_ACC_M)) return null;
  let best = null, bd = Infinity;
  for (const it of catalog) {
    if (isFound(it, disc) || it.lat == null) continue;
    const m = distanceKm({ lat: pos.lat, lon: pos.lon }, { lat: it.lat, lon: it.lon }) * 1000;
    if (m <= FOUND_M && m < bd) { best = it; bd = m; }
  }
  return best;
};

// Le scritture: la scoperta in `disc` e la voce del registro (+10 XP, contatto Salute come le scoperte camminando).
export const discoverWrites = (state, item, nowMs, rand, photo = null) => {
  const day = gameDay(nowMs);
  const prev = state.log?.[day];
  const entry = { id: newId('e', nowMs, rand), t: nowMs, kind: 'bonus', tag: 'disc', contact: 'salute', xp: DISC_XP, label: `Scoperta: ${item.title}` };
  const { id: _id, ...prevData } = prev || {};
  return {
    writes: [
      { coll: 'disc', id: discId(item), data: { kind: item.cat, title: item.title, place: item.addr, lat: item.lat, lon: item.lon, t: nowMs, cat: item.id, q: item.q || '', note: item.story || '', src: item.src || '', from: 'catalogo', ...(photo ? { photo } : {}) }, message: `Scoperta: ${item.title}` },
      { coll: 'log', id: day, data: { ...prevData, entries: [...(prev?.entries || []), entry] }, message: `Scoperta: ${item.title} +${DISC_XP} XP` }
    ],
    entry
  };
};

// Quartieri da completare: quante scoperte ha ogni quartiere e quante ne hai trovate.
export const quarterProgress = (catalog = [], disc = {}) => {
  const by = {};
  for (const it of catalog) {
    const q = it.q || '—';
    by[q] ??= { n: q, total: 0, found: 0 };
    by[q].total += 1;
    if (isFound(it, disc)) by[q].found += 1;
  }
  return Object.values(by).sort((a, b) => b.found / b.total - a.found / a.total || b.total - a.total || a.n.localeCompare(b.n));
};
