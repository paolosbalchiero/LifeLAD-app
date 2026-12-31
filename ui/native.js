// Ponte verso il guscio nativo (docs/guscio.md, tappa 2). Nel browser non c'è e l'app si comporta come sempre:
// ogni funzione qui dentro, senza guscio, non fa niente. Il guscio risponde chiamando `window.lad.reply`.
import { reminders, widgetData, calendarEvents, liveActivities } from '../core/index.js';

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
// L'avviso prima di un impegno lo dà la Live Activity, 15 minuti prima col conto alla rovescia (core/live.js): qui niente "tra 15 min".
// La pagina sa i dati, il guscio sa programmare: qui si manda l'elenco intero e il guscio sostituisce il suo.
// Si rimanda solo quando cambia davvero, e quando l'app torna davanti (così l'elenco non invecchia).
let last = '';
export const syncReminders = (state, nowMs = Date.now()) => {
  if (!post) return null;
  const list = reminders(state, nowMs, { before: false }).map(r => ({ ...r, at: Math.round(r.at / 1000) }));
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
  timer = setTimeout(() => { const st = typeof state === 'function' ? state() : state; syncReminders(st, nowMs); syncWidget(st, nowMs); syncCalendar(st, nowMs); syncLive(st, nowMs); }, 400);
};

// ---------- Calendario (tappa 7) ----------
// Gli impegni che non sono su Google vanno nel calendario "LifeLAD" del telefono (core/calsync.js). Il guscio lo rifà
// uguale all'elenco; si manda solo quando l'elenco cambia, e alla prima apertura.
let lastCal = '';
export const syncCalendar = (state, nowMs = Date.now()) => {
  if (!post) return null;
  const data = calendarEvents(state, nowMs);
  const sign = JSON.stringify(data);
  if (sign === lastCal) return null;
  lastCal = sign;
  send({ k: 'calendar', ...data });
  return data;
};

// ---------- Live Activity (Pol, 30/12/2026) ----------
// Le missioni con orario dei prossimi giorni e il timer acceso (core/live.js): il guscio fa combaciare le sue Live Activity
// con questo elenco e programma le prossime all'ora d'inizio. Si manda quando cambia; l'ora che passa la segue il guscio.
let lastLive = '';
export const syncLive = (state, nowMs = Date.now()) => {
  if (!post) return null;
  const data = liveActivities(state, nowMs);
  const sign = JSON.stringify(data);
  if (sign === lastLive) return null;
  lastLive = sign;
  send({ k: 'live', ...data });
  return data;
};

// I tasti premuti sulla Live Activity ad app chiusa (Inizia, Ferma, Fatta), con la loro ora: come le spunte del widget.
// `apply(action)` torna true se l'ha salvato (o non c'era più niente da fare), false per riprovare più tardi.
export const takeLive = apply => {
  if (!post) return;
  W.lad.live = list => {
    const done = (Array.isArray(list) ? list : []).filter(x => { try { return apply(x) !== false; } catch { return false; } }).map(x => x.id);
    if (done.length) send({ k: 'liveDone', ids: done });
  };
  send({ k: 'liveActions' });
};

// ---------- widget (tappa 3) ----------
// Gli stessi dati del widget di Claude (core/widget.js). Si mandano solo se cambiano (l'ora `at` non conta).
let lastWidget = '';
export const syncWidget = (state, nowMs = Date.now()) => {
  if (!post) return null;
  const data = widgetData(state, nowMs);
  const sign = JSON.stringify({ ...data, at: null });
  if (sign === lastWidget) return null;
  lastWidget = sign;
  send({ k: 'widget', data });
  return data;
};

// Le spunte fatte dal widget (variante B scelta da Pol il 25/12): il widget le tiene nel contenitore condiviso,
// la pagina le chiede all'apertura, le salva con la loro ora e dice al guscio quali ha fatto, che le toglie.
// `apply(tick)` torna true se l'ha salvata (o se non c'era più niente da fare), false per riprovare più tardi.
export const takeTicks = apply => {
  if (!post) return;
  W.lad.ticks = list => {
    const done = (Array.isArray(list) ? list : []).filter(x => { try { return apply(x) !== false; } catch { return false; } }).map(x => x.id);
    if (done.length) send({ k: 'ticksDone', ids: done });
  };
  send({ k: 'ticks' });
};

// ---------- Promemoria (Pol, 29/12/2026) ----------
// Il guscio dà { open, status }: i promemoria aperti della lista predefinita (dove li mette Siri) e lo stato di quelli
// collegati (`ids`). `handle` torna gli id da completare (missioni chiuse o tolte in LifeLAD).
export const takeReminders = (ids, handle) => {
  if (!post) return;
  W.lad.reminders = data => {
    let close = [];
    try { close = handle(data && typeof data === 'object' ? data : {}) || []; } catch (e) { console.warn('promemoria', e); }
    if (close.length) send({ k: 'remindersDone', ids: close });
  };
  send({ k: 'reminders', ids });
};

// ---------- Salute (tappa 4) ----------
// Il guscio legge Salute e torna il testo del Comando rapido (core/health.js parseHealth); null se non può.
export const readHealth = (timeout = 20000) => !post ? Promise.resolve(null) : new Promise(resolve => {
  const t = setTimeout(() => resolve(null), timeout);
  W.lad.health = text => { clearTimeout(t); resolve(typeof text === 'string' ? text : null); };
  send({ k: 'health' });
});

// ---------- uscita da questo dispositivo ----------
// Il telefono non deve tenere niente: via le notifiche, il widget, le Live Activity e gli impegni futuri scritti nel Calendario.
// Rientrando si rimandano tutti, perché le firme ripartono da vuote.
export const clearShell = (nowMs = Date.now()) => {
  clearTimeout(timer);
  last = lastCal = lastLive = lastWidget = '';
  if (!post) return;
  const none = { missions: {}, places: {}, log: {}, days: {}, game: {} };
  send({ k: 'notify', list: [] });
  send({ k: 'widget', data: widgetData(none, nowMs) });
  send({ k: 'live', list: [], timer: null });
  send({ k: 'calendar', ...calendarEvents(none, nowMs) });
};

// Risposte del guscio alla pagina: `reply` per le prove (notifiche in attesa), `ticks` per le spunte del widget.
W.lad = { reply: () => {}, ticks: () => {}, health: () => {}, reminders: () => {}, live: () => {} };
export const ask = (what, fn) => { W.lad.reply = fn; send({ k: 'ask', what }); };
