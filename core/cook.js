// CookLAD, "Cosa mangio adesso" (Pol, 28/12/2026, disegno A). I piatti del giorno li scrive Claude in `game/menu`
// ({day, dishes: [{id, t, ico, mins, for, ing: [{p, q, soon}], steps[]}], savedAt}); qui si decide quando mostrarli e quali si
// possono fare davvero con la dispensa. Scelto un piatto nasce una missione; chiusa la missione, la dispensa scende.
// CookLAD si accende da `game/cook` ({on: true}): spento non mostra e non fa niente.
import { gameDay, minuteOfDay, addDays } from './dates.js';
import { newId } from './today.js';
import { romeMs } from './phrase.js';

// `at` = l'ora del pasto (le fasi pranzo e cena di Pol, core/phase.js); la scheda c'è da `from` a `to`.
export const MEALS = [
  { id: 'lunch', from: 720, at: 780, to: 870 },
  { id: 'dinner', from: 1140, at: 1230, to: 1320 }
];
export const DISH_ICONS = ['pot', 'pasta', 'burger', 'toast'];
export const DISHES_N = 3;
const SOON_DAYS = 3, LOW = 0.25;

const strip = ({ id, ...data }) => data;
const num = v => Number(v) || 0;
const round = n => Math.round(n * 1000) / 1000;

export const cookOn = game => game?.cook?.on === true;

// Da usare per primo: scade entro 3 giorni, oppure è un avanzo in frigo (un quarto della confezione o meno).
export const runsOut = (p, day) => !!p && num(p.qty) > 0 && ((!!p.expiry && p.expiry <= addDays(day, SOON_DAYS)) || (p.where === 'frigo' && num(p.size) > 0 && num(p.qty) / num(p.size) <= LOW));

// Gli ingredienti di un piatto con nome, quantità e unità della dispensa. null se ne manca uno.
export const ingredients = (dish, pantry = {}, day) => {
  const out = [];
  for (const i of dish.ing || []) {
    const p = pantry[i.p], q = num(i.q);
    if (!p || q <= 0 || num(p.qty) < q) return null;
    out.push({ p: i.p, name: i.n || p.name, q, unit: p.unit || '', soon: !!i.soon || runsOut(p, day) });
  }
  return out.length ? out : null;
};

// Un impegno a quell'ora: si mangia lì.
const busyAt = (missions, day, meal) => Object.values(missions).some(m => {
  if (m.type !== 'evento' || m.dropped || m.when?.slice(0, 10) !== day) return false;
  const s = num(m.when.slice(11, 13)) * 60 + num(m.when.slice(14, 16)), e = s + (num(m.mins) || 60);
  return s < meal.at + 45 && e > meal.at;
});

const mealView = ({ missions, game, pantry }, day, meal, skipped = []) => {
  const menu = game?.menu;
  if (!cookOn(game) || menu?.day !== day || skipped.includes(meal.id) || busyAt(missions, day, meal)) return null;
  const eaten = Object.values(missions).filter(m => m.cook?.day === day && !m.dropped);
  if (eaten.some(m => m.cook.meal === meal.id)) return null;
  const dishes = (menu.dishes || []).filter(d => d?.id && d.t && (!d.for || d.for === meal.id) && !eaten.some(m => m.cook.dish === d.id))
    .map(d => { const ing = ingredients(d, pantry, day); return ing && { ...d, ing, soon: ing.filter(i => i.soon).length }; }).filter(Boolean)
    .sort((a, b) => b.soon - a.soon).slice(0, DISHES_N);
  return dishes.length ? { day, meal: meal.id, at: meal.at, dishes } : null;
};

// Cosa mostrare adesso: { day, meal, at, dishes } oppure null.
export const cookView = (state, nowMs, skipped = []) => {
  const min = minuteOfDay(nowMs), meal = MEALS.find(m => min >= m.from && min < m.to);
  return meal ? mealView(state, gameDay(nowMs), meal, skipped) : null;
};

// La notifica del guscio, quando la scheda compare.
export const cookReminders = (state, nowMs) => {
  const day = gameDay(nowMs);
  return MEALS.map(m => ({ v: mealView(state, day, m), at: romeMs(day, m.from) })).filter(x => x.v && x.at > nowMs)
    .map(({ v, at }) => ({ id: `meal-${v.meal}`, kind: 'meal', at, title: v.meal === 'lunch' ? 'Pranzo' : 'Cena', body: v.dishes.map(d => d.t).join(' · ') }));
};

// Scelto il piatto: diventa una missione di Salute con i passi e gli ingredienti.
export const chooseDish = (state, dishId, nowMs, rand) => {
  const v = cookView(state, nowMs), d = v?.dishes.find(x => x.id === dishId);
  if (!d) return null;
  const id = newId('m', nowMs, rand);
  const data = {
    title: d.t, contact: 'salute', type: 'free', energy: 1, mins: num(d.mins) || 20, ctx: ['casa'], story: '', people: '',
    steps: (d.steps || []).map(t => ({ t, done: false })), notes: '', links: [], due: '', when: '', status: 'open', repeat: '',
    prereqId: '', prereqText: '', boss: false, meta: false, createdAt: nowMs,
    cook: { day: v.day, meal: v.meal, dish: d.id, ico: d.ico || 'pot', ing: d.ing.map(({ p, name, q, unit, soon }) => ({ p, n: name, q, u: unit, ...(soon ? { soon } : {}) })) }
  };
  return { writes: [{ coll: 'missions', id, data, message: `Nuova: ${d.t}` }], summary: { kind: 'new', id, xp: 0 }, undo: { missions: { [id]: null } } };
};

const inPantry = (state, list, sign, message) => {
  const writes = [], docs = [], used = [];
  for (const { p, q } of list) {
    const doc = state.pantry?.[p];
    if (!doc) continue;
    const qty = Math.max(0, round(num(doc.qty) + sign * num(q)));
    used.push({ p, q: round(Math.abs(num(doc.qty) - qty)) });
    docs.push({ coll: 'pantry', id: p, data: strip(doc) });
    writes.push({ coll: 'pantry', id: p, data: { ...strip(doc), qty }, message });
  }
  return { writes, docs, used };
};

// Chiusa la missione: la dispensa scende e il pasto va nel giorno. `used` è quello tolto davvero (la dispensa non va sotto zero).
export const cooked = (state, m, nowMs) => {
  if (!m?.cook || m.cook.used) return null;
  const { writes, docs, used } = inPantry(state, m.cook.ing || [], -1, `Dispensa: ${m.title}`);
  const day = gameDay(nowMs), prev = state.days?.[day];
  const meal = { t: new Date(nowMs).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }), what: m.title, missionId: m.id };
  docs.push({ coll: 'days', id: day, data: prev ? strip(prev) : null });
  writes.push({ coll: 'days', id: day, data: { ...(prev ? strip(prev) : {}), meals: [...(prev?.meals || []), meal] }, message: `Pasto: ${m.title}` });
  return { writes, docs, cook: { ...m.cook, used } };
};

// Riaperta: gli ingredienti tornano in dispensa e il pasto esce dal giorno.
export const uncooked = (state, m) => {
  if (!m?.cook?.used) return null;
  const { writes, docs } = inPantry(state, m.cook.used, 1, `Dispensa: riaperta ${m.title}`);
  for (const [day, d] of Object.entries(state.days || {})) {
    if (!d.meals?.some(x => x.missionId === m.id)) continue;
    docs.push({ coll: 'days', id: day, data: strip(d) });
    writes.push({ coll: 'days', id: day, data: { ...strip(d), meals: d.meals.filter(x => x.missionId !== m.id) }, message: `Pasto tolto: ${m.title}` });
  }
  const { used, ...cook } = m.cook;
  return { writes, docs, cook };
};

// I pasti di un giorno per la tessera dei pasti (Pol, 29/12/2026): colazione, pranzo e cena dal campo `t` del pasto
// (il nome, o l'ora: prima delle 11 colazione, fino alle 16 pranzo, dalle 17 alle 23 cena; il resto non è un pasto
// principale). Le calorie solo se ci sono: un pasto raccontato senza numeri non diventa 0.
export const MEAL_SLOTS = ['colazione', 'pranzo', 'cena'];
export const mealSlot = t => {
  const s = String(t ?? '').trim().toLowerCase();
  if (MEAL_SLOTS.includes(s)) return s;
  const m = /^(\d{1,2})[:.](\d{2})/.exec(s);
  if (!m) return null;
  const h = Number(m[1]);
  return h >= 5 && h < 11 ? 'colazione' : h >= 11 && h < 16 ? 'pranzo' : h >= 17 && h < 23 ? 'cena' : null;
};
export const dayMeals = (doc = {}) => {
  const list = (doc?.meals || []).map(m => ({ what: String(m.what || ''), t: String(m.t || ''), kcal: Number(m.kcal) > 0 ? Math.round(Number(m.kcal)) : null, slot: mealSlot(m.t) }));
  const withKcal = list.filter(m => m.kcal != null);
  return { list, slots: MEAL_SLOTS.map(s => list.some(m => m.slot === s)), kcal: withKcal.length ? withKcal.reduce((a, m) => a + m.kcal, 0) : null };
};

// La settimana dei pasti (CookLAD, Pol 29/12): gli ultimi 7 giorni fino a `day`, coi pasti principali segnati e le calorie
// dove ci sono. Per l'andamento in fondo alla sezione.
export const cookWeek = (days = {}, day, n = 7) => Array.from({ length: n }, (_, i) => addDays(day, i - n + 1)).map(d => ({ day: d, ...dayMeals(days[d]) }));
// La dispensa per posto (frigo, dispensa, freezer): quello che c'è, senza inventare categorie che nei dati non ci sono.
export const PANTRY_PLACES = ['frigo', 'dispensa', 'freezer'];
export const pantryByPlace = (pantry = {}) => {
  const all = Object.values(pantry).filter(p => Number(p.qty) > 0);
  const groups = PANTRY_PLACES.map(w => ({ where: w, items: all.filter(p => p.where === w) }));
  const other = all.filter(p => !PANTRY_PLACES.includes(p.where));
  return [...groups, ...(other.length ? [{ where: 'altro', items: other }] : [])].filter(g => g.items.length).map(g => ({ ...g, items: g.items.sort((a, b) => String(a.name).localeCompare(String(b.name), 'it')) }));
};

