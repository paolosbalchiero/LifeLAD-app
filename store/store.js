import { parseJsonl, serializeJsonl, applyOp } from './jsonl.js';

const empty = () => ({ order: [], docs: new Map(), raw: new Map() });
const MAX_RETRIES = 3;

const joinMessages = ops => {
  if (ops.length === 1) return ops[0].message;
  const text = ops.map(o => o.message).join('; ');
  return `${ops.length} modifiche: ${text.length > 200 ? text.slice(0, 197) + '…' : text}`;
};

export const createStore = ({
  github,
  storage,
  collections,
  dir = 'dati/collezioni',
  key = 'lifelad.store',
  now = () => new Date().toISOString()
}) => {
  let base = {};
  let pending = [];
  let head = { sha: null, etag: null };
  let views = {};
  let status = { state: 'idle', error: null, lastSync: null, pending: 0 };
  let flushing = null;
  const listeners = new Set();

  const pathOf = name => `${dir}/${name}.jsonl`;
  const nameOf = path => collections.find(n => pathOf(n) === path);

  const rebuild = () => {
    views = {};
    for (const name of collections) {
      const ops = pending.filter(o => o.coll === name);
      views[name] = ops.reduce((f, o) => applyOp(f, o, o.at), base[name]?.file ?? empty());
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

  const persist = () => {
    const files = Object.fromEntries(Object.entries(base).map(([n, b]) => [n, { text: serializeJsonl(b.file), sha: b.sha }]));
    storage.setItem(key, JSON.stringify({ files, pending, head, lastSync: status.lastSync }));
  };

  const restore = () => {
    const saved = storage.getItem(key);
    if (!saved) return false;
    const s = JSON.parse(saved);
    base = Object.fromEntries(Object.entries(s.files).map(([n, f]) => [n, { file: parseJsonl(f.text), sha: f.sha }]));
    pending = s.pending ?? [];
    head = s.head ?? { sha: null, etag: null };
    status = { ...status, lastSync: s.lastSync ?? null };
    return true;
  };

  const fetchCollection = async name => {
    const { text, sha } = await github.getFile(pathOf(name));
    base[name] = { file: parseJsonl(text), sha };
  };

  const fail = e => {
    const state = e.status === 0 ? 'offline' : e.status === 401 || e.status === 403 ? 'auth' : 'error';
    setStatus({ state, error: e.message });
    return state;
  };

  const flushOnce = async () => {
    while (pending.length) {
      const coll = pending[0].coll;
      const ops = pending.filter(o => o.coll === coll);
      let done = false;
      for (let attempt = 0; attempt < MAX_RETRIES && !done; attempt++) {
        const current = base[coll] ?? { file: empty(), sha: null };
        const text = serializeJsonl(ops.reduce((f, o) => applyOp(f, o, o.at), current.file));
        try {
          const r = await github.putFile(pathOf(coll), text, current.sha, joinMessages(ops));
          base[coll] = { file: parseJsonl(text), sha: r.sha };
          pending = pending.filter(o => !ops.includes(o));
          done = true;
        } catch (e) {
          if (e.status === 409 || e.status === 422) {
            try {
              await fetchCollection(coll);
            } catch (e2) {
              fail(e2);
              persist();
              return;
            }
            continue;
          }
          fail(e);
          persist();
          return;
        }
      }
      if (!done) {
        setStatus({ state: 'conflict', error: `${coll}: troppi conflitti di fila` });
        persist();
        return;
      }
      persist();
      emit();
    }
    setStatus({ state: 'ready', error: null });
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
      for (const n of names) await fetchCollection(n);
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
    pending.push({ ...op, at: now() });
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
    subscribe: fn => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    get status() {
      return status;
    }
  };
};
