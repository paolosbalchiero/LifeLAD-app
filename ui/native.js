// Ponte verso il guscio nativo (docs/guscio.md, tappa 2). Nel browser non c'è e l'app si comporta come sempre:
// ogni funzione qui dentro, senza guscio, non fa niente. Il guscio risponde chiamando `window.lad.reply`.
import { reminders } from '../core/index.js';

const W = typeof window === 'undefined' ? {} : window;
const post = W.webkit?.messageHandlers?.lad;
export const inShell = !!post;
const send = msg => { try { post?.postMessage(msg); } catch {} };

// ---------- vibrazione ----------
// Safari non la dà alle app web (in v48 il trucco dell'interruttore è stato tolto): nel guscio è quella vera di iOS,
// che rispetta da sola l'interruttore "Feedback aptico di sistema" delle Impostazioni.
// Il vocabolario è quello di iOS (Pol, 25/12: "in modo più esteso e intelligente"):
//   'tick'  scatto di selezione: un gesto supera una soglia o passa a un'altra voce (schermata, giorno, casella)
//   'rigid' scatto secco: la soglia che fa partire qualcosa quando lasci (Fatta fino in fondo, tirare per aggiornare)
//   'soft'  tocco morbido: qualcosa si assesta (caselle aperte, scheda chiusa trascinando, giorno cambiato)
//   'tap'   tocco leggero: un pulsante
//   'done'  successo: una cosa si chiude
//   'warn'  avviso: non è andata (dati non arrivati)
//   'prep'  nessuna vibrazione: il dito si è appoggiato, iOS prepara il motore così la prima arriva senza ritardo
// Lo stesso tipo due volte entro 40 ms vale una: un gesto veloce non diventa un ronzio.
let lastAt = 0, lastK = '';
export const haptic = (k = 'tap') => {
  if (!post) return;
  const now = typeof performance === 'undefined' ? Date.now() : performance.now();
  if (k === lastK && now - lastAt < 40) return;
  lastAt = now; lastK = k;
  send({ k: 'haptic', s: k });
};

// ---------- notifiche ----------
// La pagina sa i dati, il guscio sa programmare: qui si manda l'elenco intero e il guscio sostituisce il suo.
// Si rimanda solo quando cambia davvero, e quando l'app torna davanti (così l'elenco non invecchia).
let last = '';
export const syncReminders = (state, nowMs = Date.now()) => {
  if (!post) return null;
  const list = reminders(state, nowMs).map(r => ({ ...r, at: Math.round(r.at / 1000) }));
  const sign = JSON.stringify(list);
  if (sign === last) return null;
  last = sign;
  send({ k: 'notify', list });
  return list;
};
// Dopo un cambio di dati l'elenco va rifatto: si aspetta un attimo perché i cambi arrivano a raffica.
let timer = null;
export const syncSoon = (state, nowMs) => {
  if (!post) return;
  clearTimeout(timer);
  timer = setTimeout(() => syncReminders(typeof state === 'function' ? state() : state, nowMs), 400);
};

// Risposte del guscio alla pagina (per ora solo le prove: quante notifiche sono in attesa).
W.lad = { reply: () => {} };
export const ask = (what, fn) => { W.lad.reply = fn; send({ k: 'ask', what }); };
