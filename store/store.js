import { parseJsonl, serializeJsonl, applyOp } from './jsonl.js';
import { eq, resolve } from './merge.js';

const empty = () => ({ order: [], docs: new Map(), raw: new Map() });
const MAX_RETRIES = 3;

const cut = (text, n) => text.length > n ? text.slice(0, n - 3) + '…' : text;

const joinMessages = (ops, conflicts = [], version = null) => {
  const head = ops.length === 1 ? ops[0].message : `${ops.length} modifiche: ${cut(ops.map(o => o.message).join('; '), 200)}`;
  const body = [
    conflicts.length ? `Unione con un altro dispositivo, conflitti: ${cut(conflicts.join('; '), 400)}` : '',
    version ? `App: ${version}` : ''
  ].filter(Boolean);
  return body.length ? `${head}\n\n${body.join('\n')}` : head;
};

// Applica le modifiche in coda sopra un file. Ogni modifica ricorda il documento da cui è partita (`prev`):
// se sul file c'è ancora quello, si scrive com'è; se qualcuno l'ha cambiato nel frattempo, si fa l'unione a tre
// (store/merge.js) invece di riscrivere sopra.
export const replay = (file, ops, conflicts = []) => ops.reduce((f, o) => {
  const cur = f.docs.get(o.id);
  const theirs = cur ? cur.data : null;
  if (eq(theirs, o.prev ?? null)) return applyOp(f, o, o.at);
  const r = resolve(o, theirs, cur?.updatedAt, `${o.coll}/${o.id}`, conflicts);
  // dopo un'unione il documento porta l'ora della parte più recente, per i confronti delle modifiche successive
  const at = cur?.updatedAt && Date.parse(cur.updatedAt) > Date.parse(o.at) ? cur.updatedAt : o.at;
  return r ? applyOp(f, { ...o, ...r }, at) : f;
}, file);

// Modifiche salvate da una versione dell'app senza `prev`: lo ricostruisce dalla copia del server salvata
// sul dispositivo, che è quella su cui erano state calcolate (salvo una sincronizzazione nel frattempo).
const fillPrev = (base, pending) => {
  const files = {};
  for (const o of pending) {
    const f = files[o.coll] ?? base[o.coll]?.file ?? empty();
    if (!('prev' in o)) o.prev = f.docs.get(o.id)?.data ?? null;
    files[o.coll] = applyOp(f, o, o.at);
  }
  return pending;
};

export const createStore = ({
  github,
  storage,
  collections,
  dir = 'dati/collezioni',
  key = 'lifelad.store',
  version = null,
  now = () => new Date().toISOString()
}) => {
  let base = {};
  let pending = [];
  let head = { sha: null, etag: null };
  let views = {};
  // `unsaved`: ci sono modifiche che il dispositivo non è riuscito a mettere in memoria (vedi persist)
  let status = { state: 'idle', error: null, lastSync: null, pending: 0, unsaved: false };
  let flushing = null;
  let closed = false;
  const written = {}; // scritture andate a buon fine, per collezione
  const listeners = new Set();

  const pathOf = name => `${dir}/${name}.jsonl`;
  const nameOf = path => collections.find(n => pathOf(n) === path);

  const rebuild = () => {
    views = {};
    for (const name of collections) {
      // senza la copia del server le sole modifiche in coda sembrerebbero tutti i dati: si aspetta che arrivi
      const ops = base[name] ? pending.filter(o => o.coll === name) : [];
      views[name] = replay(base[name]?.file ?? empty(), ops);
    }
    status = { ...status, pending: pending.length };
  };

  const emit = () => {
    rebuild();
    for (const fn of listeners) fn(status);
  };

  const setStatus = patch => {
    status = { ...status, ...patch };
    emit();
  };

  const keep = value => {
    try { storage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
  };

  // Se la memoria del dispositivo è piena si tiene solo la coda: la copia dei dati si riscarica, le modifiche no.
  // Se non entra nemmeno quella, le modifiche partono lo stesso e `unsaved` lo dice.
  const persist = () => {
    if (closed) return;
    const files = Object.fromEntries(Object.entries(base).map(([n, b]) => [n, { text: serializeJsonl(b.file), sha: b.sha }]));
    const ok = keep({ files, pending, head, lastSync: status.lastSync }) || keep({ files: {}, pending, head: null, lastSync: null });
    status = { ...status, unsaved: !ok && pending.length > 0 };
  };

  const restore = () => {
    const saved = storage.getItem(key);
    if (!saved) return false;
    let s;
    try {
      s = JSON.parse(saved);
    } catch {
      // Copia illeggibile: si riparte dal server. Il testo resta da parte, dentro può esserci una modifica mai partita.
      try { storage.setItem(`${key}.rotta`, saved); } catch {}
      return false;
    }
    // Una collezione rovinata si riscarica da sola; le altre e la coda restano.
    for (const [n, f] of Object.entries(s?.files ?? {})) {
      try { base[n] = { file: parseJsonl(f.text), sha: f.sha }; } catch {}
    }
    const whole = collections.every(n => base[n]);
    pending = fillPrev(base, Array.isArray(s?.pending) ? s.pending : []);
    head = (whole && s.head) || { sha: null, etag: null };
    status = { ...status, lastSync: s?.lastSync ?? null };
    return Object.keys(base).length > 0;
  };

  const fetchCollection = async name => {
    // Se mentre si scarica parte una scrittura di questa collezione, la copia scaricata è già vecchia: si riscarica.
    for (;;) {
      const before = written[name] || 0;
      const { text, sha } = await github.getFile(pathOf(name));
      if ((written[name] || 0) !== before) continue;
      base[name] = { file: parseJsonl(text), sha };
      return;
    }
  };

  const fail = e => {
    const state = e.status === 0 ? 'offline' : e.limited ? 'limit' : e.status === 401 || e.status === 403 ? 'auth' : 'error';
    setStatus({ state, error: e.message });
    return state;
  };

  // Errori che valgono per tutto (rete, chiave, troppe richieste, GitHub giù): ci si ferma e si riprova più tardi.
  // Gli altri riguardano una collezione sola: la si salta e le altre partono lo stesso.
  const stopsAll = e => !e.status || e.limited || e.status === 401 || e.status === 403 || e.status >= 500;

  const flushOnce = async () => {
    const skipped = new Map(); // collezione → cosa non è andato
    while (pending.some(o => !skipped.has(o.coll))) {
      const coll = pending.find(o => !skipped.has(o.coll)).coll;
      const ops = pending.filter(o => o.coll === coll);
      let done = false;
      for (let attempt = 0; attempt < MAX_RETRIES && !done; attempt++) {
        const current = base[coll] ?? { file: empty(), sha: null };
        const conflicts = [];
        const text = serializeJsonl(replay(current.file, ops, conflicts));
        try {
          const r = await github.putFile(pathOf(coll), text, current.sha, joinMessages(ops, conflicts, version));
          written[coll] = (written[coll] || 0) + 1;
          base[coll] = { file: parseJsonl(text), sha: r.sha };
          pending = pending.filter(o => !ops.includes(o));
          done = true;
        } catch (e) {
          if (e.status === 409 || e.status === 422) {
            try {
              await fetchCollection(coll);
            } catch (e2) {
              persist();
              fail(e2);
              return;
            }
            continue;
          }
          if (stopsAll(e)) {
            persist();
            fail(e);
            return;
          }
          skipped.set(coll, { state: 'error', error: `${coll}: ${e.message}` });
          break;
        }
      }
      if (!done && !skipped.has(coll)) skipped.set(coll, { state: 'conflict', error: `${coll}: troppi conflitti di fila` });
      persist();
      emit();
    }
    setStatus(skipped.size ? [...skipped.values()][0] : { state: 'ready', error: null });
  };

  const flush = () => {
    if (!flushing) flushing = flushOnce().finally(() => { flushing = null; });
    return flushing;
  };

  const sync = async () => {
    try {
      const h = await github.head(head.etag);
      if (!h.changed && head.sha && Object.keys(base).length === collections.length) {
        setStatus({ state: 'ready', error: null, lastSync: now() });
        if (pending.length) await flush();
        return;
      }
      let names = collections;
      if (head.sha && h.sha && Object.keys(base).length === collections.length) {
        try {
          names = (await github.changedFiles(head.sha, h.sha)).map(nameOf).filter(Boolean);
        } catch {
          names = collections;
        }
      }
      await Promise.all(names.map(fetchCollection));
      head = { sha: h.sha ?? head.sha, etag: h.etag ?? head.etag };
      status = { ...status, state: 'ready', error: null, lastSync: now() };
      persist();
      emit();
      if (pending.length) await flush();
    } catch (e) {
      fail(e);
    }
  };

  const write = op => {
    const prev = views[op.coll]?.docs.get(op.id)?.data ?? null;
    pending.push({ ...op, at: now(), prev: prev === null ? null : JSON.parse(JSON.stringify(prev)) });
    persist();
    emit();
    return flush();
  };

  return {
    load: async () => {
      if (restore()) emit();
      await sync();
    },
    sync,
    flush,
    all: name => Object.fromEntries([...(views[name]?.docs ?? new Map())].map(([id, d]) => [id, { ...d.data, id }])),
    doc: name_id => {
      const [name, id] = name_id.split('/');
      const d = views[name]?.docs.get(id);
      return d ? { ...d.data, id } : null;
    },
    set: (name, id, data, message) => write({ coll: name, id, op: 'set', data, message }),
    remove: (name, id, message) => write({ coll: name, id, op: 'delete', message }),
    // Uscita dal dispositivo: un invio rimasto a metà non deve rimettere i dati in memoria.
    close: () => { closed = true; listeners.clear(); },
    subscribe: fn => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    get status() {
      return status;
    }
  };
};
