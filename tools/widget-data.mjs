// I dati del widget iPhone (data.json), calcolati col nucleo dell'app come la schermata Oggi.
// Uso: node tools/widget-data.mjs <cartella collezioni> [--at 2026-12-24T08:35:00+01:00] > data.json
// Solo quello che Pol ha detto di poter copiare (24/12/2026): titoli di Adesso e delle prossime cose,
// contatto, giorno, ora, motivo e prossimo passo. Niente persone a parte, dispensa o giorni.
// Il titolo è quello breve (`short`, dati/schema.md) quando c'è.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { buildToday, nextStep, missionContact, bareTitle, addDays } from '../core/index.js';

const [dir, ...rest] = process.argv.slice(2);
if (!dir) { console.error('Uso: node tools/widget-data.mjs <cartella collezioni> [--at ISO]'); process.exit(2); }
const atArg = rest[rest.indexOf('--at') + 1];
const nowMs = rest.includes('--at') ? Date.parse(atArg) : Date.now();
if (Number.isNaN(nowMs)) { console.error('Data non valida:', atArg); process.exit(2); }

const docs = name => {
  let text = '';
  try { text = readFileSync(join(dir, `${name}.jsonl`), 'utf8'); } catch { return {}; }
  return Object.fromEntries(text.split('\n').filter(Boolean).map(l => JSON.parse(l)).map(d => [d.id, { id: d.id, ...d.data }]));
};
const state = { missions: docs('missions'), log: docs('log'), game: docs('game'), weeks: docs('weeks'), places: docs('places'), days: docs('days') };
const today = buildToday({ ...state, nowMs });
const { missions } = state;

const WHY = { queue: 'coda di Claude', before: 'prima di un impegno', today: 'scade oggi', off: 'fuori posto', tomorrow: 'scade domani', main: 'la principale', week: 'storyline della settimana' };
const item = (id, why = null) => {
  const m = missions[id];
  if (!m) return null;
  const st = nextStep(m);
  const out = { id, t: m.short || bareTitle(m.title), c: missionContact(m) || '' };
  if (m.type === 'evento' && m.when) { out.d = m.when.slice(0, 10); out.time = m.when.slice(11, 16); }
  else if (m.due && !m.repeat) out.d = m.due;
  if (why && WHY[why.kind]) out.why = WHY[why.kind];
  if (st) out.next = st.t;
  return out;
};

const seen = new Set();
const push = (list, x) => { if (x && !seen.has(x.id)) { seen.add(x.id); list.push(x); } };
const now = item(today.now?.id, today.now?.source === 'queue' ? { kind: 'queue' } : today.now?.why);
if (now) seen.add(now.id);
const items = [];
// Prima le 3 di Poi, poi gli impegni con l'ora di oggi e domani, poi le scadenze di oggi e domani.
for (const x of today.then) push(items, item(x.id, x.why));
const tomorrow = addDays(today.day, 1);
const events = Object.values(missions)
  .filter(m => m.type === 'evento' && m.when && m.status !== 'done' && [today.planDayId, addDays(today.planDayId, 1)].includes(m.when.slice(0, 10)))
  .filter(m => m.when.slice(0, 10) > today.planDayId || Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16)) + (Number(m.mins) || 60) > today.nowMin)
  .sort((a, b) => a.when.localeCompare(b.when));
for (const m of events) push(items, item(m.id));
for (const x of today.line.dues) push(items, item(x.id, { kind: x.due === tomorrow ? 'tomorrow' : 'today' }));
// Poi il resto della gerarchia, fino a 8 righe (già filtrata per fattibilità ed energia).
for (const r of today.ranked) { if (items.length >= 8) break; push(items, item(r.id, r.why)); }

// La barra del giorno: gli impegni con l'ora di oggi e dei due giorni dopo, così resta giusta anche se i dati arrivano tardi.
const barDays = [today.day, addDays(today.day, 1), addDays(today.day, 2)];
const clock = min => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
const line = Object.values(missions)
  .filter(m => m.type === 'evento' && m.when?.length >= 16 && barDays.includes(m.when.slice(0, 10)))
  .sort((a, b) => a.when.localeCompare(b.when)).slice(0, 12)
  .map(m => { const a = Number(m.when.slice(11, 13)) * 60 + Number(m.when.slice(14, 16)); return { id: m.id, t: m.short || bareTitle(m.title), c: missionContact(m) || '', d: m.when.slice(0, 10), a: clock(a), b: clock(a + (Number(m.mins) || 60)), done: m.status === 'done' }; });

const at = new Date(nowMs).toISOString().replace(/\.\d+Z$/, 'Z');
process.stdout.write(JSON.stringify({ at, day: today.day, stars: today.wanted.stars, lad: today.lad, now, items: items.slice(0, 8), line }) + '\n');
