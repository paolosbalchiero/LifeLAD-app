import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';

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

// Lo stesso scontro, visto dall'HTML: una classe che da sola è un elemento con la sua disposizione (class="mv")
// non deve comparire anche come seconda classe di un altro ("ask mv"). Successo con il foglio Sposta (24/12).
test('no element class is reused on another element', () => {
  const css = readFileSync(new URL('../ui/app.css', import.meta.url), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
  const boxes = new Set([...css.matchAll(/(?:^|\})\s*\.([\w-]+)\s*\{[^}]*display:/g)].map(m => m[1]));
  const first = new Set(), second = new Map();
  const ui = new URL('../ui/', import.meta.url);
  for (const f of readdirSync(ui).filter(x => x.endsWith('.js'))) {
    for (const [, cls] of readFileSync(new URL(f, ui), 'utf8').matchAll(/class="([\w -]+)/g)) {
      const [a, ...rest] = cls.trim().split(/\s+/);
      first.add(a);
      for (const r of rest) if (boxes.has(r) && boxes.has(a)) second.set(r, `${f}: ${cls}`);
    }
  }
  // Varianti volute: aggiungono solo qualcosa alla prima classe.
  const wanted = new Set(['dmain', 'pchip']);
  assert.deepEqual([...second].filter(([c]) => first.has(c) && !wanted.has(c)).map(([, w]) => w), []);
});
