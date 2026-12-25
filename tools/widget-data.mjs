// I dati del widget iPhone (data.json), calcolati col nucleo dell'app come la schermata Oggi.
// Uso: node tools/widget-data.mjs <cartella collezioni> [--at 2026-12-24T08:35:00+01:00] > data.json
// Solo quello che Pol ha detto di poter copiare (24/12/2026): titoli di Adesso e delle prossime cose,
// contatto, giorno, ora, motivo e prossimo passo. Niente persone a parte, dispensa o giorni.
// Il titolo è quello breve (`short`, dati/schema.md) quando c'è. Il calcolo è in core/widget.js.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { widgetData } from '../core/index.js';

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
// Il calcolo sta nel nucleo (core/widget.js): lo stesso che la pagina passa al widget del guscio.
process.stdout.write(JSON.stringify(widgetData(state, nowMs)) + '\n');
