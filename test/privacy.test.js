// Niente dati personali nel repository pubblico: confronta i file pubblicati con i dati privati, se ci sono.
// Dove i dati privati mancano si salta, quindi va lanciato dal Mac prima di pubblicare.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = process.env.LIFELAD_DATI ?? join(root, '../dati');
const skip = !existsSync(join(dir, 'collezioni', 'places.jsonl'));
const docs = name => readFileSync(join(dir, 'collezioni', `${name}.jsonl`), 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l).data);
const read = () => execFileSync('git', ['ls-files', '-co', '--exclude-standard'], { cwd: root, encoding: 'utf8' }).split('\n')
  .filter(f => /\.(m?js|json|html|css|md|webmanifest|swift|plist|pbxproj|xcscheme|xcconfig)$/.test(f) && existsSync(join(root, f)))
  .map(f => [f, readFileSync(join(root, f), 'utf8')]);
// Le mappe sono dati aperti di tutta Milano (OpenStreetMap, Comune): nomi di vie, fermate e coordinate generali, non luoghi di qualcuno.
const isCityMap = f => ['map/map.json', 'map/streets.json', 'map/transit.json'].includes(f);
const word = s => new RegExp(`(?<![\\p{L}\\d])${s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\d])`, 'u');
// Parole comuni che sono anche nomi nei dati: nell'interfaccia hanno un altro significato.
const COMMON = new Set(['Save', 'Action', 'Mamma', 'Papà', 'Studio', 'Casa', 'Palestra', 'Famiglia', 'sorella']);

test('no real names, addresses or places in the public files', { skip }, () => {
  const people = docs('network').flatMap(p => [p.name, p.fullName, ...(p.aka ?? [])]).filter(n => n && n.length > 3 && !COMMON.has(n));
  const places = docs('places').flatMap(p => [p.addr, p.name]).filter(n => n && n.length > 5 && !COMMON.has(n));
  const titles = docs('missions').map(m => m.title).filter(s => s && /\d/.test(s) && s.length > 14);
  const found = [];
  for (const [f, text] of read()) {
    if (isCityMap(f)) continue;
    for (const s of [...people, ...places]) if (word(s).test(text)) found.push(`${f}: ${s}`);
    for (const s of titles) if (text.includes(s)) found.push(`${f}: ${s}`);
  }
  assert.deepEqual(found, []);
});

test('no precise coordinates near a real place in the public files', { skip }, () => {
  const places = docs('places').filter(p => p.lat).map(p => ({ lat: p.lat, lon: p.lon ?? p.lng, r: p.home ? 300 : 25 }));
  const found = [];
  for (const [f, text] of read()) {
    if (isCityMap(f)) continue;
    for (const m of text.matchAll(/(45\.\d{3,})\D{1,20}?(9\.\d{3,})/g)) {
      const near = places.some(p => Math.hypot((m[1] - p.lat) * 111320, (m[2] - p.lon) * 78000) < p.r);
      if (near) found.push(`${f}: ${m[0]}`);
    }
  }
  assert.deepEqual(found, []);
});

test('no Apple team id in the public files', () => {
  const found = read().filter(([, text]) => /DEVELOPMENT_TEAM\s*=\s*"?(?!X{10})[A-Z0-9]{10}/.test(text) || /DevelopmentTeam\s*=/.test(text)).map(([f]) => f);
  assert.deepEqual(found, []);
});
