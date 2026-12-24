// Ridisegnare senza toccare il campo in uso. Su iPhone il selettore di data e ora manda un cambio mentre si gira
// la rotella: se il campo viene sostituito, il selettore si chiude da solo (Pol, 24/12).
const PICKERS = 'input[type="date"], input[type="time"], input[type="datetime-local"], select';

// Il selettore aperto (o appena usato), se ce n'è uno.
export const openPicker = () => {
  const el = document.activeElement;
  return el?.matches?.(PICKERS) ? el : null;
};

const syncAttrs = (from, to) => {
  for (const { name } of [...from.attributes]) if (!to.hasAttribute(name)) from.removeAttribute(name);
  for (const { name, value } of [...to.attributes]) if (from.getAttribute(name) !== value) from.setAttribute(name, value);
};
const twin = (el, list, i) => {
  const same = x => x.nodeType === 1 && x.tagName === el.tagName;
  const by = k => el.dataset[k] !== undefined && list.findIndex(x => same(x) && x.dataset[k] === el.dataset[k]);
  for (const k of ['row', 'f', 'step', 'i']) { const j = by(k); if (j !== false && j >= 0) return j; }
  return list[i] && same(list[i]) ? i : list.findIndex(x => same(x) && x.className === el.className);
};

// Porta `old` ad avere il contenuto di `next` lasciando `keep` (dentro `old`) al suo posto, com'è. false se non si può.
const patch = (old, next, keep) => {
  const was = [...old.childNodes], will = [...next.childNodes];
  const i = was.findIndex(x => x === keep || x.contains(keep));
  const j = twin(was[i], will, i);
  if (j < 0 || (was[i] !== keep && !patch(was[i], will[j], keep))) return false;
  if (was[i] !== keep) syncAttrs(was[i], will[j]);
  const side = (a, b, before) => {
    for (let k = 0; k < Math.max(a.length, b.length); k++) {
      if (!b[k]) a[k].remove();
      else if (!a[k]) before ? old.insertBefore(b[k], was[i]) : old.appendChild(b[k]);
      else if (!a[k].isEqualNode(b[k])) a[k].replaceWith(b[k]);
    }
  };
  side(was.slice(0, i), will.slice(0, j), true);
  side(was.slice(i + 1), will.slice(j + 1), false);
  return true;
};

export const redraw = (box, html) => {
  const keep = document.activeElement;
  if (keep && keep !== box && box.contains(keep) && keep.matches('input, select, textarea')) {
    const next = document.createElement('div');
    next.innerHTML = html;
    if (patch(box, next, keep)) return;
  }
  box.innerHTML = html;
};
