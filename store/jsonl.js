export const parseJsonl = text => {
  const order = [], docs = new Map(), raw = new Map();
  for (const line of text.split('\n')) {
    if (!line.trim()) continue;
    const row = JSON.parse(line);
    if (!docs.has(row.id)) order.push(row.id);
    docs.set(row.id, { data: row.data, version: row.version ?? 1, updatedAt: row.updatedAt ?? null });
    raw.set(row.id, line);
  }
  return { order, docs, raw };
};

export const serializeJsonl = file => file.order
  .filter(id => file.docs.has(id))
  .map(id => file.raw.get(id) ?? JSON.stringify({ id, ...file.docs.get(id) }))
  .join('\n') + (file.order.some(id => file.docs.has(id)) ? '\n' : '');

export const cloneFile = file => ({ order: [...file.order], docs: new Map(file.docs), raw: new Map(file.raw) });

export const applyOp = (file, op, nowIso) => {
  const next = cloneFile(file);
  if (op.op === 'delete') {
    next.docs.delete(op.id);
    next.raw.delete(op.id);
    next.order = next.order.filter(id => id !== op.id);
    return next;
  }
  const prev = next.docs.get(op.id);
  const doc = { data: op.data, version: (prev?.version ?? 0) + 1, updatedAt: nowIso };
  if (!prev) next.order.push(op.id);
  next.docs.set(op.id, doc);
  next.raw.set(op.id, JSON.stringify({ id: op.id, ...doc }));
  return next;
};
