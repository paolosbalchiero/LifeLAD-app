// Alveare dei legami (scelta di Pol del 24/12, docs/design.md "Alveare di famiglia"): la persona al centro, i legami
// in esagoni vicini. La posizione dice il legame: genitori sopra, figli sotto, fratelli a sinistra, coppia a destra,
// tutto il resto (amici, lavoro) a destra dopo la coppia. Qui solo il calcolo: x in larghezze di esagono, row in righe.
const GROUPS = [
  ['partner', /^(ex )?(moglie|marito|compagn[oa]|fidanzat[oa]|wife|husband|partner|girlfriend|boyfriend)$/],
  ['parent', /^(padre|madre|pap[àa]|mamma|genitore|father|mother|parent)$/],
  ['child', /^(figli[oa]|son|daughter|child)$/],
  ['sibling', /^(fratell(o|astro)|sorell(a|astra)|brother|sister)$/]
];
export const linkGroup = how => GROUPS.find(([, re]) => re.test(String(how || '').trim().toLowerCase()))?.[0] || 'other';

export const HIVE_WIDE = 5; // esagoni in una riga: di più non ci stanno sul telefono
const ROW = 0.866;

export const hive = links => {
  const by = { partner: [], parent: [], child: [], sibling: [], other: [] };
  for (const l of links) by[linkGroup(l.how)].push(l);
  const nR = by.partner.length + by.other.length, nL = by.sibling.length, free = HIVE_WIDE - 1;
  const right = Math.min(nR, Math.max(nR ? 1 : 0, free - nL)), left = Math.min(nL, free - right);
  const slack = free - left - right, lo = -(left + Math.floor(slack / 2)), hi = right + Math.ceil(slack / 2);
  const cells = [{ x: 0, row: 0, me: true }], taken = new Set(['0|0']);
  // Ogni gruppo prende le caselle libere più vicine al centro, dalla sua parte.
  const place = (list, group, ok) => {
    for (const l of list) {
      let best = null;
      for (let row = -9; row <= 9; row++) for (let x = lo + (row % 2 ? 0.5 : 0); x <= hi; x++) {
        if (taken.has(`${x}|${row}`) || !ok(x, row)) continue;
        const c = { x, row, d: Math.round(Math.hypot(x, row * ROW) * 1000) };
        if (!best || c.d < best.d || (c.d === best.d && (Math.abs(c.x) < Math.abs(best.x) || (Math.abs(c.x) === Math.abs(best.x) && c.row > best.row)))) best = c;
      }
      if (!best) return;
      taken.add(`${best.x}|${best.row}`);
      cells.push({ x: best.x, row: best.row, group, ...l });
    }
  };
  const level = [...by.sibling.slice(0, left)];
  place(level, 'sibling', (x, row) => row === 0 && x < 0);
  const rightAll = [...by.partner.map(l => [l, 'partner']), ...by.other.map(l => [l, 'other'])];
  for (const [l, g] of rightAll.slice(0, right)) place([l], g, (x, row) => row === 0 && x > 0);
  place(by.parent, 'parent', (x, row) => row < 0);
  place(by.child, 'child', (x, row) => row > 0);
  // Chi non sta nella riga va sopra o sotto, sempre dalla sua parte.
  place(by.sibling.slice(left), 'sibling', x => x <= -1);
  for (const [l, g] of rightAll.slice(right)) place([l], g, x => x >= 1);
  return cells;
};

// Nome corto per l'esagono: senza "zio", "nonna" e simili, senza la precisazione tra parentesi, solo il primo nome.
export const shortName = name => {
  const s = String(name || '').replace(/\s*\(.*\)\s*$/, '').trim();
  return s.replace(/^(zi[oa]|nonn[oa]|cugin[oa]|uncle|aunt|grandpa|grandma|cousin)\s+/i, '').split(/\s+/)[0] || s;
};
