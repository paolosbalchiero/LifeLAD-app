// La scheda missione (docs/design.md, tavola 5 D): cosa mostrare e le azioni che non stanno in Oggi.
import { uncooked } from './cook.js';
import { gcalOf } from './calsync.js';
import { gameDay } from './dates.js';
import { newId } from './today.js';
import { isBlocked, isDone, isWaiting, restsToday, unlockAt, chunkOf, unmarkRepeat } from './missions.js';
import { isLater } from './phase.js';
import { needNow } from './next.js';
import { linker, splitNames, RULES } from './planner.js';
import { closeXp, estimate } from './rules.js';
import { comboXp } from './xp.js';
import { wanted } from './wanted.js';
import { flattenLog } from './progress.js';
import { orderStory } from './story.js';
import { openKids, kidsOf, tappaCloses } from './tree.js';

const strip = ({ id, ...data }) => data;

// Perché è bloccata, come in dashbored (blockedBy): prima un'altra missione, un'ora, o un testo da confermare.
export const blockReason = (m, missions, nowMs) => {
  const p = m.prereqId && missions[m.prereqId];
  if (p && p.status !== 'done') return { kind: 'prereq', id: p.id, title: p.title };
  const k = openKids(missions, m.id)[0];
  if (k) return { kind: 'prereq', id: k.id, title: k.short || k.title };
  if (m.tappa) return { kind: 'tappa' };
  const at = unlockAt(m, missions);
  if (at > nowMs) return { kind: 'time', at };
  if (m.prereqText && !m.unlocked) return { kind: 'text', text: m.prereqText };
  return null;
};

export const storyOf = (missions, m, day = gameDay(Date.now())) => {
  if (!m.story) return { name: '', list: [], done: 0 };
  const list = orderStory(Object.values(missions).filter(x => x.story === m.story), day);
  return { name: m.story, list: list.map(x => x.id), done: list.filter(x => x.status === 'done').length };
};

// Già che ci sei: le missioni legate come nelle catene del planner (regole §13), le più legate prima.
// Solo quelle che si possono fare subito dopo (Pol, 26/12): non bloccate, contando come chiuse questa e quelle
// già proposte prima nella catena; niente in attesa, rimandate o a riposo. Fare un passo verso est non sblocca l'Everest.
// Quello che questa missione ti mette intorno (persone, session; in un impegno le sue persone): basta a coprire il bisogno di un'altra.
// Una missione che chiede qualcuno o una session si propone solo se questa ti ci porta già (Pol, 26/12:
// fissare la session al telefono non ti mette in studio con chi suona).
const lowName = v => String(v).trim().toLowerCase();
const around = m => {
  const needs = [m.need, ...(m.steps || []).filter(s => !s.done).map(s => s.need)].filter(Boolean);
  const ev = m.type === 'evento' ? splitNames(m.people) : [];
  return { with: new Set([...needs.flatMap(n => n.with || []), ...ev].map(lowName)), session: needs.some(n => n.session) || (m.type === 'evento' && (m.ctx || []).includes('session')) };
};
const covered = (x, here) => {
  const n = needNow(x) || {};
  return (n.with || []).every(w => here.with.has(lowName(w))) && (!n.session || here.session) && !n.cond;
};

export const linkedFor = ({ missions, places = {} }, m, day, { rules = RULES, max = 3, nowMs = Date.now() } = {}) => {
  const { links, score } = linker({ rules, places });
  const here = around(m);
  // "già con X" solo se questa ti mette davvero con X; altrimenti conta il legame successivo.
  const withHere = l => { if (l.people && !here.with.has(lowName(l.people))) { const { people, ...rest } = l; return rest; } return l; };
  const ranked = Object.values(missions)
    .filter(x => x.id !== m.id && !isDone(x, day) && !x.sos && !x.dropped && x.type !== 'evento' && !isWaiting(x) && !restsToday(x, day) && !isLater(x, nowMs))
    .map(x => ({ x, l: withHere(links(m, x)) }))
    .map(o => ({ ...o, kind: rules.chain.order.find(k => k in o.l) }))
    .filter(o => o.kind)
    .sort((a, b) => score(b.l) - score(a.l) || estimate(a.x) - estimate(b.x));
  const after = { ...missions, [m.id]: { ...m, status: 'done', doneAt: nowMs } }, out = [];
  for (const o of ranked) {
    if (out.length >= max) break;
    if (isBlocked(o.x, after, nowMs) || !covered(o.x, here)) continue;
    after[o.x.id] = { ...o.x, status: 'done', doneAt: nowMs };
    out.push(o);
  }
  return out.map((o, i) => ({ id: o.x.id, link: { kind: o.kind, value: o.l[o.kind] }, xp: closeXp(o.x), combo: comboXp(i + 2) }));
};

export const missionView = (state, id, nowMs, opts = {}) => {
  const { missions, log = {}, game = {} } = state;
  const m = missions[id];
  if (!m) return null;
  const day = gameDay(nowMs);
  const steps = m.steps || [];
  const done = isDone(m, day);
  const w = wanted(missions, flattenLog(log), day);
  const linked = done ? [] : linkedFor(state, m, day, { nowMs, ...opts });
  const queue = game.picks?.day === day ? game.picks.ids || [] : [];
  return {
    id, day, done,
    blocked: done ? null : blockReason(m, missions, nowMs),
    current: steps.findIndex(s => !s.done),
    stepsDone: steps.filter(s => s.done).length,
    chunk: done ? null : chunkOf(m),
    wanted: w.missions.includes(id),
    story: storyOf(missions, m, day),
    linked,
    comboMax: linked.length ? closeXp(m) + linked.slice(0, 2).reduce((s, o) => s + o.xp + o.combo, 0) : 0,
    unlocks: [...Object.values(missions).filter(x => x.prereqId === id && x.status !== 'done').map(x => x.id), ...(m.to && missions[m.to] && missions[m.to].status !== 'done' ? [m.to] : [])],
    inQueue: queue.includes(id),
    running: !!(game.timer?.active && game.timer.missionId === id)
  };
};

// ---------- azioni ----------

// Riapri (dashbored reopen): la missione torna aperta e dal registro esce la sua ultima chiusura, con i premi legati.
// Le tappe sopra che si erano chiuse da sole tornano aperte e perdono il bonus; una tappa non si riapre da sola (28/12/2026).
export const reopenMission = (state, id, nowMs) => {
  const m = state.missions[id];
  const day = gameDay(nowMs);
  if (!m || m.tappa || !isDone(m, day)) return null;
  const uc = uncooked(state, m);
  const next = m.repeat ? unmarkRepeat(strip(m)) : { ...strip(m), status: 'open', doneAt: null, ...(uc ? { cook: uc.cook } : {}) };
  const writes = [{ coll: 'missions', id, data: next, message: `Riaperta: ${m.title}` }, ...(uc?.writes || [])];
  const prev = { [id]: strip(m) }, up = new Set();
  if (!m.repeat) {
    for (let p = state.missions[m.to]; p?.tappa && p.status === 'done' && !p.dropped && !up.has(p.id); p = state.missions[p.to]) {
      up.add(p.id);
      prev[p.id] = strip(p);
      writes.push({ coll: 'missions', id: p.id, data: { ...strip(p), status: 'open', doneAt: null }, message: `Riaperta: ${p.title}` });
    }
  }
  const last = flattenLog(state.log || {}).filter(e => e.kind === 'mission' && e.missionId === id).sort((a, b) => b.t - a.t)[0];
  const drop = e => (last && (e.id === last.id || (e.kind === 'bonus' && ['combo', 'rush'].includes(e.tag) && e.missionId === id && Math.abs(e.t - last.t) < 10)))
    || (up.has(e.missionId) && (e.kind === 'mission' || e.tag === 'branch'));
  const removed = [];
  for (const [d, doc] of Object.entries(state.log || {})) {
    const out = (doc.entries || []).filter(drop);
    if (!out.length) continue;
    removed.push({ day: d, entries: out });
    const entries = doc.entries.filter(e => !drop(e));
    writes.push(entries.length
      ? { coll: 'log', id: d, data: { ...strip(doc), entries }, message: `Riaperta: ${m.title}` }
      : { coll: 'log', id: d, op: 'delete', message: `Riaperta: ${m.title}` });
  }
  const [first, ...more] = removed;
  return {
    writes,
    summary: { kind: 'reopen', xp: -removed.flatMap(r => r.entries).reduce((s, e) => s + (e.xp || 0), 0) },
    undo: { missions: prev, restore: first || null, ...(more.length ? { more } : {}), ...(uc ? { docs: uc.docs } : {}) }
  };
};

// "Sbloccata": il blocco a testo (prereqText) è risolto.
export const unlockMission = (state, id) => {
  const m = state.missions[id];
  if (!m?.prereqText || m.unlocked) return null;
  return {
    writes: [{ coll: 'missions', id, data: { ...strip(m), unlocked: true }, message: `Sbloccata: ${m.title}` }],
    summary: { kind: 'unlock' },
    undo: { missions: { [id]: strip(m) } }
  };
};

// Elimina (Pol, 31/12/2026): una missione inserita per sbaglio sparisce con tutte le sue voci del registro, come se non
// fosse mai esistita. "Non serve" invece la archivia. Chi portava a lei porta dove portava lei; il timer su di lei si ferma.
// Non per quelle nate da Google Calendar o da un promemoria: tornerebbero da sole al controllo dopo.
export const canDelete = m => Boolean(m) && !gcalOf(m) && !m.reminder;
export const deleteMission = (state, id, nowMs, rand = Math.random) => {
  const m = state.missions[id];
  if (!canDelete(m)) return null;
  const { [id]: gone, ...after } = state.missions;
  const changed = new Map(), prev = { [id]: strip(m) }, logs = { ...(state.log || {}) }, removed = [];
  for (const x of Object.values(after)) {
    if (x.to !== id && x.prereqId !== id) continue;
    const nx = { ...x, ...(x.to === id ? { to: after[m.to] ? m.to : '' } : {}), ...(x.prereqId === id ? { prereqId: '' } : {}) };
    after[x.id] = nx;
    changed.set(x.id, { data: strip(nx), message: `Eliminata: ${m.title}` });
    prev[x.id] = strip(x);
  }
  for (const [d, doc] of Object.entries(logs)) {
    const out = (doc.entries || []).filter(e => e.missionId === id);
    if (!out.length) continue;
    removed.push({ day: d, entries: out });
    logs[d] = { ...doc, entries: doc.entries.filter(e => e.missionId !== id) };
  }
  // Era l'ultimo ramo aperto di una tappa: con gli altri già chiusi la tappa si chiude, come con "Non serve".
  const p = after[m.to], kids = p?.tappa && m.status !== 'done' ? kidsOf(after, p.id) : [];
  const tc = kids.length ? tappaCloses(after, [kids[0].id], nowMs, ms => newId('e', ms, rand), logs) : { writes: [], added: [] };
  for (const w of tc.writes) { changed.set(w.id, w); prev[w.id] ??= strip(state.missions[w.id]); }
  const day = gameDay(nowMs), touched = new Set(removed.map(r => r.day));
  if (tc.added.length) { logs[day] = { ...(logs[day] || {}), entries: [...(logs[day]?.entries || []), ...tc.added] }; touched.add(day); }
  const uc = uncooked(state, m), tm = state.game?.timer;
  const running = tm?.active && tm.missionId === id;
  const message = `Eliminata: ${m.title}`;
  // Le voci tolte da oggi vanno in `restore`: l'annullamento le rimette insieme a togliere i bonus aggiunti.
  removed.sort((a, b) => (b.day === day) - (a.day === day));
  const [first, ...more] = removed;
  return {
    writes: [
      { coll: 'missions', id, op: 'delete', message },
      ...[...changed].map(([x, w]) => ({ coll: 'missions', id: x, data: w.data, message: w.message })),
      ...[...touched].map(d => logs[d].entries.length ? { coll: 'log', id: d, data: strip(logs[d]), message } : { coll: 'log', id: d, op: 'delete', message }),
      ...(running ? [{ coll: 'game', id: 'timer', data: { active: false }, message }] : []),
      ...(uc?.writes || [])
    ],
    summary: { kind: 'delete', title: m.title, xp: tc.added.reduce((s, e) => s + e.xp, 0) - removed.flatMap(r => r.entries).reduce((s, e) => s + (e.xp || 0), 0) },
    undo: { missions: prev, day, ids: tc.added.map(e => e.id), restore: first || null, ...(more.length ? { more } : {}), ...(running ? { timer: strip(tm) } : {}), ...(uc ? { docs: uc.docs } : {}) }
  };
};
