import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// Una classe con uno stile globale (".nome {") non deve essere usata anche come variante di un altro
// elemento ("li.nome", ".riga.nome"): lo stile globale la deformerebbe. Successo il 21/12 con .me e .closed.
test('no global class is reused as a modifier', () => {
  const css = readFileSync(new URL('../ui/app.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const selectors = [...css.matchAll(/([^{}]+)\{/g)].flatMap(m => m[1].split(',')).map(s => s.trim()).filter(s => s && !s.startsWith('@') && !/^(from|to|\d+%)/.test(s));
  const globals = new Set(selectors.map(s => s.match(/^\.([\w-]+)(?=\s*$|\s*[:\s>+~])/)?.[1]).filter(Boolean));
  const modifiers = new Set(selectors.flatMap(s => [...s.matchAll(/[\w\]\)-]\.([\w-]+)/g)].map(m => m[1])));
  const clash = [...globals].filter(c => modifiers.has(c));
  assert.deepEqual(clash, [], `classi in conflitto: ${clash.join(', ')}`);
});
