// L'attività del mattino di Claude (docs/mattina.md nel repository dei dati).
//   node tools/mattina.mjs leggi  <cartella dati> [--at ISO]              → la situazione di oggi, in JSON
//   node tools/mattina.mjs scrivi <cartella dati> <piano.json> [--at ISO] → controlla e scrive coda, brief e impegni
// piano.json: { ids: [fino a 3], mails: [{ t, who, at, missionId, u }], dishes: [{ id, t, ico, mins, for, ing: [{ p, q, soon }], steps: [] }], events: [{ gcal, title, when, mins, contact, people, place, link, missionId }] }
// Se qualcosa non torna non scrive niente: missioni inventate, chiuse, bloccate, che oggi non si possono fare.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { buildToday, dayLineOf, gameDay, addDays, followed, nextStep, estimate, missionContact, bareTitle, isDone, isBlocked, isWaiting, parseHealth, mergeHealth, sleepHours, LAD_CONTACTS, cookOn, runsOut, ingredients, DISH_ICONS, MEALS } from '../core/index.js';
import { parseJsonl, serializeJsonl, applyOp } from '../store/jsonl.js';

const HOURS = ['08:15', '11:00', '15:00', '18:00', '21:00'];
const WHEN = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
const at = (day, hm) => { // ora di Roma → ms, anche con l'ora legale
  const guess = Date.parse(`${day}T${hm}:00Z`);
  const shown = new Date(guess).toLocaleString('sv-SE', { timeZone: 'Europe/Rome' }).replace(' ', 'T');
  return guess - (Date.parse(`${shown}Z`) - guess);
};
// L'id dell'evento di Google sta nel suo link (`eid`), o nel campo `gcal`.
export const gcalOf = m => {
  if (m.gcal) return m.gcal;
  for (const l of [...(m.links || []), { u: m.link }]) {
    const eid = /[?&]eid=([\w-]+)/.exec(l?.u || '')?.[1];
    if (eid) return Buffer.from(eid, 'base64url').toString('utf8').split(' ')[0];
  }
  return null;
};

// Le missioni che oggi si possono fare, con la prima ora utile, nell'ordine dell'app.
export const candidates = (state, nowMs) => {
  const day = gameDay(nowMs), out = new Map();
  for (const hm of HOURS) {
    const t = Math.max(nowMs, at(day, hm));
    // Senza la coda di prima: si sceglie da capo.
    for (const r of buildToday({ ...state, game: { ...state.game, queue: null }, nowMs: t }).ranked) if (!out.has(r.id) && !r.solo) out.set(r.id, { ...r, from: t === nowMs ? null : hm });
  }
  return [...out.values()].sort((a, b) => a.level - b.level);
};

export const situation = (state, nowMs) => {
  const day = gameDay(nowMs), { missions } = state;
  const today = buildToday({ ...state, nowMs }), line = dayLineOf(state, day, nowMs), next = dayLineOf(state, addDays(day, 1), nowMs);
  const d = state.days?.[day] || {};
  const ev = e => ({ id: e.id, title: missions[e.id].title, when: missions[e.id].when, mins: e.end - e.start });
  return {
    day, weekday: new Date(`${day}T12:00:00Z`).toLocaleDateString('it-IT', { weekday: 'long', timeZone: 'UTC' }),
    night: d.bed && d.wake ? { bed: d.bed, wake: d.wake, hours: d.sleepH ?? sleepHours(d.bed, d.wake) } : null, energy: d.energy ?? null,
    events: { today: line.events.map(ev), tomorrow: next.events.map(ev) },
    dues: line.dues.map(x => ({ id: x.id, title: missions[x.id].title, due: x.due })),
    off: today.wanted.missions.map(id => ({ id, title: missions[id].title })),
    followed: followed(state, nowMs).map(s => s.name), storyPick: today.star,
    // La principale scelta da Pol la sera prima (game/plan): va per prima in coda.
    main: state.game?.plan?.day === day && missions[state.game.plan.missionId] && !isDone(missions[state.game.plan.missionId], day) ? state.game.plan.missionId : null,
    candidates: candidates(state, nowMs).slice(0, 30).map(r => { const m = missions[r.id]; return { id: r.id, title: m.title, contact: missionContact(m), story: m.story || null, mins: estimate(m), energy: m.energy ?? null, due: m.due || null, why: r.why?.kind || null, from: r.from, step: nextStep(m)?.t || null, people: m.people || null }; }),
    calendar: Object.values(missions).filter(m => m.type === 'evento' && m.when >= day).map(m => ({ id: m.id, gcal: gcalOf(m), title: m.title, when: m.when, mins: m.mins || 0, done: isDone(m, day) })),
    // CookLAD: la dispensa e cosa si è cucinato negli ultimi giorni. Solo se è acceso (game/cook).
    ...(cookOn(state.game) ? { cook: {
      pantry: Object.values(state.pantry || {}).filter(p => Number(p.qty) > 0).map(p => ({ id: p.id, name: p.name, qty: p.qty, unit: p.unit || '', where: p.where || '', expiry: p.expiry || null, soon: runsOut(p, day), notes: p.notes || '' })),
      last: Object.values(missions).filter(m => m.cook && !m.dropped && m.cook.day >= addDays(day, -7)).map(m => ({ day: m.cook.day, meal: m.cook.meal, title: m.title, done: m.status === 'done' }))
    } } : {}),
    open: Object.values(missions).filter(m => m.status === 'open' && !m.dropped).map(m => ({ id: m.id, title: m.title, people: m.people || null }))
  };
};

// Il piano diventa scritture, oppure un elenco di errori.
export const planWrites = (state, plan, nowMs, rand = Math.random) => {
  const { missions } = state, day = gameDay(nowMs), errors = [], writes = [];
  const text = (v, n) => typeof v === 'string' && v.trim() && v.length <= n;
  const ids = plan.ids || [], can = new Set(candidates(state, nowMs).map(r => r.id));
  if (ids.length > 3) errors.push('la coda ha più di 3 missioni');
  if (new Set(ids).size !== ids.length) errors.push('la coda ha doppioni');
  for (const id of ids) {
    const m = missions[id];
    if (!m) errors.push(`${id}: non esiste`);
    else if (isDone(m, day) || m.dropped) errors.push(`${id}: già chiusa`);
    else if (isBlocked(m, missions, nowMs) || isWaiting(m)) errors.push(`${id}: bloccata o in attesa`);
    else if (!can.has(id)) errors.push(`${id}: oggi non si può fare`);
  }
  const mails = plan.mails || [];
  if (mails.length > 5) errors.push('più di 5 mail');
  mails.forEach((x, i) => {
    if (!text(x.t, 60)) errors.push(`mail ${i + 1}: titolo assente o oltre 60 caratteri`);
    if (x.missionId && !missions[x.missionId]) errors.push(`mail ${i + 1}: la missione ${x.missionId} non esiste`);
    if (x.u && !x.u.startsWith('https://mail.google.com/')) errors.push(`mail ${i + 1}: link non di Gmail`);
  });
  const byCal = new Map(Object.values(missions).map(m => [gcalOf(m), m]).filter(([g]) => g));
  const strip = ({ id, ...x }) => x;
  (plan.events || []).forEach((e, i) => {
    const n = `impegno ${i + 1}`;
    if (!text(e.gcal, 200)) return errors.push(`${n}: manca l'id di Calendar`);
    if (!WHEN.test(e.when || '') || e.when.slice(0, 10) < day) return errors.push(`${n}: giorno e ora non validi o passati`);
    const known = byCal.get(e.gcal) || (e.missionId && missions[e.missionId]);
    if (e.missionId && !missions[e.missionId]) return errors.push(`${n}: la missione ${e.missionId} non esiste`);
    if (known) {
      if (known.type !== 'evento') return errors.push(`${n}: ${known.id} non è un impegno`);
      if (known.status === 'done' || known.dropped || (known.when === e.when && gcalOf(known))) return;
      return writes.push({ coll: 'missions', id: known.id, data: { ...strip(known), when: e.when, gcal: e.gcal, ...(Number(e.mins) > 0 && known.when !== e.when ? { mins: Number(e.mins) } : {}), ...(known.due && known.due < e.when.slice(0, 10) ? { due: e.when.slice(0, 10) } : {}) } });
    }
    const twin = Object.values(missions).find(m => m.type === 'evento' && m.when === e.when && !m.dropped);
    if (twin) return errors.push(`${n}: alla stessa ora c'è già ${twin.id}; se è lo stesso metti missionId`);
    if (!text(e.title, 120)) return errors.push(`${n}: manca il titolo`);
    if (!LAD_CONTACTS.includes(e.contact)) return errors.push(`${n}: contatto non valido`);
    const id = 'm' + (nowMs + i).toString(36) + Array.from({ length: 5 }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[Math.floor(rand() * 36)]).join('');
    byCal.set(e.gcal, { id, type: 'evento', when: e.when, gcal: e.gcal });
    writes.push({ coll: 'missions', id, data: { title: e.title.trim(), contact: e.contact, type: 'evento', when: e.when, mins: Number(e.mins) > 0 ? Number(e.mins) : 60, people: e.people || '', place: e.place || '', gcal: e.gcal,
      links: /^https:\/\/(www|calendar)\.google\.com\//.test(e.link || '') ? [{ t: 'Evento su Google Calendar', u: e.link }] : [], ctx: e.ctx || [], energy: 1, boss: false, meta: false, repeat: '', due: '', story: '', notes: '', steps: [], prereqId: '', prereqText: '', status: 'open', createdAt: nowMs + i } });
  });
  const dishes = plan.dishes || [];
  if (dishes.length && !cookOn(state.game)) errors.push('piatti: CookLAD è spento');
  if (dishes.length > 6) errors.push('più di 6 piatti');
  if (new Set(dishes.map(d => d.id)).size !== dishes.length) errors.push('piatti con lo stesso id');
  dishes.forEach((d, i) => {
    const n = `piatto ${i + 1}`;
    if (!text(d.id, 40)) errors.push(`${n}: manca l'id`);
    if (!text(d.t, 32)) errors.push(`${n}: nome assente o oltre 32 caratteri`);
    if (!DISH_ICONS.includes(d.ico)) errors.push(`${n}: icona non valida (${DISH_ICONS.join(', ')})`);
    if (!(Number(d.mins) >= 1 && Number(d.mins) <= 120)) errors.push(`${n}: minuti non validi`);
    if (d.for && !MEALS.some(m => m.id === d.for)) errors.push(`${n}: "for" è lunch, dinner o vuoto`);
    if (!Array.isArray(d.steps) || !d.steps.length || d.steps.length > 8 || !d.steps.every(s => text(s, 90))) errors.push(`${n}: da 1 a 8 passi, massimo 90 caratteri`);
    for (const x of d.ing || []) if (!state.pantry?.[x.p]) errors.push(`${n}: ${x.p} non è in dispensa`);
    if (!ingredients(d, state.pantry, day)) errors.push(`${n}: con la dispensa non si può fare`);
  });
  if (errors.length) return { errors, writes: [] };
  writes.push({ coll: 'game', id: 'queue', data: { day, ids } });
  writes.push({ coll: 'game', id: 'brief', data: { day, ids, mails: mails.map(x => ({ t: x.t.trim(), who: String(x.who || '').slice(0, 30), at: String(x.at || '').slice(0, 5), missionId: x.missionId || '', u: x.u || '' })), savedAt: nowMs } });
  if (cookOn(state.game)) writes.push({ coll: 'game', id: 'menu', data: { day, dishes: dishes.map(d => ({ id: d.id, t: d.t.trim(), ico: d.ico, mins: Number(d.mins), ...(d.for ? { for: d.for } : {}), ing: d.ing.map(x => ({ p: x.p, q: Number(x.q), ...(x.soon ? { soon: true } : {}) })), steps: d.steps })), savedAt: nowMs } });
  return { errors, writes };
};

const main = ([cmd, dir, ...rest]) => {
  const i = rest.indexOf('--at'), nowMs = i >= 0 ? Date.parse(rest[i + 1]) : Date.now();
  if (!['leggi', 'scrivi'].includes(cmd) || !dir || Number.isNaN(nowMs)) { console.error('Uso: node tools/mattina.mjs leggi|scrivi <cartella dati> [piano.json] [--at ISO]'); process.exit(2); }
  const path = c => join(dir, 'collezioni', `${c}.jsonl`);
  const files = Object.fromEntries(['missions', 'log', 'game', 'weeks', 'places', 'days', 'seasons', 'pantry'].map(c => [c, parseJsonl(readFileSync(path(c), 'utf8'))]));
  const state = Object.fromEntries(Object.entries(files).map(([c, f]) => [c, Object.fromEntries([...f.docs].map(([id, d]) => [id, { ...d.data, id }]))]));
  // L'ultimo file di Salute, come fa l'app: qui si legge soltanto, lo scrive l'app.
  try {
    const last = readdirSync(join(dir, 'salute')).filter(n => n.endsWith('.txt')).sort().at(-1);
    if (last) for (const w of mergeHealth(state.days, parseHealth(readFileSync(join(dir, 'salute', last), 'utf8')), gameDay(nowMs))) state.days[w.id] = { ...w.data, id: w.id };
  } catch {}
  if (cmd === 'leggi') { console.log(JSON.stringify(situation(state, nowMs), null, 1)); return; }
  const { errors, writes } = planWrites(state, JSON.parse(readFileSync(rest[0], 'utf8')), nowMs);
  if (errors.length) { console.error('Non ho scritto niente:\n- ' + errors.join('\n- ')); process.exit(1); }
  const iso = new Date(nowMs).toISOString();
  for (const w of writes) files[w.coll] = applyOp(files[w.coll], { op: 'set', id: w.id, data: w.data }, iso);
  for (const c of new Set(writes.map(w => w.coll))) writeFileSync(path(c), serializeJsonl(files[c]));
  console.log(writes.map(w => `${w.coll}/${w.id}: ${w.data.title ? bareTitle(w.data.title) : (w.data.ids || (w.data.dishes || []).map(d => d.t)).join(', ')}`).join('\n'));
};
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) main(process.argv.slice(2));
