// Regola unica dei fogli (Pol, 24/12/2026): ogni foglio che sale dal basso si trascina giù per chiudere, senza eccezioni.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

const ui = new URL('../ui/', import.meta.url);
const files = readdirSync(ui).filter(f => f.endsWith('.js')).map(f => [f, readFileSync(new URL(f, ui), 'utf8')]);
const app = files.find(([f]) => f === 'app.js')[1];

test('ogni velo ha la sua chiusura e il foglio è il suo primo figlio', () => {
  let n = 0;
  for (const [f, src] of files) for (const m of src.matchAll(/<div class="veil[^"]*"([^>]*)>\s*<div class="([^"]*)/g)) {
    n++;
    const act = m[1].match(/data-act="(\w+)"/)?.[1];
    assert.ok(act, `${f}: velo senza data-act`);
    assert.ok(app.includes(`act === '${act}'`), `${f}: ${act} non chiude niente`);
    assert.match(m[2], /^(sheet|ask|msheet)\b/, `${f}: foglio con una classe sconosciuta`);
  }
  assert.equal(n, files.reduce((k, [, src]) => k + (src.match(/<div class="veil/g) || []).length, 0));
  assert.ok(n >= 12);
});
test('niente gesti di chiusura scritti a parte', () => {
  assert.ok(!/closest\('\.msheet'\)/.test(app));
  assert.ok(!/'Escape'/.test(app));
});
