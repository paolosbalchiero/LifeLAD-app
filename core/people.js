// Persone (review con Pol del 24/12/2026, docs/design.md "Review dell'app"): ogni nome, ovunque compaia, porta
// alla scheda della persona. Le schede di `network` hanno nome, nome completo e altri nomi (`aka`); chi compare
// senza scheda ne ha una automatica, costruita dai dati. Le connessioni si deducono dalle missioni insieme, più i
// legami scritti da Claude (`links: [{ who, how }]`).
import { splitNames } from './planner.js';
import { isDone } from './missions.js';
import { missionContact } from './rules.js';
import { flattenLog } from './progress.js';

const norm = s => String(s || '').trim().toLowerCase();
export const autoKey = name => `n:${norm(name)}`;

export const peopleIndex = (network = {}, missions = {}) => {
  const people = new Map(), alias = new Map();
  for (const [id, p] of Object.entries(network)) {
    if (!p?.name) continue;
    people.set(id, {
      key: id, name: p.name, kind: p.kind || 'persona', role: p.role || '', closeness: Number(p.closeness) || null,
      notes: p.notes || '', fullName: p.fullName || '', aka: Array.isArray(p.aka) ? p.aka : [],
      areas: Array.isArray(p.contacts) ? p.contacts : [], links: Array.isArray(p.links) ? p.links : [], card: true
    });
    for (const n of [p.name, p.fullName, ...(Array.isArray(p.aka) ? p.aka : [])]) if (n) alias.set(norm(n), id);
  }
  const find = name => alias.get(norm(name)) ?? null;
  const resolve = name => {
    const hit = find(name);
    if (hit) return hit;
    const key = autoKey(name);
    if (!people.has(key)) {
      people.set(key, { key, name: String(name).trim(), kind: 'persona', role: '', closeness: null, notes: '', fullName: '', aka: [], areas: [], links: [], card: false });
      alias.set(norm(name), key);
    }
    return key;
  };
  const byMission = {};
  for (const m of Object.values(missions)) {
    const keys = [...new Set(splitNames(m.people).map(resolve))];
    if (keys.length) byMission[m.id] = keys;
  }
  return { people, find, resolve, byMission };
};

const nowLocal = nowMs => {
  const d = new Date(nowMs);
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
};

// La scheda: chi è, aperte insieme, impegni in arrivo, storyline in comune, ultima volta insieme, spesso con, aree, legami.
export const personCard = (key, { missions = {}, log = {}, network = {}, places = {} }, nowMs, day) => {
  const idx = peopleIndex(network, missions);
  const person = idx.people.get(key);
  if (!person) return null;
  const mids = Object.keys(idx.byMission).filter(id => idx.byMission[id].includes(key));
  const ms = mids.map(id => missions[id]).filter(Boolean);
  const open = ms.filter(m => m.type !== 'evento' && !isDone(m, day))
    .sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999') || String(a.title).localeCompare(String(b.title)))
    .map(m => m.id);
  const now = nowLocal(nowMs);
  const events = ms.filter(m => m.type === 'evento' && m.when && m.when >= now.slice(0, 10) && !isDone(m, day))
    .sort((a, b) => a.when.localeCompare(b.when)).map(m => m.id);
  const stories = {};
  for (const m of ms) if (m.story) stories[m.story] = (stories[m.story] || 0) + 1;
  // Ultima volta insieme: l'ultima voce del registro su una missione con questa persona, o l'ultima chiusura.
  let last = null;
  const mine = new Set(mids);
  for (const e of flattenLog(log)) if (e.missionId && mine.has(e.missionId) && e.t <= nowMs && (!last || e.t > last.t)) last = { t: e.t, missionId: e.missionId };
  for (const m of ms) if (m.doneAt && m.doneAt <= nowMs && (!last || m.doneAt > last.t)) last = { t: m.doneAt, missionId: m.id };
  const withCount = {};
  for (const id of mids) for (const k of idx.byMission[id]) if (k !== key) withCount[k] = (withCount[k] || 0) + 1;
  const often = Object.entries(withCount).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])).slice(0, 6)
    .map(([k, n]) => ({ key: k, name: idx.people.get(k).name, n }));
  const areaCount = {};
  for (const m of ms) { const c = missionContact(m); if (c) areaCount[c] = (areaCount[c] || 0) + 1; }
  for (const c of person.areas) if (!(c in areaCount)) areaCount[c] = 0;
  const areas = Object.entries(areaCount).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const links = person.links.filter(l => l?.who && l?.how).map(l => ({ key: idx.resolve(l.who), name: idx.people.get(idx.resolve(l.who)).name, how: l.how }));
  // Posti in comune: dove la scheda del posto la nomina, o dove stanno le missioni insieme.
  const placeIds = new Set(ms.map(m => m.placeId).filter(id => places[id]));
  for (const [id, pl] of Object.entries(places)) if (splitNames(pl.people).some(n => idx.resolve(n) === key)) placeIds.add(id);
  const placeList = [...placeIds].map(id => ({ id, name: places[id].name }));
  return { ...person, places: placeList, open, events, stories: Object.entries(stories).sort((a, b) => b[1] - a[1]).map(([s]) => s), last, often, areas, links, total: mids.length };
};

// L'elenco per Missioni e la cerchia per il Personaggio: persone e organizzazioni (non i luoghi), con le cose aperte.
export const peopleList = ({ missions = {}, network = {} }, day) => {
  const idx = peopleIndex(network, missions);
  const open = {}, total = {};
  for (const [id, keys] of Object.entries(idx.byMission)) {
    const m = missions[id];
    for (const k of keys) {
      total[k] = (total[k] || 0) + 1;
      if (m.type !== 'evento' && !isDone(m, day)) open[k] = (open[k] || 0) + 1;
    }
  }
  return [...idx.people.values()].filter(p => p.kind !== 'luogo')
    .map(p => ({ key: p.key, name: p.name, kind: p.kind, closeness: p.closeness, card: p.card, open: open[p.key] || 0, total: total[p.key] || 0 }))
    .sort((a, b) => (a.closeness ?? 9) - (b.closeness ?? 9) || b.open - a.open || b.total - a.total || a.name.localeCompare(b.name));
};

// Scheda del posto (review del 24/12): chi ci vedi (le persone della scheda e delle missioni lì), cosa ci hai fatto
// (missioni chiuse lì, la più recente prima) e l'ultima volta.
export const placeStory = (place, { missions = {}, log = {}, network = {} }, nowMs) => {
  const idx = peopleIndex(network, missions);
  const here = Object.values(missions).filter(m => m.placeId === place.id);
  const keys = new Set(splitNames(place.people).map(idx.resolve));
  for (const m of here) for (const k of idx.byMission[m.id] || []) keys.add(k);
  const people = [...keys].map(k => ({ key: k, name: idx.people.get(k).name }));
  const done = here.filter(m => m.doneAt && m.doneAt <= nowMs).sort((a, b) => b.doneAt - a.doneAt).map(m => m.id);
  let last = done.length ? { t: missions[done[0]].doneAt, missionId: done[0] } : null;
  const ids = new Set(here.map(m => m.id));
  for (const e of flattenLog(log)) if (e.missionId && ids.has(e.missionId) && e.t <= nowMs && (!last || e.t > last.t)) last = { t: e.t, missionId: e.missionId };
  return { people, done, last };
};
