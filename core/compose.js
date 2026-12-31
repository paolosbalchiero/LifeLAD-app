// Il + e Modifica (tavola 10, A con la matita che apre B, scelta di Pol il 22/12): dalla bozza alle scritture.
// La bozza nasce dalla frase (phrase.js) e Pol la corregge; qui diventa chiusura, tempo, timer, missione nuova o modifica.
import { gameDay } from './dates.js';
import { closeMission, toggleStep, startTimer, newId } from './today.js';
import { closeXp, timerXp, OLD_TO_LAD } from './rules.js';
import { below } from './tree.js';
import { slotOf } from './slots.js';

export const LAD_TO_OLD = Object.fromEntries(Object.entries(OLD_TO_LAD).map(([o, n]) => [n, o]));
const WEIGHT_TYPE = { 1: 'free', 2: 'secondaria', 3: 'storia' };
const TYPE_WEIGHT = { free: 1, secondaria: 2, storia: 3 };
const strip = ({ id, ...data }) => data;

// La bozza vuota, con il contesto dell'ingresso (contatto, giorno, storyline).
export const emptyDraft = (ctx = {}) => ({
  kind: 'new', missionId: null, step: -1, title: '', contact: ctx.contact || null, at: null, mins: null,
  day: ctx.day || null, time: null, event: false, weight: 2, story: ctx.story || '', to: ctx.to || '', people: '', placeId: '', links: [], notes: '', closeToo: false
});

// Dalla lettura della frase alla bozza.
export const draftFromPhrase = (p, ctx = {}) => {
  const d = emptyDraft(ctx);
  const done = p.kind === 'done';
  return {
    ...d,
    kind: p.kind,
    missionId: p.match?.id ?? null,
    step: p.match?.step ?? -1,
    title: p.title,
    contact: p.contact || d.contact,
    at: p.at,
    mins: p.mins ?? (done && !p.match ? 15 : p.kind === 'new' ? (p.event ? 60 : 30) : null),
    day: p.day ?? d.day,
    time: p.time,
    event: !!p.event,
    weight: done || p.kind === 'timer' ? 1 : 2,
    story: p.story || d.story,
    people: (p.people || []).join(', '),
    links: p.links || []
  };
};

// Una missione esistente come bozza di Modifica.
export const draftFromMission = m => ({
  ...emptyDraft(),
  kind: 'edit', missionId: m.id, title: m.title || '', contact: m.contact || null,
  mins: Number(m.mins) || null, event: m.type === 'evento',
  day: m.type === 'evento' ? (m.when || '').slice(0, 10) || null : m.due || null,
  time: m.type === 'evento' ? (m.when || '').slice(11, 16) || null : null,
  plan: m.type === 'evento' ? '' : m.plan || '', planAt: m.type === 'evento' ? '' : m.planAt || '',
  weight: m.weight || TYPE_WEIGHT[m.type] || 2, story: m.story || '', to: m.to || '', people: m.people || '', placeId: m.placeId || '',
  links: (m.links || []).filter(l => l?.u), notes: m.notes || '', steps: (m.steps || []).map(s => ({ ...s }))
});

const newMissionDoc = (d, nowMs) => ({
  title: d.title.trim(), contact: d.contact || 'casa', type: d.event ? 'evento' : WEIGHT_TYPE[d.weight] || 'secondaria',
  energy: 2, mins: Number(d.mins) || (d.event ? 60 : 30), ctx: [], story: d.story || '', people: d.people || '',
  steps: [], notes: d.notes || '', links: d.links || [],
  due: !d.event && d.day ? d.day : '', when: d.event && d.day ? `${d.day}T${d.time || '09:00'}` : '',
  status: 'open', repeat: '', prereqId: '', prereqText: '', boss: false, meta: false, createdAt: nowMs,
  ...(d.placeId ? { placeId: d.placeId } : {}),
  ...(d.to && d.story ? { to: d.to } : {})
});

// XP che la bozza darebbe (per l'anteprima).
export const draftXp = (state, d, nowMs) => {
  const m = d.missionId ? state.missions[d.missionId] : null;
  if (d.kind === 'done') return m ? (d.step >= 0 ? 0 : closeXp(m)) : closeXp(newMissionDoc(d, nowMs));
  if (d.kind === 'time') return timerXp(Number(d.mins) || 0) + (d.closeToo && m ? closeXp(m) : 0);
  if (d.kind === 'new') return closeXp(newMissionDoc(d, nowMs));
  return 0;
};

// Applica le scritture a una copia dello stato, per concatenare più azioni sullo stesso documento.
export const applyW = (state, writes) => {
  const s = { ...state };
  for (const w of writes) {
    s[w.coll] = { ...(s[w.coll] || {}) };
    if (w.op === 'delete') delete s[w.coll][w.id];
    else s[w.coll][w.id] = { ...w.data, id: w.id };
  }
  return s;
};

export const chain = (state, steps) => {
  let s = state;
  let writes = [];
  const undo = { day: null, ids: [], missions: {} };
  let summary = { xp: 0 };
  for (const f of steps) {
    const r = f(s);
    if (!r) return null;
    writes = [...writes.filter(w => !r.writes.some(x => x.coll === w.coll && x.id === w.id)), ...r.writes];
    s = applyW(s, r.writes);
    undo.day ??= r.undo.day;
    undo.ids.push(...(r.undo.ids || []));
    for (const [k, v] of Object.entries(r.undo.missions || {})) if (!(k in undo.missions)) undo.missions[k] = v;
    if (r.undo.docs) undo.docs = [...(undo.docs || []), ...r.undo.docs.filter(d => !undo.docs?.some(x => x.coll === d.coll && x.id === d.id))];
    if (r.undo.timer !== undefined && undo.timer === undefined) undo.timer = r.undo.timer;
    summary = { ...summary, ...r.summary, xp: summary.xp + (r.summary?.xp || 0) };
  }
  return { writes, undo, summary };
};

const createStep = (d, nowMs, rand) => {
  const id = newId('m', nowMs, rand);
  return { id, f: () => ({ writes: [{ coll: 'missions', id, data: newMissionDoc(d, nowMs), message: `Nuova: ${d.title.trim()}` }], undo: { day: null, ids: [], missions: { [id]: null } }, summary: { kind: 'new', id, xp: 0 } }) };
};

const timeStep = (d, at, rand) => s => {
  const m = d.missionId ? s.missions[d.missionId] : null;
  const mins = Math.round(Number(d.mins) || 0);
  if (mins < 1) return null;
  const day = gameDay(at);
  const entry = { id: newId('e', at, rand), t: at, kind: 'time', contact: m?.contact || d.contact || 'casa', xp: timerXp(mins), mins, meta: !!m?.meta, label: `${m ? m.title : d.title.trim()} · ${mins} min` };
  if (m) entry.missionId = m.id;
  const prev = s.log?.[day];
  const data = { ...(prev ? strip(prev) : {}), entries: [...(prev?.entries || []), entry].sort((a, b) => a.t - b.t) };
  return { writes: [{ coll: 'log', id: day, data, message: `Tempo: ${entry.label}` }], undo: { day, ids: [entry.id], missions: {} }, summary: { kind: 'time', mins, xp: entry.xp } };
};

// La bozza del + diventa scritture. Restituisce { writes, undo, summary } come le altre azioni, o null.
export const applyDraft = (state, d, nowMs, rand) => {
  const at = d.at ?? nowMs;
  const title = (d.title || '').trim();
  const m = d.missionId ? state.missions[d.missionId] : null;
  let r = null;
  if (d.kind === 'done') {
    if (m && d.step >= 0) r = chain(state, [s => toggleStep(s, m.id, d.step, at, rand)]);
    else if (m) r = chain(state, [s => closeMission(s, m.id, at, { rand, anyway: true })]);
    else if (title) { const c = createStep(d, at, rand); r = chain(state, [c.f, s => closeMission(s, c.id, at, { rand, anyway: true })]); if (r) r.summary.id = c.id; }
    if (r) r.summary = { ...r.summary, kind: d.step >= 0 && m ? 'step' : 'close', closedId: d.step >= 0 ? null : (m?.id ?? r.summary.id) };
  } else if (d.kind === 'time') {
    if (!m && !title) return null;
    const steps = [timeStep(d, at, rand)];
    if (m && d.closeToo) steps.push(s => closeMission(s, m.id, at + 1000, { rand, anyway: true }));
    r = chain(state, steps);
    if (r) r.summary = { ...r.summary, kind: d.closeToo && m ? 'close' : 'time', mins: Math.round(Number(d.mins) || 0), closedId: d.closeToo && m ? m.id : null };
  } else if (d.kind === 'timer') {
    if (m) r = chain(state, [s => startTimer(s, m.id, nowMs, rand)]);
    else if (title) { const c = createStep(d, nowMs, rand); r = chain(state, [c.f, s => startTimer(s, c.id, nowMs, rand)]); }
    if (r) r.summary = { ...r.summary, kind: 'start' };
  } else if (d.kind === 'new' && title) {
    const c = createStep(d, nowMs, rand);
    r = chain(state, [c.f]);
  }
  if (r) r.summary.title = m?.title || title;
  return r;
};

// Modifica di una missione dalla scheda: i campi della bozza tornano nel formato dei dati.
export const updateMission = (state, id, d) => {
  const m = state.missions[id];
  if (!m || !(d.title || '').trim()) return null;
  const type = d.event ? 'evento' : m.type === 'evento' || TYPE_WEIGHT[m.type] !== d.weight ? WEIGHT_TYPE[d.weight] || m.type : m.type;
  const data = {
    ...strip(m), title: d.title.trim(), contact: d.contact || m.contact, type, mins: Number(d.mins) || 0,
    due: !d.event && d.day ? d.day : '', when: d.event && d.day ? `${d.day}T${d.time || '09:00'}` : '',
    story: d.story || '', people: d.people || '', notes: d.notes || '', links: d.links || [],
    steps: (d.steps || m.steps || []).filter(s => (s.t || '').trim()).map(s => ({ ...s, t: s.t.trim() }))
  };
  // Data cambiata a mano: il giorno messo prima con Sposta non vale più.
  const planned = 'plan' in d && !d.event && ((d.plan || '') !== (m.plan || '') || (d.planAt || '') !== (m.planAt || ''));
  if (planned) Object.assign(data, { plan: d.plan || '', planAt: d.plan ? d.planAt || '' : '' });
  else if (m.plan && (d.event || (data.due || '') !== (m.due || ''))) Object.assign(data, { plan: '', planAt: '' });
  if ((d.placeId ?? m.placeId ?? '') !== (m.placeId || '')) data.placeId = d.placeId;
  if ('weight' in m) data.weight = d.event ? 'E' : d.weight;
  // Porta a (albero, 26/12): solo una missione della stessa storyline, mai sé stessa né uno dei suoi rami.
  const to = d.to ?? m.to ?? '';
  const ok = to && state.missions[to] && to !== id && state.missions[to].story === data.story && !below(state.missions, id).has(to);
  if (ok) data.to = to; else delete data.to;
  return { writes: [{ coll: 'missions', id, data, message: `Modificata: ${data.title}` }], undo: { day: null, ids: [], missions: { [id]: strip(m) } }, summary: { kind: 'edit', title: data.title } };
};

// Il pezzo di tempo che la bozza occuperebbe, per dire subito a cosa si sovrappone; null se non ha un'ora.
export const draftSlot = d => slotOf({
  id: d.missionId, title: d.title, status: 'open', type: d.event ? 'evento' : 'secondaria', mins: d.mins,
  when: d.event && d.day ? `${d.day}T${d.time || '09:00'}` : '', plan: d.event ? '' : d.plan, planAt: d.planAt
});

export const draftLadContact = d => d.contact ? (OLD_TO_LAD[d.contact] || d.contact) : null;
