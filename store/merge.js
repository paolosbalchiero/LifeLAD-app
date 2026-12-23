// Unione a tre di documenti JSON: base (da dove è partita la modifica), mine (la modifica), theirs (il server).
// Cambiato da una parte sola: vince quella parte. Cambiato da entrambe in modo diverso: vince la modifica più
// recente (`ctx.win`: 'mine' o 'theirs'), e il percorso finisce in `ctx.conflicts`.

const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);

export const eq = (a, b) => {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    return a.every((x, i) => eq(x, b[i]));
  }
  if (isObj(a) && isObj(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const k of keys) if (!eq(a[k], b[k])) return false;
    return true;
  }
  return false; // un campo assente e un campo undefined sono la stessa cosa: lo dice già a === b
};

const hasId = x => isObj(x) && (typeof x.id === 'string' || typeof x.id === 'number');
const isScalar = x => x === null || ['string', 'number', 'boolean'].includes(typeof x);
const unique = (arr, key) => new Set(arr.map(key)).size === arr.length;

const mergeById = (base, mine, theirs, path, ctx) => {
  const b = new Map(base.map(x => [x.id, x]));
  const m = new Map(mine.map(x => [x.id, x]));
  const out = [];
  for (const t of theirs) {
    if (m.has(t.id)) {
      out.push(merge3(b.get(t.id), m.get(t.id), t, `${path}[${t.id}]`, ctx));
    } else if (b.has(t.id)) {
      // tolta da me: se loro l'hanno cambiata è un conflitto, decide la modifica più recente
      if (!eq(b.get(t.id), t)) {
        ctx.conflicts.push(`${path}[${t.id}]`);
        if (ctx.win === 'theirs') out.push(t);
      }
    } else {
      out.push(t); // aggiunta da loro
    }
  }
  const t = new Map(theirs.map(x => [x.id, x]));
  for (const x of mine) {
    if (t.has(x.id)) continue;
    if (!b.has(x.id)) out.push(x); // aggiunta da me
    else if (!eq(b.get(x.id), x)) {
      // tolta da loro, cambiata da me: decide la modifica più recente
      ctx.conflicts.push(`${path}[${x.id}]`);
      if (ctx.win === 'mine') out.push(x);
    }
  }
  return out;
};

const mergeSet = (base, mine, theirs) => {
  const b = new Set(base), t = new Set(theirs), m = new Set(mine);
  return [...mine.filter(x => !(b.has(x) && !t.has(x))), ...theirs.filter(x => !b.has(x) && !m.has(x))];
};

const mergeArrays = (base, mine, theirs, path, ctx) => {
  const all = [...base, ...mine, ...theirs];
  const lists = [base, mine, theirs];
  if (all.length && all.every(hasId) && lists.every(l => unique(l, x => x.id))) return mergeById(base, mine, theirs, path, ctx);
  if (all.every(isScalar) && lists.every(l => unique(l, x => x))) return mergeSet(base, mine, theirs);
  if (base.length === mine.length && mine.length === theirs.length) return mine.map((x, i) => merge3(base[i], x, theirs[i], `${path}[${i}]`, ctx));
  ctx.conflicts.push(path);
  return ctx.win === 'mine' ? mine : theirs;
};

export const merge3 = (base, mine, theirs, path = '', ctx = { win: 'mine', conflicts: [] }) => {
  if (eq(mine, theirs)) return mine;
  if (eq(base, mine)) return theirs;
  if (eq(base, theirs)) return mine;
  if (isObj(mine) && isObj(theirs)) {
    const b = isObj(base) ? base : {};
    const out = {};
    for (const k of [...Object.keys(theirs), ...Object.keys(mine).filter(k => !(k in theirs))]) {
      const v = merge3(b[k], mine[k], theirs[k], path ? `${path}.${k}` : k, ctx);
      if (v !== undefined) out[k] = v;
    }
    return out;
  }
  if (Array.isArray(mine) && Array.isArray(theirs)) return mergeArrays(Array.isArray(base) ? base : [], mine, theirs, path, ctx);
  ctx.conflicts.push(path || '.');
  return ctx.win === 'mine' ? mine : theirs;
};

// Un documento contenitore (es. il registro di un giorno: { entries: [...] }) ha solo liste:
// se ne può togliere una parte senza lasciare un documento a metà.
const isContainer = doc => isObj(doc) && Object.values(doc).every(Array.isArray);
const emptyLike = doc => Object.fromEntries(Object.entries(doc).filter(([, v]) => Array.isArray(v)).map(([k]) => [k, []]));
const isEmpty = doc => Object.values(doc).every(v => Array.isArray(v) && !v.length);

// Decide cosa scrivere per una modifica { op, data, prev, at } quando il server ha `theirs` (null = documento
// assente, `theirsAt` = sua ora di modifica) diverso da `prev`. Ritorna { op: 'set', data } | { op: 'delete' } | null.
export const resolve = (op, theirs, theirsAt, path, conflicts) => {
  const prev = op.prev ?? null;
  const t = Date.parse(theirsAt ?? '');
  const win = Number.isFinite(t) && t > Date.parse(op.at) ? 'theirs' : 'mine';
  const note = msg => conflicts.push(`${path}${msg} (${win === 'mine' ? 'tenuta questa modifica' : "tenuta quella dell'altro dispositivo"})`);
  if (op.op === 'delete') {
    if (theirs === null) return null; // già cancellato anche là
    if (prev !== null && isContainer(prev) && isContainer(theirs)) {
      const ctx = { win, conflicts: [] };
      const data = merge3(prev, emptyLike(prev), theirs, path, ctx);
      ctx.conflicts.forEach(c => note(c.slice(path.length)));
      return isEmpty(data) ? { op: 'delete' } : { op: 'set', data };
    }
    note(' cancellato qui, cambiato altrove');
    return win === 'mine' ? { op: 'delete' } : null;
  }
  if (theirs === null && prev !== null) {
    // cancellato altrove mentre lo cambiavo io: nel dubbio non si perde nulla
    if (isContainer(prev) && isContainer(op.data)) {
      const data = merge3(prev, op.data, emptyLike(prev), path, { win: 'mine', conflicts: [] });
      return isEmpty(data) ? null : { op: 'set', data };
    }
    conflicts.push(`${path} cancellato altrove, tenuto con questa modifica`);
    return { op: 'set', data: op.data };
  }
  const ctx = { win, conflicts: [] };
  const data = merge3(prev ?? undefined, op.data, theirs ?? undefined, path, ctx);
  ctx.conflicts.forEach(c => note(c.slice(path.length)));
  return { op: 'set', data };
};
