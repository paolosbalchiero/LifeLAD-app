// Il sentiero (Pol e grill-me del 25/12/2026, docs/design.md): le schede aperte una dall'altra, in ordine, una pila per pagina.
// Una scheda è { k, id }: m missione, u persona, p posto, d scoperta, c scoperta da trovare, k contatto, x filtro.
export const TRAIL_TABS = ['today', 'missions', 'agenda', 'map', 'me'];
export const TRAIL_MS = 30 * 60000;
const MAX = 30;
export const emptyTrails = () => Object.fromEntries(TRAIL_TABS.map(k => [k, []]));
export const sameCard = (a, b) => !!a && !!b && a.k === b.k && a.id === b.id;

// Apre una scheda sopra le altre. Quella già davanti si aggiorna; quella appena sotto è un passo indietro, così
// andando avanti e indietro tra due schede il sentiero non si allunga. Dice da che parte si va: 1, 0 o -1.
export const pushCard = (trail, card) => {
  if (sameCard(trail.at(-1), card)) { Object.assign(trail.at(-1), card); return 0; }
  if (sameCard(trail.at(-2), card)) { trail.pop(); Object.assign(trail.at(-1), card); return -1; }
  trail.push(card);
  if (trail.length > MAX) trail.shift();
  return 1;
};

// Quello che si salva sul telefono quando si esce dall'app; dopo 30 minuti, o se non si legge, si riparte da Oggi.
export const packNav = (nav, nowMs) => JSON.stringify({ v: 1, at: nowMs, ...nav });
export const readNav = (text, nowMs) => {
  let n = null;
  try { n = JSON.parse(text); } catch { return null; }
  if (n?.v !== 1 || !(nowMs - n.at >= 0 && nowMs - n.at <= TRAIL_MS) || !TRAIL_TABS.includes(n.tab)) return null;
  const trails = emptyTrails();
  for (const k of TRAIL_TABS) if (Array.isArray(n.trails?.[k])) trails[k] = n.trails[k].filter(c => c?.k && c.id);
  return { tab: n.tab, meOf: TRAIL_TABS.includes(n.meOf) && n.meOf !== 'me' ? n.meOf : null, viewDay: n.viewDay || null, y: n.y || {}, open: n.open || {}, trails };
};
