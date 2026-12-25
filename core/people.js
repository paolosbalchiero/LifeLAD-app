// Persone (review con Pol del 24/12/2026, docs/design.md "Review dell'app"): ogni nome, ovunque compaia, porta
// alla scheda della persona. Le schede di `network` hanno nome, nome completo e altri nomi (`aka`); chi compare
// senza scheda ne ha una automatica, costruita dai dati. Le connessioni si deducono dalle missioni insieme, più i
// legami scritti da Claude (`links: [{ who, how }]`).
import { splitNames } from './planner.js';
import { isDone } from './missions.js';
import { missionContact } from './rules.js';
import { flattenLog } from './progress.js';
import { gameDay } from './dates.js';
import { linkGroup } from './hive.js';

const norm = s => String(s || '').trim().toLowerCase();
export const autoKey = name => `n:${norm(name)}`;

export const peopleIndex = (network = {}, missions = {}) => {
  const people = new Map(), alias = new Map();
  for (const [id, p] of Object.entries(network)) {
    if (!p?.name) continue;
    people.set(id, {
      key: id, name: p.name, kind: p.kind || 'persona', role: p.role || '', closeness: Number(p.closeness) || null,
      notes: p.notes || '', fullName: p.fullName || '', aka: Array.isArray(p.aka) ? p.aka : [],
      areas: Array.isArray(p.contacts) ? p.contacts : [], links: Array.isArray(p.links) ? p.links : [], group: p.group || '', card: true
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

// "Spesso con" solo quando c'è un trend vero (Pol, 24/12): si contano i giorni diversi in cui le cose insieme sono
// successe davvero, non le missioni in comune. Servono almeno 3 giorni e almeno la metà di chi compare di più;
// se sono tanti e tutti uguali non spicca nessuno, quindi niente. I legami di famiglia stanno già nell'alveare.
export const OFTEN_DAYS = 3, OFTEN_MAX = 4;
const dayTogether = m => m.dropped || !m.doneAt ? null : m.type === 'evento' && m.when ? m.when.slice(0, 10) : gameDay(m.doneAt);
const oftenWith = (key, mids, byMission, missions) => {
  const days = {};
  for (const id of mids) {
    const day = missions[id] && dayTogether(missions[id]);
    if (day) for (const k of byMission[id]) if (k !== key) (days[k] ??= new Set()).add(day);
  }
  const all = Object.entries(days).map(([k, s]) => ({ key: k, n: s.size })).sort((a, b) => b.n - a.n || a.key.localeCompare(b.key));
  const top = all[0]?.n || 0, out = all.filter(o => o.n >= OFTEN_DAYS && o.n >= top / 2);
  return out.length > OFTEN_MAX && out.at(-1).n === top ? [] : out.slice(0, OFTEN_MAX);
};

// Storico: missioni chiuse, dalla più recente. Un impegno vale il giorno in cui era, non quando è stato segnato.
const doneDay = m => m.type === 'evento' && m.when ? m.when.slice(0, 10) : gameDay(m.doneAt);
export const pastOf = (list, nowMs) => list.filter(m => m.doneAt && m.doneAt <= nowMs && !m.dropped)
  .map(m => ({ id: m.id, day: doneDay(m), t: m.doneAt })).sort((a, b) => b.day.localeCompare(a.day) || b.t - a.t).map(({ id, day }) => ({ id, day }));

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
  const family = new Set(person.links.map(l => idx.find(l.who)).filter(Boolean));
  const often = oftenWith(key, mids, idx.byMission, missions).filter(o => !family.has(o.key)).map(o => ({ ...o, name: idx.people.get(o.key).name }));
  const areaCount = {};
  for (const m of ms) { const c = missionContact(m); if (c) areaCount[c] = (areaCount[c] || 0) + 1; }
  for (const c of person.areas) if (!(c in areaCount)) areaCount[c] = 0;
  const areas = Object.entries(areaCount).sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const links = person.links.filter(l => l?.who && l?.how).map(l => ({ key: idx.resolve(l.who), name: idx.people.get(idx.resolve(l.who)).name, how: l.how }));
  // Posti in comune: dove la scheda del posto la nomina, o dove stanno le missioni insieme.
  const placeIds = new Set(ms.map(m => m.placeId).filter(id => places[id]));
  for (const [id, pl] of Object.entries(places)) if (splitNames(pl.people).some(n => idx.resolve(n) === key)) placeIds.add(id);
  const placeList = [...placeIds].map(id => ({ id, name: places[id].name }));
  return { ...person, places: placeList, past: pastOf(ms, nowMs), open, events, stories: Object.entries(stories).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).map(([s]) => s), last, often, areas, links, total: mids.length };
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

// Gruppi dell'elenco (grill-me del 24/12, docs/design.md "Gruppi di persone"): ognuno sta in uno solo, il più personale.
export const PEOPLE_GROUPS = ['famiglia', 'amici', 'musica', 'lavoro'];
const groupOf = p => PEOPLE_GROUPS.includes(p.group) ? p.group
  : p.links.some(l => linkGroup(l.how) !== 'other') ? 'famiglia'
  : p.kind === 'org' ? 'lavoro'
  : p.areas.includes('persone') || p.areas.includes('casa') ? 'amici'
  : p.areas.includes('studio') || p.areas.includes('live') ? 'musica'
  : p.areas.includes('lavoro') ? 'lavoro' : 'amici';

// Ogni gruppo ha le sue righe: una sola per amici, musica e lavoro; un nucleo per riga in famiglia (chi è legato come
// coppia, genitore o figlio), prima il nucleo con la persona più vicina, poi i più numerosi; in testa chi ha figli.
export const peopleGroups = (state, day) => {
  const idx = peopleIndex(state.network, state.missions), list = peopleList(state, day).filter(p => p.card);
  return PEOPLE_GROUPS.map(id => {
    const mine = list.filter(p => groupOf(idx.people.get(p.key)) === id);
    if (id !== 'famiglia') return { id, n: mine.length, rows: [mine] };
    const root = new Map(mine.map(p => [p.key, p.key])), top = k => { while (root.get(k) !== k) k = root.get(k); return k; };
    const parents = new Set();
    for (const p of mine) for (const l of idx.people.get(p.key).links) {
      const g = linkGroup(l.how), other = idx.find(l.who);
      if (!root.has(other) || !['partner', 'parent', 'child'].includes(g)) continue;
      root.set(top(p.key), top(other));
      if (g === 'child') parents.add(p.key);
      if (g === 'parent') parents.add(other);
    }
    const rows = Object.values(mine.reduce((a, p) => ((a[top(p.key)] ??= []).push(p), a), {}));
    const near = r => Math.min(...r.map(p => p.closeness ?? 9));
    rows.sort((a, b) => near(a) - near(b) || b.length - a.length || a[0].name.localeCompare(b[0].name));
    // Chi è da solo sta con gli altri da soli, in un'unica riga in fondo.
    const alone = rows.filter(r => r.length === 1).flat(), many = rows.filter(r => r.length > 1);
    return { id, n: mine.length, rows: [...many, ...(alone.length ? [alone] : [])].map(r => [...r].sort((a, b) => parents.has(b.key) - parents.has(a.key))) };
  }).filter(g => g.n);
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
  return { people, done, last, past: pastOf(here, nowMs) };
};
