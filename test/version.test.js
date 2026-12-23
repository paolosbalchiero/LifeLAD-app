import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { APP_VERSION } from '../ui/version.js';

const sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');

test('la versione della pagina è quella del service worker', () => {
  assert.equal(sw.match(/const VERSION = '([^']+)'/)[1], APP_VERSION);
});

// Un file dell'app che manca dalla cache non funziona senza rete (il 23/12 c'era da ricordarsi store/merge.js).
test('ogni file di codice e stile è nella cache del service worker', () => {
  const missing = ['ui', 'core', 'store'].flatMap(dir =>
    readdirSync(new URL(`../${dir}/`, import.meta.url)).filter(f => /\.(js|css)$/.test(f)).map(f => `./${dir}/${f}`))
    .filter(f => !sw.includes(`'${f}'`));
  assert.deepEqual(missing, []);
});

// I file dell'interfaccia non si possono importare in node (vogliono il DOM): almeno la sintassi.
// Il 23/12 una costante dichiarata due volte in app.js bloccava tutta l'app.
test('i file dell\'interfaccia si caricano senza errori di sintassi', async () => {
  const { spawnSync } = await import('node:child_process');
  const dir = new URL('../ui/', import.meta.url);
  for (const f of readdirSync(dir).filter(f => f.endsWith('.js'))) {
    const r = spawnSync(process.execPath, ['--check', new URL(f, dir).pathname], { encoding: 'utf8' });
    assert.equal(r.status, 0, `${f}: ${r.stderr}`);
  }
});
