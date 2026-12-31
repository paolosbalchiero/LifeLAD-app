import { createGitHub, createStore, GitHubError, createPrivateFiles } from '../store/index.js';
import { haptic, syncReminders, syncSoon, syncWidget, takeTicks, takeReminders, takeLive, readHealth, clearShell, inShell } from './native.js';
import { nextStep, sleepHours, cookView, chooseDish, eveningView, seeEvening, sundayView, seeSunday } from '../core/index.js';
import { cookCard } from './cook.js';
import { orderStory, storyPage, isBlocked, offHoursList, agendaDays, moveMission, unplanMission, quickMoves, PHASES, phaseOf, phaseAt, phaseFits, atMinute, clock, gameMinute, nextOnLine, endedOnLine, sunElevation, tileOrder, tileSizes, packTiles, dropTile, saveTiles } from '../core/index.js';
import { missionsBoard, contactBoard, findMissions, FAMILY, removeEntry, supersededBy, toSettle, absorbMission, dropMission, keepMission, deleteMission } from '../core/index.js';
import { searchBox, results, contactPage, listSheetHtml } from './missions.js';
import { missionsHero, missionsStick, missionsPage } from './roads.js';
import { missionsNow } from '../core/index.js';
import { agendaWeek, agendaPiles, agendaMonth, monthTitle, agAddHtml, agAddList, moveHtml } from './agenda.js';
import { snapAgenda, morphAgenda } from './agmorph.js';
import { peopleIndex, personCard, peopleList, peopleGroups, placeStory, nearbyFind, discoverWrites, quarterProgress } from '../core/index.js';
import { prepStreets, prepQuarters, milanWalks, milanRides, streetHeat, exploration, mapPins, outsideMissions, placeMissions, homeOf, project, normalizeDay } from '../core/index.js';
import { personSheetHtml, peopleSection, circleSection } from './people.js';
import { openPicker, redraw } from './keep.js';
import { createSheets, sheetOut, motionOk } from './sheets.js';
import { ladJump, ladFlying } from './ladjump.js';
import { mapSkeleton, mapSeg, mapLegend, transitLegend, mapButtons, exploreSheet, transitSheet, placeSheetHtml, discSheetHtml, pinLabel, catalogSheetHtml } from './mappage.js';
import { createMapView } from './mapview.js';
import { createMapSheet } from './mapsheet.js';
import { emptyTrails, pushCard, packNav, readNav, TRAIL_MS, onlyTransit } from '../core/index.js';
import { prepTransit, pickKind, inMilan, unproject, isDone } from '../core/index.js';
import { trophySheet, streakSheet, nightsSheet, quartersSheet, watchPick, quarterName, NIGHT_FROM, NIGHT_TO, nightPos } from './detail.js';
import { trophyView, monthView, dayLog, nightsView, parseHealth, mergeHealth, chooseNight, saveNight, saveEnergy, quarterDone, quarterMission, newQuarterMission, picksOf } from '../core/index.js';
import { parsePhrase, emptyDraft, draftFromPhrase, draftFromMission, applyDraft, updateMission, draftXp, spanMins, romeMs, calendarDay, linkName, cleanTitle, isWaitStep } from '../core/index.js';
import { plusSheetHtml, plusBodyHtml, plusOk } from './plus.js';
import { waitingList, resumeWait, discardTimer, habitList, logHabit, suggest } from '../core/index.js';
import { eveningSheet, sundaySheet, briefSheet, waitStrips, habitsSection, idkCard, idkLink, idkSheet, energyPick, idkBody, offSheet } from './oggi.js';
import { closeAt, retimeDone, streakInfo, seasonView, trophies, begunAt, editEntry, moveEntries, durationAsk, giveDuration, commitmentsOf, minToHm, trend, yearTrend, monthTrend, dayTrend, creditWorkout, saveMood, skipNight, nightMissing, ladMood, xpDays, xpRows, xpSlices, reminderWrites, linkedReminderIds, reminderChanges, reminderReview, remindersToClose, settleReminder, tileStacks, freeTiles, stackAdd, stackOff, STACKABLE, dayMeals, cookWeek, pantryByPlace } from '../core/index.js';
import { meSheet, entrySheet } from './character.js';
import { feelRow, measureSheet, wipSheet } from './trend.js';
import { gameDay, addDays, insideXp, tappaXp, buildToday, closeMission, startTimer, stopTimer, toggleStep, undoWrites, missionView, reopenMission, togglePick, unlockMission } from '../core/index.js';
import { planMove, fitOptions, applyFit, applyW, endOptions, keepEnd, slotOf, slotClock, draftSlot } from '../core/index.js';
import { endHtml, clashHtml, hours } from './fit.js';
import { t, lang, setLang, LANGS } from './i18n.js';
import { APP_VERSION } from './version.js';
import { createPull } from './pull.js';
import { createSwipe } from './swipe.js';
import { swipeActions, gmailApp } from '../core/index.js';
import { createLad } from './ladmotion.js';
import { tileCardHtml, LAD_SEAT } from './tilecard.js';
import { tilesStrip, tileBox, storyPages, loadMeteo, meteoCached, meteoFresh, PEEK } from './tiles.js';
import { cookPage } from './cooklad.js';
import { storyPicks } from '../core/index.js';
import { lad, glyph, STATE_ANIM, FAMILY_ANIM } from './draw.js';
import { sheetHtml, askHtml, settleBox } from './sheet.js';
import { storyPageHtml } from './storypage.js';
import { navIcon } from './today.js';
import { nowCard, wantedLine, dayTitle, navItems, familyOf, timerClock, dayLine, thenSection, motoHtml, skyDown } from './today.js';
import { createDaySwipe } from './dayswipe.js';
import { dayBody } from './agenda.js';
import { toggleFollow, dayView, dayBounds, dayLineOf, threadNext, flattenLog, briefView, seeBrief, agendaColumns, phaseAtY, COL_START, COL_END } from '../core/index.js';

const COLLECTIONS = ['budget', 'char', 'days', 'disc', 'game', 'log', 'missions', 'network', 'pantry', 'places', 'rewards', 'seasons', 'spend', 'wardrobe', 'weeks'];
const CONFIG_KEY = 'lifelad.config';
const TOKEN_URL = 'https://github.com/settings/personal-access-tokens/new';
const SYNC_MS = 20000;
const WARN_DAYS = 5;

const root = document.getElementById('app');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const todayIso = () => gameDay(Date.now());

let config = JSON.parse(localStorage.getItem(CONFIG_KEY) || 'null');
let store = null;
let view = config ? 'home' : 'welcome';
let step = 1;
localStorage.removeItem('lifelad.spike.tok'); // chiave lasciata dalle pagine di prova, tolte il 31/12
const DRAFT_REPO = 'paolosbalchiero/lifelad';
let draft = { repo: DRAFT_REPO, token: '', expires: addDays(todayIso(), 30) };
let error = '';
let busy = false;
let sheet = false;
let signOutArmed = false;
let syncTimer = null;
let lastUndo = null;
// Giorno guardato in Oggi scorrendo la barra; null = oggi.
let viewDay = null;
// Brief del mattino: quale elenco è aperto; tolto e prima volta visto restano su questo dispositivo.
// Stamattina e Stasera: fogli che si aprono da soli in Oggi. Tirati giù senza Visto (`dayLater`) tornano alla prossima apertura.
let dayLater = '', eveAll = false;
// La domenica viene prima di Stasera: un foglio alla volta, Stasera arriva dopo Visto (Pol, 29/12).
const daySheet = nowMs => briefView(snapshot(), nowMs) ? 'brief' : sundayView(sundayState(), nowMs) ? 'sunday' : eveningView(snapshot(), nowMs) ? 'evening' : '';
const sundayState = () => ({ ...snapshot(), days: store.all('days') });
// "Non adesso" sugli impegni finiti: solo su questo dispositivo e solo per oggi, l'impegno resta fuori posto (regole §10).
const ASKED_KEY = 'lifelad.askedEv';
const askedNo = day => { let x = null; try { x = JSON.parse(localStorage.getItem(ASKED_KEY)); } catch {} return x?.day === day ? x.no || [] : []; };
const askedAdd = (day, id) => localStorage.setItem(ASKED_KEY, JSON.stringify({ day, no: [...new Set([...askedNo(day), id])] }));
// "Non qui" sul pasto: vale per oggi, su questo dispositivo.
const COOK_KEY = 'lifelad.cook';
const cookNo = day => { let x = null; try { x = JSON.parse(localStorage.getItem(COOK_KEY)); } catch {} return x?.day === day ? x.no || [] : []; };
// CookLAD guasto non deve fermare Oggi (docs/piattaforma.md): sparisce solo la sua scheda.
const cookHtml = (st, now) => { try { const v = cookView(st, now, cookNo(gameDay(now))); return v ? cookCard(v) : ''; } catch (e) { console.warn('cook', e); return ''; } };
let toastTimer = null;
let celebrate = null;
let current = null;
let paintedMinute = -1;
let dayOpen = false;
let openId = null;
let sheetTab = 'steps';
// Il sentiero (core/trail.js): una pila di schede per pagina. openId, placeOpen e sheetTab sono sempre la scheda davanti.
const NAV_KEY = 'lifelad.nav';
let trails = emptyTrails(), pageY = {}, under = {}, meOf = null, mapAt = null;
const meShown = () => meOf !== null && meOf === tab;
const topCard = () => trails[tab].at(-1) || null;
const syncTop = () => { const c = topCard(); openId = c?.k === 'm' ? c.id : null; placeOpen = c && c.k !== 'm' ? c : null; sheetTab = c?.view || 'steps'; };
let tab = 'today';
let query = '';
let filters = {};
let resLimit = 30;
let stillOpen = false; // le storyline finite, dietro il ✓ dell'alveare
let roadOpen = null, lensOpen = false; // Missioni: storyline dell'alveare aperta, ricerca
let showClosed = false;
let openStories = new Set();
let monthOff = 0;
let showLog = false;
let agView = 'list';
let nextOpen = false;
let lateOpen = null;
let calDay = null;
let moveId = null;
let askQueue = [];
let askTot = 0;
// Mappa
const MAPSHOW_KEY = 'lifelad.mapShow';
let files = null;
let mapView = null, mapSheet = null;
let mapBase = null;
let mapBaseState = 'idle';
let tracks = { state: 'idle', walks: null };
// Cosa si vede: mappa, tipi di posto accesi, strade (all, w, b, off). Le scelte di prima della v56 non valgono più.
const MAP0 = { v: 2, mode: 'explore', kinds: 'all', trk: 'all', tk: 'all' };
let mapShow = (() => { try { const s = JSON.parse(localStorage.getItem(MAPSHOW_KEY)); return s?.v === 2 ? { ...MAP0, ...s } : { ...MAP0 }; } catch { return { ...MAP0 }; } })();
const setShow = part => { mapShow = { ...mapShow, ...part }; localStorage.setItem(MAPSHOW_KEY, JSON.stringify(mapShow)); paint(); };
let mapStop = null, mapLine = null;
let mapSel = null;
let mapFocus = null;
let mapQi = 0;
let outAll = false;
let placeOpen = null;
let peopleAll = false;
const photos = {};
const photoAsked = new Set();
const HOME_W = 3.2;
// Il + e Modifica
let plus = null;
let skipPop = false;
// Oggi: Piccole cose e Non so che fare
let habAll = false;
let offOpen = false;
let prevStars = null;
let fixingDay = null;
// Personaggio, check-in, correzioni
let feelOpen = null; // il giorno in cui hai appena segnato l'energia: resta l'umore finché l'app è aperta
let meCard = null, trMode = 'd', trSel = null, wipOpen = false, trophyOpen = false, ladPage = null; // ladPage: la sezione di un LAD aperta (per ora 'cook') // meCard: la misura aperta a tutto schermo
let entryOpen = null;
let popped = null;
let idk = { sheet: false, energy: 0, ids: [], seen: [], left: 0, sos: [], moves: [] };
const PIN_KEY = 'lifelad.pin';
const getPin = () => JSON.parse(localStorage.getItem(PIN_KEY) || 'null');
const setPin = id => localStorage.setItem(PIN_KEY, JSON.stringify({ day: gameDay(Date.now()), id }));

const fmtDate = (iso, opts = { day: 'numeric', month: 'long' }) => new Date(iso).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', opts);
const fmtTime = iso => new Date(iso).toLocaleTimeString(lang() === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
const daysLeft = () => config?.expires ? Math.ceil((Date.parse(`${config.expires}T23:59:59`) - Date.now()) / 864e5) : null;

const startStore = () => {
  const [owner, repo] = config.repo.split('/');
  const github = createGitHub({ owner, repo, token: config.token });
  health = { github, busy: false };
  files = createPrivateFiles({ github, storage: localStorage });
  store = createStore({ github, storage: localStorage, collections: COLLECTIONS, version: APP_VERSION });
  store.subscribe(() => paint());
  const loaded = store.load().then(r => { pullHealth(); widgetTicks(); liveActions(); phoneReminders(); return r; });
  loadCatalog();
  return loaded;
};

const scheduleSync = () => {
  clearInterval(syncTimer);
  syncTimer = setInterval(() => { if (document.visibilityState === 'visible') store?.sync(); }, SYNC_MS);
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { dayLater = ''; Promise.resolve(store?.sync()).then(healthBack).then(widgetTicks).then(liveActions).then(phoneReminders); refreshMeteo(); } else if (current) { syncReminders(snapshot()); syncWidget(widgetState()); } });

// Guscio nativo, tappa 3: i dati del widget (gli stessi della schermata Oggi) e le spunte fatte dal widget.
const widgetState = () => ({ ...snapshot(), days: store.all('days') });
// Una spunta del widget si salva solo se il passo è ancora quello che il widget mostrava: se intanto è cambiato
// (fatto altrove, missione chiusa o tolta) non c'è più niente da fare e il guscio la dimentica.
// I promemoria di Siri diventano missioni (core/remind.js). Quelli collegati che risultano completati o cancellati fuori
// vanno da rivedere (game/remrev); quelli delle missioni chiuse in LifeLAD si completano.
const phoneReminders = () => takeReminders(linkedReminderIds(store.all('missions')), ({ open = [], status = {} }) => {
  let n = 0;
  for (const rem of Array.isArray(open) ? open : []) {
    const r = runAction(s => reminderWrites({ ...s, network: store.all('network') }, rem, Date.now()));
    if (r?.writes.length) n++;
  }
  runAction(s => reminderChanges(s, status, Date.now()));
  if (n) showToast(t(n === 1 ? 'rm.one' : 'rm.many', { n }));
  paint();
  return remindersToClose(store.all('missions'), status);
});
const widgetTicks = () => takeTicks(x => {
  const m = store?.all('missions')[x?.m];
  const st = m && nextStep(m);
  if (!st || st.t !== x.s) return true;
  const r = runAction(s => toggleStep(s, x.m, st.i, Number(x.t) || Date.now()));
  if (r?.summary.xp) showToast(t('started', { xp: r.summary.xp }), r.undo);
  return !!r;
});

// I tasti della Live Activity premuti ad app chiusa (Pol, 30/12/2026), applicati con la loro ora: Inizia fa partire il timer
// da lì, Ferma lo ferma (solo se è ancora quello della missione), Fatta la chiude. Già chiusa o tolta: niente da fare.
const liveActions = () => takeLive(x => {
  const s0 = snapshot(), m = s0.missions[x?.m], at = Math.min(Number(x?.t) || Date.now(), Date.now());
  if (!m || m.dropped || isDone(m, gameDay(at))) return true;
  const tm = s0.game?.timer;
  let r = null;
  if (x.k === 'start') { if (tm?.active && tm.missionId === x.m) return true; r = runAction(s => startTimer(s, x.m, Date.now(), undefined, at)); }
  else if (x.k === 'stop') { if (!tm?.active || tm.missionId !== x.m) return true; r = runAction(s => stopTimer(s, at)); }
  else if (x.k === 'done') r = runAction(s => closeMission(s, x.m, at, { force: true, anyway: true }));
  else return true;
  if (r && x.k === 'done') showMoto(r, x.m, at);
  return !!r;
});

const progressRow = n => `<div class="progress" aria-hidden="true">${[1, 2, 3].map(i =>
  `<svg viewBox="0 0 24 24" class="${i < n ? 'done' : i === n ? 'cur' : 'todo'}"><path d="M12 2 20.7 7v10L12 22 3.3 17V7Z"/></svg>`).join('')}</div>`;

const stepHeader = n => `<button class="backlink" data-act="back">${glyph.back}${t('back')}</button>
  <p class="mono muted">${t('stepOf', { n, total: 3 })}</p>${progressRow(n)}`;

const errorLine = () => error ? `<p class="error" role="alert">${glyph.warning}<span>${esc(error)}</span></p>` : '';

const screens = {
  welcome: () => `<section class="stack welcome grow">
    <div class="brand">${lad({ state: 'pronto', anim: 'hop', size: 88, label: 'Lad' })}<span class="mono">LifeLAD</span></div>
    <h1>${t('welcomeTitle')}</h1>
    <button class="bigcard" data-act="begin"><b>${t('connectTitle')}</b><span class="muted">${t('connectText')}</span></button>
    <div class="grow"></div>
    <div class="langs">${LANGS.map(l => `<button class="pill${l === lang() ? ' on' : ''}" data-act="lang" data-lang="${l}">${l.toUpperCase()}</button>`).join('')}</div>
  </section>`,

  step1: () => `<section class="stack grow">${stepHeader(1)}
    <h1>${t('keyTitle')}</h1>
    <ol class="steps">${t('keySteps').map(s => `<li>${esc(s)}</li>`).join('')}</ol>
    <a class="secondary" href="${TOKEN_URL}" target="_blank" rel="noopener">${t('openGitHub')}</a>
    <div class="grow"></div>
    <button class="primary" data-act="next">${t('next')}</button>
  </section>`,

  step2: () => `<section class="stack grow">${stepHeader(2)}
    <h1>${t('pasteTitle')}</h1>
    <label class="field"><span>${t('keyLabel')}</span><input id="token" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="github_pat_…" value="${esc(draft.token)}"></label>
    <label class="field"><span>${t('repoLabel')}</span><input id="repo" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" value="${esc(draft.repo)}"></label>
    ${errorLine()}
    <div class="grow"></div>
    <button class="primary" data-act="check"${busy ? ' disabled' : ''}>${busy ? t('checking') : t('check')}</button>
  </section>`,

  step3: () => `<section class="stack grow">${stepHeader(3)}
    <h1>${t('expiryTitle')}</h1>
    <label class="field"><span>${t('expiryLabel')}</span><input id="expires" type="date" value="${esc(draft.expires)}" min="${todayIso()}"></label>
    <div class="grow"></div>
    <button class="primary" data-act="finish">${t('start')}</button>
  </section>`,

  loading: () => `<section class="stack loading grow">
    ${lad({ state: 'pronto', anim: 'sway', size: 96, label: 'Lad' })}
    <p class="mono muted">${t('loading')}</p>
    ${errorLine()}
  </section>`,

  home: () => `<div class="home">
    <aside class="side"><button id="sideLad" class="sidelad" data-act="openMe" aria-label="Lad"></button><div id="sideThink"></div><button class="sideplus" data-act="plusOpen">${glyph.plus}<span>${t('plus.open')}</span></button><nav class="sidenav" aria-label="LifeLAD">${navItems('si', tab)}</nav><span class="mono small muted sidefoot" id="sideData"></span></aside>
    <section class="main">
      <div class="top"><span class="mono small muted" id="dataAt"></span>
        <span><span id="warnSlot"></span><button class="iconbtn" data-act="settings" aria-label="${t('settings')}">${glyph.gear}</button></span></div>
      <div id="warnPop"></div>
      <div id="updSlot"></div>
      <div class="head"${tab === 'today' || tab === 'agenda' ? '' : ' hidden'}><button id="ladSlot" class="ladbtn" data-act="openMe" aria-label="Lad"></button><div class="htl"><h1 id="day" data-act="dayAgenda" role="button" tabindex="0"></h1><div id="thinkSlot"></div></div><div id="lineSlot"></div></div>
      <p class="mono small muted status" id="status"></p>
      <div id="body" class="body${tab === 'today' ? '' : tab === 'missions' ? ' mis' : tab === 'map' ? ' mp' : ' ag'}"></div>
    </section>
    <button class="plusfab" data-act="plusOpen" aria-label="${t('plus.open')}">${glyph.plus}</button>
    <div id="meSlot"></div>
    <div id="mcSlot"></div>
    <div id="wipSlot"></div>
    <div id="daySlot"></div>
    <div id="agAddSlot"></div>
    <div id="pickSlot"></div>
    <div id="detSlot"></div>
    <div id="sheetSlot"></div>
    <div id="askSlot"></div>
    <div id="plusSlot"></div>
    <div id="idkSlot"></div>
    <div id="offSlot"></div>
    <div id="fitSlot"></div>
    <div id="toast" class="toast" role="status" aria-live="polite"></div>
  </div>${sheet ? settingsSheet() : ''}`
};

const armSignOut = async () => {
  const s = store;
  if (s?.status.pending) await Promise.race([s.flush(), new Promise(r => setTimeout(r, 8000))]);
  if (s !== store || !sheet) return;
  signOutArmed = s?.status.pending ? 'lose' : 'ok';
  render();
};

const settingsSheet = () => {
  const d = daysLeft();
  const st = store?.status ?? { state: 'idle', pending: 0 };
  return `<div class="veil" data-act="closeSheet"><div class="sheet" role="dialog" aria-label="${t('settings')}" data-stop>
    <div class="sheethead"><h2>${t('settings')}</h2><button class="iconbtn" data-act="closeSheet" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="row"><b>${t('key')}</b><span class="val"><span class="mono">${d !== null && d < 0 ? t('expired') : t('expiresOn', { date: fmtDate(config.expires) })}</span>${d !== null && d >= 0 ? `<span class="mono small muted">${t('inDays', { n: d })}</span>` : ''}</span></div>
    <div class="row"><b>${t('repo')}</b><span class="mono">${esc(config.repo)}</span></div>
    <div class="row"><b>${t('version')}</b><span class="mono">${APP_VERSION.replace('lifelad-', '')}</span></div>
    <div class="row"><span class="mono small muted">${t(`status.${st.state}`)}${st.pending ? ' · ' + t('pending', { n: st.pending }) : ''}</span></div>
    <div class="row"><button class="rowbtn" data-act="refresh">${t('refresh')}</button></div>
    <div class="row"><button class="rowbtn" data-act="changeKey">${t('changeKey')}</button></div>
    <div class="row"><b>${t('language')}</b><span class="langs">${LANGS.map(l => `<button class="pill${l === lang() ? ' on' : ''}" data-act="lang" data-lang="${l}">${l.toUpperCase()}</button>`).join('')}</span></div>
    <div class="row"><button class="rowbtn danger" data-act="signOut">${signOutArmed === 'lose' ? t('signOutLose', { n: st.pending }) : signOutArmed ? t('signOutConfirm') : t('signOut')}</button></div>
  </div></div>`;
};

// Dal widget: #m=<id> apre la scheda della missione, una volta, appena i dati ci sono; #t=<schermata> la apre ('me' = Personaggio), #d=<giorno> apre l'Agenda su quel giorno.
// #m=<id>&a=move apre direttamente Sposta (Sposta della Live Activity, Pol 30/12/2026).
let deepId = null, deepAct = null;
const readDeep = () => {
  const q = new URLSearchParams(location.hash.slice(1));
  const id = q.get('m'), tb = q.get('t'), dy = q.get('d');
  if (!id && !tb && !dy) return;
  if (id) { deepId = id; deepAct = q.get('a') === 'move' ? 'move' : null; }
  if (['today', 'missions', 'agenda', 'map'].includes(tb)) setTimeout(() => goTab(tb));
  if (tb === 'me') setTimeout(() => { if (tab !== 'today') goTab('today'); if (!meShown()) openMe(); });
  if (/^\d{4}-\d\d-\d\d$/.test(dy || '')) setTimeout(() => { if (tab !== 'agenda') goTab('agenda'); agMode = 'pile'; agMonthOpen = null; agJumpTo = dy; paint(); });
  history.replaceState(history.state, '', location.pathname + location.search);
};
readDeep();
addEventListener('hashchange', () => { readDeep(); if (deepId) paint(); });

const snapshot = () => ({
  missions: store.all('missions'), log: store.all('log'), game: store.all('game'),
  weeks: store.all('weeks'), places: store.all('places'), pantry: store.all('pantry'), days: store.all('days')
});

const claudeUrl = (q = t('claudeAsk')) => `https://claude.ai/code/new?repo=${encodeURIComponent(config.repo)}&q=${encodeURIComponent(q)}`;
// Il + (review del 24/12): racconta a Claude, oppure segna veloce col + di prima.
let plusPick = false;
const paintPick = () => {
  const slot = document.getElementById('pickSlot');
  if (!slot) return;
  slot.innerHTML = !plusPick ? '' : `<div class="veil ask-veil" data-act="pickShut"><div class="ask pick" role="dialog" aria-modal="true" aria-labelledby="pkT" data-act="noop">
    <div class="row1"><b id="pkT">${t('pk.title')}</b><button class="x" data-act="pickShut" aria-label="${t('close')}">${glyph.close}</button></div>
    <a class="go" href="${esc(claudeUrl(t('pk.q', { v: new Date().toLocaleString(lang() === 'en' ? 'en-GB' : 'it-IT', { timeZone: 'Europe/Rome', weekday: 'short', day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }) })))}" target="_blank" rel="noopener" data-act="pickShut">${t('pk.claude')}</a>
    <button class="done" data-act="plusQuick">${glyph.plus}<span>${t('pk.quick')}</span></button>
  </div></div>`;
};

// Le bollicine salgono quando compaiono, poi restano ferme (si ridisegnano solo se cambiano); tornando in pari scoppiano.
const setThought = (id, html, burst) => {
  const slot = document.getElementById(id);
  if (slot.thought === html) return;
  slot.thought = html;
  if (html || !burst || !slot.firstElementChild) { slot.innerHTML = html; return; }
  slot.firstElementChild.classList.add('burst');
  setTimeout(() => { if (!slot.thought) slot.innerHTML = ''; }, 600);
};

// Il Lad di Oggi è uno solo (ui/ladmotion.js): sta in testata e, aperta la schermata di una tessera, ci si trasferisce.
const theLad = createLad(78), sideLadEl = createLad(56);
const LAD_BIG = 132;
let ladTrip = false; // in viaggio tra la testata e una schermata
const moodOf = (today, card = tileCard) => {
  if (celebrate) return { mood: celebrate.family };
  const d = tileData;
  return ladMood({ card, sel: tab === 'today' ? lineSel : null, line: today?.line, shown: lineDay?.line ?? today?.line, missions: store?.all('missions') || {}, energy: d?.energy, story: d?.stories.find(s => s.name === tileStory)?.fam, meteo: d?.meteo, night: sunElevation(Date.now()) < -4 });
};
const moodLad = (today = current, card = tileCard) => {
  const { mood, arg, rest } = moodOf(today, card), state = today?.lad ?? 'pronto';
  for (const l of [theLad, sideLadEl]) { l.state(state, STATE_ANIM[state]); l.set(mood, arg, !!rest); }
  if (celebrate && celebrate.at !== ladParty) { ladParty = celebrate.at; theLad.play('hop'); sideLadEl.play('hop'); }
};
let ladParty = null;
const seatLad = () => {
  if (!ladTrip) {
    const seat = document.getElementById('tclad') || document.getElementById('ladSlot');
    if (seat && theLad.el.parentNode !== seat) { theLad.size(seat.id === 'tclad' ? LAD_BIG : 78); seat.replaceChildren(theLad.el); }
  }
  const side = document.getElementById('sideLad');
  if (side && sideLadEl.el.parentNode !== side) side.replaceChildren(sideLadEl.el);
};

let swipe = null, daySwipe = null, paintLater = false, detail = null, nightDrag = false, health = null;
// La barra del giorno con la sua nuvoletta. Si riscrive solo se cambia qualcosa: a ogni sincronizzazione la nuvoletta
// rifaceva l'ingresso (Pol, 28/12). L'ingresso c'è solo quando la apre un tocco (tapLine), l'uscita sempre (bubMove).
let lineDay = null, lineOf = null;
// Da aprire da sola: prima l'impegno finito e non segnato ("l'hai fatto?", Pol 25/12), poi il prossimo impegno. Chiusa resta
// chiusa finché sono gli stessi; con "No" l'impegno non lo chiede più oggi (resta fuori posto).
const autoLine = today => [endedOnLine(today.line, askedNo(today.day)), nextOnLine(today.line)].filter(Boolean);
// Le nuvolette compaiono e spariscono con lo stesso movimento, al contrario (Pol, 28/12): si aprono dalla punta come una
// tendina e si richiudono lì, e quello che sta sotto le segue senza saltare. `draw` ridisegna; `ref` è il primo elemento sotto,
// da cui si misura lo spostamento vero.
// Safari su iPhone può ignorare il blocco dello zoom scritto nella pagina: qui si fermano anche i suoi gesti, e il pizzico del trackpad.
for (const ev of ['gesturestart', 'gesturechange']) document.addEventListener(ev, e => e.preventDefault(), { passive: false });
document.addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
const BUB_MS = 200;
const bubMove = (slot, q, ref, draw, { enter = true } = {}) => {
  const find = () => slot?.querySelector(`${q}:not(.bye)`), y = () => ref()?.getBoundingClientRect().top ?? 0;
  const old = find(), from = y(), oldH = old?.offsetHeight, oldBg = old && getComputedStyle(old).backgroundColor, idx = old ? [...old.parentElement.children].filter(x => !x.matches('.bye')).indexOf(old) : -1;
  draw();
  const now = find();
  if (!slot || old === now) return;
  slot.getAnimations().forEach(a => a.cancel());
  slot.querySelectorAll('.bye').forEach(x => x.remove());
  if (!motionOk() || (now && !old && !enter)) return;
  // Da una all'altra il riquadro è lo stesso: altezza e colore cambiano insieme e il resto lo segue, senza buchi (Pol, 28/12).
  if (now && old) {
    const h = now.offsetHeight, opt = { duration: BUB_MS, easing: 'ease-out' }, cut = 'inset(-14px -14px -8px round 14px)';
    if (h !== oldH) now.animate([{ height: `${oldH}px`, minHeight: 0, clipPath: cut }, { height: `${h}px`, minHeight: 0, clipPath: cut }], opt);
    if (!enter) return;
    now.animate([{ backgroundColor: oldBg }, { backgroundColor: getComputedStyle(now).backgroundColor }], opt);
    for (const x of now.children) x.animate([{ opacity: 0 }, { opacity: getComputedStyle(x).opacity }], opt);
    return;
  }
  const to = y(), rad = getComputedStyle(now || old).borderTopLeftRadius || '14px', clip = (px, side = 0) => `inset(-14px ${side}px ${px}px ${side}px round ${rad})`, opt = { duration: BUB_MS, easing: 'ease-out' };
  const el = now || old;
  if (!now) {
    // Quella che se ne va resta il tempo del movimento: non si tocca e non ha più id (salvo le sfumature del cielo).
    el.classList.add('bye');
    el.inert = true;
    el.setAttribute('aria-hidden', 'true');
    for (const x of [el, ...el.querySelectorAll('[id]')]) if (!x.closest('defs')) x.removeAttribute('id');
    const box = slot.querySelector('.dline') || slot;
    box.insertBefore(el, box.children[idx] || null);
  }
  const base = parseFloat(getComputedStyle(el).marginBottom) || 0, full = y(), h = el.offsetHeight;
  const a = { marginBottom: `${base + from - full}px` }, b = { marginBottom: `${base + to - full}px` };
  const shut = { clipPath: clip(h), transform: 'scale(.94)' }, open = { clipPath: clip(-8, -14), transform: 'none' };
  const look = now ? [shut, open] : [open, shut];
  el.animate([a, b], { ...opt, fill: now ? 'none' : 'forwards' });
  const last = el.animate(look, { ...opt, fill: now ? 'none' : 'forwards' });
  if (!now) last.onfinish = () => el.remove();
};
let lineWas = '';
const paintLine = (enter = false) => {
  const today = current, dayV = lineDay;
  // Giorno nuovo (dopo le 5): la nuvoletta di ieri non resta.
  if (lineOf && lineOf !== today.day) { lineSel = null; lineSkip.clear(); }
  lineOf = today.day;
  // Quella aperta da sola segue la giornata; quella aperta da un tocco resta finché non si ritocca lo stesso punto (Pol, 28/12).
  if (!dayV && (lineSel === null || lineSel.auto)) {
    const nx = autoLine(today).find(e => !lineSkip.has(e.id));
    lineSel = nx ? { k: 'e', id: nx.id, auto: true } : null;
  }
  const slot = document.getElementById('lineSlot'), key = `${tab}|${dayV?.day ?? today.day}`, same = key === lineWas;
  lineWas = key;
  const draw = () => setHtml(slot, tab === 'today' ? dayLine(dayV?.line ?? today.line, store.all('missions'), dayV?.day ?? today.day, lineSel) : '');
  // Cambiando giorno o schermata si muove già tutto: niente tendina.
  if (same) bubMove(slot, '.dbub', () => document.getElementById('body'), draw, { enter }); else draw();
};
// Toccare un blocco, uno spillo o la striscia del cielo tocca solo la barra: il resto della schermata resta fermo.
const tapLine = (k, id) => {
  lineSel = lineSel && lineSel.k === k && String(lineSel.id) === id ? null : { k, id };
  // Chiusa da un tocco non ne apre un'altra al suo posto.
  if (!lineSel) { if (k === 'e') lineSkip.add(id); if (current) for (const e of autoLine(current)) lineSkip.add(e.id); }
  if (daySwipe?.busy()) { paintLater = true; return; }
  paintLine(true);
  moodLad();
};

const paint = () => {
  if (view !== 'home' || !store) return;
  if (ladTrip || agDrag || tileDrag || trayDrag || agMoving || swipe?.busy() || daySwipe?.busy() || tileScroll || tileTouch || nightDrag || openPicker()) { paintLater = true; return; }
  const st = store.status;
  const $ = id => document.getElementById(id);
  if (!$('body')) return;
  const missions = store.all('missions');
  const loaded = Object.keys(missions).length > 0;
  const dataAt = st.lastSync ? t('dataAt', { date: fmtDate(st.lastSync), time: fmtTime(st.lastSync) }) : t('noData');
  // In cima solo se i dati sono vecchi (più di un'ora) o la sincronizzazione ha problemi (review del 24/12).
  const stale = !st.lastSync || Date.now() - st.lastSync > 3600e3 || store?.status.state !== 'ready';
  $('dataAt').textContent = stale ? dataAt : '';
  $('sideData').textContent = dataAt;
  const d = daysLeft();
  const warn = st.unsaved ? t('unsaved') : st.state === 'auth' ? t('keyBroken') : d !== null && d <= WARN_DAYS ? t('keyExpiring', { n: Math.max(d, 0) }) : '';
  $('warnSlot').innerHTML = warn ? `<button class="iconbtn" data-act="warn" aria-label="${esc(warn)}">${glyph.warning}</button>` : '';
  $('warnSlot').dataset.text = warn;
  $('updSlot').innerHTML = updateReady ? `<button class="updbar" data-act="appUpdate">${t('appUpdate')}</button>` : '';
  $('status').textContent = st.state === 'ready' && !st.pending ? '' : t(`status.${st.state}`) + (st.pending ? ' · ' + t('pending', { n: st.pending }) : '');
  $('day').textContent = dayTitle(todayIso());
  if (!loaded) return;
  const today = buildToday({ ...snapshot(), days: store.all('days'), seasons: store.all('seasons'), nowMs: Date.now(), pin: getPin() });
  current = today;
  // Guscio nativo: notifiche e widget seguono i dati (si rimandano solo se cambiano).
  syncSoon(widgetState);
  const dayV = tab === 'today' && viewDay && viewDay !== today.day ? dayView({ ...snapshot(), days: store.all('days') }, viewDay, Date.now()) : null;
  if (!dayV && tab === 'today') viewDay = null;
  paintedMinute = Math.floor(Date.now() / 60000);
  // Ricercato (regole §10): tornando a 0 stelle il Lad lo dice.
  const backOnTrack = prevStars > 0 && today.wanted.stars === 0;
  prevStars = today.wanted.stars;
  if (backOnTrack) setTimeout(() => { haptic('done'); showToast(t('o.backOnTrack')); replayLad(); }, 300);
  $('day').textContent = dayTitle(dayV?.day ?? today.day);
  const thought = wantedLine(today.wanted);
  setThought('thinkSlot', dayV ? '' : thought, backOnTrack);
  setThought('sideThink', thought, backOnTrack);
  lineDay = dayV;
  paintLine();
  // Tono dell'ora tolto (Pol, 24/12): al suo posto l'arco delle ore di luce.
  const nowM = today.now ? missions[today.now.id] : null;
  if (dayV) $('body').innerHTML = dayBody(dayV, { missions, wanted: new Set(today.wanted.missions) });
  else if (tab === 'today') {
    const now = Date.now();
    const waits = waitingList(missions, today.day, now);
    const days = store.all('days');
    // La notte la mette il Watch: la riga c'è solo dopo le 8, se manca o se c'è da scegliere. Energia e umore a qualsiasi ora.
    const mine = days[today.day] || {};
    const feel = mine.energy == null || (mine.mood == null && feelOpen === today.day) ? feelRow(today.day, mine) : '';
    const nightTop = feel + (mine.watch || (nightMissing(mine) && new Date(now).getHours() >= 8) ? nightRow(today.day, mine) : '');
    $('body').innerHTML = `<div class="colnow">${tilesHtml(today)}${nightTop}${waitStrips(waits, missions, now)}${cookHtml(snapshot(), now)}${nowM ? (nowEnter ? '<div class="nenter">' : '<div>') + nowCard(nowM, { day: today.day, timer: today.timer, why: today.now.source === 'queue' ? { kind: 'queue' } : today.now.why, missions }) + '</div>' : idkCard(idk, missions)}</div>
    <div class="colday">${today.picks.length ? thenSection(today.must, missions, { title: t('mustDo'), day: today.day }) + thenSection(today.picks.filter(id => id !== today.now?.id).map(id => ({ id, why: id === today.star ? { kind: 'follow', story: missions[id].story } : null })), missions, { title: t('picked'), n: today.picks.length, hours: true }) : thenSection(today.then, missions)}${habitsSection(habitList(store.all('log'), now), { all: habAll, popped })}</div>
    <div class="colcon">${nowM ? idkLink() : ''}</div>`;
    popped = null;
    tilesReady();
  } else if (tab === 'missions') paintMissions(today);
  else if (tab === 'map') paintMap(today);
  else paintAgenda();
  paintMe(today);
  if (deepId && missions[deepId]) { const id = deepId, act = deepAct; deepId = null; deepAct = null; setTimeout(() => { if (act === 'move') { moveId = id; paintMove(); return; } trails[tab] = []; syncTop(); openSheet(id); }); }
  paintSheet();
  paintAsk();
  paintIdk();
  const own = tab === 'today' && !lineDay && !deepId && document.visibilityState === 'visible' && !appBusy() ? daySheet(Date.now()) : '';
  if (own && own !== dayLater) { offOpen = own; eveAll = false; history.pushState({ off: 1 }, ''); }
  paintOff(today);
  paintEntry();
  paintDetail();
  seatLad();
  moodLad(today);
  // La testata è completa solo ora: l'Agenda misura di nuovo lo spazio che le resta.
  if (tab === 'agenda' && !agMonthOpen) agSize();
};

const rowCtx = today => ({ day: today.day, missions: store.all('missions'), nowMs: Date.now(), wanted: new Set(today.wanted.missions), openStories, network: store.all('network') });

const offNow = () => offHoursList(store.all('missions'), current.day, Date.now());
const paintResults = () => {
  const out = document.getElementById('mres');
  if (!out || !current) return;
  const asked = lensOpen && !!(query.trim() || filters.blocked || filters.repeat || filters.done || filters.ctx || filters.off);
  let ids = asked ? filters.off && !query.trim() && !filters.blocked && !filters.repeat && !filters.done && !filters.ctx ? offNow() : findMissions(snapshot(), Date.now(), { q: query, ...filters }) : [];
  if (asked && filters.off) { const off = new Set(offNow()); ids = ids.filter(id => off.has(id)); }
  out.innerHTML = results(ids, rowCtx(current), { limit: resLimit, asked });
  document.getElementById('mtop').hidden = asked;
};

const paintSearch = () => {
  const box = document.getElementById('msearch');
  if (!box) return;
  box.hidden = !lensOpen;
  if (!lensOpen) { box.innerHTML = ''; return; }
  box.innerHTML = searchBox(missionsBoard(snapshot(), Date.now()), { ...filters, offN: offNow().length });
  const q = document.getElementById('q');
  q.value = query;
  q.addEventListener('input', () => { query = q.value; resLimit = 30; paintResults(); });
};

// Missioni: cosa posso fare ora (grill-me critico del 26/12, docs/design.md). Quello che non cambia non si ridisegna.
const setHtml = (el, html) => { if (el.shown === html) return false; el.shown = html; el.innerHTML = html; return true; };
let ngDone = false; // nel gruppo aperto, le fatte della storyline
const paintMissions = today => {
  const body = document.getElementById('body');
  if (body.dataset.k !== '*') {
    body.dataset.k = '*';
    body.innerHTML = '<div id="mhd" class="mhero"></div><div id="mstick" class="mstick"></div><div id="msearch"></div><div id="mres" class="blk res"></div><div id="mtop"></div>';
    paintSearch();
  }
  const st = snapshot(), now = Date.now(), top = document.getElementById('mtop');
  const ctx = { missions: st.missions, nowMs: now, day: today.day, doneOpen: ngDone };
  setHtml(document.getElementById('mhd'), missionsHero({ lensOpen }));
  setHtml(document.getElementById('mstick'), missionsStick());
  setHtml(top, missionsPage(missionsNow(st, now), ctx, { open: roadOpen, lead: settleBox(toSettle(st), st.missions) }));
  paintResults();
  stickMissions();
};
// La testata sottile compare quando quella grande è uscita dallo schermo.
const stickMissions = () => {
  const bar = document.getElementById('mstick'), hd = document.getElementById('mhd');
  if (bar && hd) { const on = tab === 'missions' && hd.getBoundingClientRect().bottom < 0; bar.classList.toggle('mson', on); bar.inert = !on; }
};
addEventListener('scroll', stickMissions, { passive: true });
const setLens = on => {
  lensOpen = on;
  if (!on) { query = ''; filters = {}; }
  resLimit = 30;
  paintSearch();
  paint();
  if (on) { window.scrollTo({ top: 0 }); document.getElementById('q')?.focus(); }
};

// Agenda (Pol, 28/12, docs/design.md "Agenda: settimana e pile"): si apre la settimana, sette barre di Oggi in verticale;
// toccando un giorno le tessere diventano le pile, tre giorni larghi con quello toccato al centro; toccando la data o il
// titolo tornano al loro posto. Il titolo della settimana apre il mese.
let agJumpTo = null, agOpenOn = null, agSel = null, agCols = null, agScrollT = null, agMonthOpen = null, agMode = 'week', agShown = null, agMoving = null;
const agMonday = d => addDays(d, -((new Date(`${d}T12:00:00Z`).getUTCDay() + 6) % 7));
// Un aggiornamento arrivato mentre le tessere si muovono si disegna alla fine.
const agLater = () => { if (paintLater) { paintLater = false; paint(); } };
const agSc = () => document.getElementById('gvSc');
const agTitle = () => { document.getElementById('day').textContent = agMonthOpen ? monthTitle(agMonthOpen) : dayTitle(agSel); };
const paintAgenda = () => {
  const st = { ...snapshot(), days: store.all('days') };
  agCols = agendaColumns(st, Date.now());
  const jumped = !!agJumpTo;
  if (agJumpTo) { agSel = agJumpTo; agJumpTo = null; }
  if (!agSel || agSel < agCols.from || agSel > agCols.to) agSel = agCols.today;
  const missions = store.all('missions'), body = document.getElementById('body');
  // Ridisegnando nella stessa vista (dati cambiati) si resta dove si era; entrando in una vista si va sul giorno.
  const key = `${agMode}|${!!agMonthOpen}`, same = agShown === key && !jumped && !!agSc();
  const keepX = agSc()?.scrollLeft, keepY = same && agMode === 'pile' ? new Map([...document.querySelectorAll('.gvpile')].filter(p => p.scrollTop).map(p => [p.dataset.box, p.scrollTop])) : null;
  body.innerHTML = agMonthOpen ? agendaMonth(agCols, agMonthOpen, agSel) : (agMode === 'pile' ? agendaPiles : agendaWeek)(agCols, agSel, { missions });
  agShown = key;
  agTitle();
  paintMove();
  paintAgAdd();
  if (agMonthOpen) return;
  agSize();
  const sc = agSc();
  if (same) sc.scrollLeft = keepX; else agTo(agSel, false);
  if (keepY) for (const p of document.querySelectorAll('.gvpile')) { if (keepY.has(p.dataset.box)) p.scrollTop = keepY.get(p.dataset.box); }
  // Entrando nelle pile, quella di oggi parte da adesso.
  else if (agMode === 'pile') { const p = sc.querySelector(`.gvpile[data-box="${agCols.today}"]`), n = p?.querySelector('.gvline, .gvfull'); if (n) p.scrollTop = n.offsetTop - p.clientHeight * .45; }
  sc.addEventListener('scroll', () => { if (agMode === 'pile') agCenter(); clearTimeout(agScrollT); agScrollT = setTimeout(agSettle, 140); }, { passive: true });
};
// La giornata intera sta nello schermo, tra la testata e la barra in basso.
const agSize = () => {
  const g = document.getElementById('gv');
  if (!g) return;
  const below = parseFloat(getComputedStyle(g.closest('.home')).paddingBottom) + parseFloat(getComputedStyle(g.closest('.main')).paddingBottom);
  g.style.height = `${Math.max(360, Math.floor(window.innerHeight - g.getBoundingClientRect().top - window.scrollY - below))}px`;
  const n = matchMedia('(min-width: 900px)').matches ? 5 : 3, w = Math.floor((g.clientWidth - 36 - 8 * (n - 1)) / n);
  g.style.setProperty('--gvw', `${w}px`);
  g.style.setProperty('--gvs', `${(g.clientWidth - w) / 2}px`);
};
addEventListener('resize', () => { if (tab === 'agenda' && agCols && !agMonthOpen) { agSize(); agTo(agSel, false); } }, { passive: true });
const agTo = (day, smooth = true) => {
  const sc = agSc(), el = sc?.querySelector(agMode === 'pile' ? `.gvcol[data-day="${day}"]` : `[data-wk="${agMonday(day)}"]`);
  if (!el) return;
  const r = el.getBoundingClientRect(), b = sc.getBoundingClientRect();
  sc.scrollTo({ left: sc.scrollLeft + (r.left + r.width / 2) - (b.left + b.width / 2), behavior: smooth && motionOk() ? 'smooth' : 'auto' });
};
// Il giorno scelto: segnato in cima alla sua colonna, nel titolo e nel cielo accanto alla settimana.
const agMark = day => {
  if (day === agSel) return;
  agSel = day;
  agSc()?.querySelector('.gvsel')?.classList.remove('gvsel');
  agSc()?.querySelector(`.gvcol[data-day="${day}"]`)?.classList.add('gvsel');
  const sky = document.getElementById('gvSky');
  if (sky) sky.style.background = skyDown(day, COL_START, COL_END);
  agTitle();
  haptic('tick');
};
// Nelle pile il giorno scelto è quello al centro, e il titolo lo segue mentre si scorre.
const agCenter = () => {
  const sc = agSc(), cols = sc?.children;
  if (!cols?.length || !sc.clientWidth || agDrag) return;
  const step = cols.length > 1 ? cols[1].offsetLeft - cols[0].offsetLeft : 1;
  agMark(cols[Math.max(0, Math.min(cols.length - 1, Math.round(sc.scrollLeft / step)))].dataset.day);
};
// Cambiando settimana: oggi se è lì, altrimenti lo stesso giorno della settimana.
const agSettle = () => {
  const sc = agSc();
  if (!sc?.clientWidth || agDrag) return;
  if (agMode === 'pile') { agCenter(); return; }
  const wk = sc.children[Math.round(sc.scrollLeft / sc.clientWidth)]?.dataset.wk;
  if (!wk || wk === agMonday(agSel)) return;
  const same = addDays(wk, Math.round((Date.parse(agSel) - Date.parse(agMonday(agSel))) / 864e5));
  agMark(agMonday(agCols.today) === wk ? agCols.today : same < agCols.from ? agCols.from : same > agCols.to ? agCols.to : same);
};
// Da una vista all'altra: le tessere scivolano al loro posto.
const agGo = (mode, day = agSel) => {
  if (agMoving) return;
  const box = document.getElementById('gv'), days = new Set(Array.from({ length: 21 }, (_, i) => addDays(day, i - 10)));
  const from = box && motionOk() && mode !== agMode ? snapAgenda(box, days) : null;
  agMode = mode; agSel = day; agMonthOpen = null; agShown = null;
  haptic('soft');
  paintAgenda();
  if (!from) return;
  const now = document.getElementById('gv'), mine = agMoving = {};
  morphAgenda(now, from, snapAgenda(now, days), mode === 'pile').finally(() => { if (agMoving === mine) agMoving = null; agLater(); });
};

// Il + di un giorno: cerca tra le aperte non bloccate, per data e storyline; scelta una, il foglio Sposta su quel giorno.
let agAdd = null;
const agAddCands = q => {
  const missions = store.all('missions'), day = gameDay(Date.now()), low = q.trim().toLowerCase();
  const mainAim = Object.fromEntries(Object.values(missions).filter(m => m.main && m.story).map(m => [m.story, m.aim || '']));
  return Object.values(missions)
    .filter(m => !isDone(m, day) && !m.dropped && !m.sos && m.type !== 'evento' && !m.tappa && !isBlocked(m, missions, Date.now()))
    .filter(m => !(agAdd?.eve && m.plan === agAdd.day))
    .filter(m => !low || [m.title, m.short, m.story].some(v => String(v || '').toLowerCase().includes(low)))
    .sort((a, b) => (a.due || mainAim[a.story] || '9999').localeCompare(b.due || mainAim[b.story] || '9999') || String(a.story || '~').localeCompare(String(b.story || '~')) || a.title.localeCompare(b.title))
    .slice(0, 40);
};
const paintAgAdd = () => {
  const slot = document.getElementById('agAddSlot');
  if (!slot) return;
  if (!agAdd) { if (slot.innerHTML) slot.innerHTML = ''; return; }
  if (slot.querySelector(`.agadd[data-mode="${agAdd.mode}"]`)) return;
  slot.innerHTML = agAddHtml(agAdd.day, agAdd.mode === 'menu' ? [] : agAddCands(agAdd.q), agAdd.q, agAdd.mode);
  slot.querySelector('.agadd').dataset.mode = agAdd.mode;
  const input = document.getElementById('agQ');
  input?.addEventListener('input', () => { agAdd.q = input.value; document.getElementById('agList').innerHTML = agAddList(agAddCands(agAdd.q)); });
};

// Gesti con la pressione lunga (420 ms):
// - su una programmata: la si trascina su un altro giorno (nella settimana anche su un'altra fase), al bordo scorre;
// - su una cosa fatta: nella settimana la si trascina in su o in giù per correggere l'ora, nella pila si apre la sua voce;
// - su uno spazio vuoto: il menu Scegli / Nuova su quel giorno (nella settimana anche su quella fase).
// Gli impegni non si trascinano (si spostano dal Calendar o dalla scheda).
let agDrag = null, agPressT = null, agPressAt = null, agDragEaten = 0, agHeld = false;
const agDragOff = () => { clearTimeout(agPressT); agPressT = null; };
const agFrac = (body, y) => { const r = body.getBoundingClientRect(); return (y - r.top) / r.height; };
const agDropAt = (x, y) => {
  const col = document.elementFromPoint(x, y)?.closest('#gvSc .gvcol[data-day]');
  if (!col) return null;
  const trk = col.querySelector('.gvtrk'), f = trk ? agFrac(trk, y) : -1;
  return { el: col, day: col.dataset.day, at: f >= 0 && f <= 1 ? phaseAtY(f).id : null };
};
const agLift = (el, kind, extra = {}) => {
  const r = el.getBoundingClientRect(), ghost = el.cloneNode(true);
  ghost.classList.add('agghost');
  ghost.classList.add(el.matches('.gvp') ? 'agpile' : 'agweek');
  Object.assign(ghost.style, { position: 'fixed', width: `${r.width}px`, height: `${r.height}px`, left: `${r.left}px`, top: `${r.top}px`, margin: 0 });
  document.body.appendChild(ghost);
  el.classList.add('aglift');
  agDrag = { kind, el, ghost, id: el.dataset.id, dx: agPressAt.x - r.left, dy: agPressAt.y - r.top, left: r.left, over: null, ...extra };
  document.documentElement.classList.add('agdragging');
  haptic('rigid');
};
root.addEventListener('touchstart', e => {
  if (tab !== 'agenda') return;
  if (e.touches.length > 1) return;
  const p = e.touches[0];
  agPressAt = { x: p.clientX, y: p.clientY };
  agDragOff();
  const plan = e.target.closest('#gvSc [data-drag][data-id]');
  const fix = !plan && e.target.closest('#gvSc .gvtrk [data-fix]');
  const done = !plan && !fix && e.target.closest('#gvSc .gvp[data-e]');
  const empty = !plan && !fix && !done && !e.target.closest('[data-key], .gvnight') && e.target.closest('#gvSc [data-box]');
  const today = agCols?.today;
  if (plan) {
    const m = store.all('missions')[plan.dataset.id], day = plan.closest('[data-day]')?.dataset.day;
    if (!m || m.type === 'evento' || (day && day < today)) return;
    agPressT = setTimeout(() => { agPressT = null; agLift(plan, 'plan'); }, 420);
  } else if (fix) {
    agPressT = setTimeout(() => { agPressT = null; agLift(fix, 'fix', { body: fix.closest('.gvtrk'), day: fix.closest('[data-day]').dataset.day }); }, 420);
  } else if (done) {
    agPressT = setTimeout(() => { agPressT = null; agHeld = true; haptic('rigid'); entryOpen = { day: done.dataset.eday, id: done.dataset.e }; history.pushState({ entry: 1 }, ''); paintEntry(); }, 420);
  } else if (empty) {
    const day = empty.dataset.box, at = empty.matches('.gvtrk') ? phaseAtY(agFrac(empty, p.clientY)).id : '';
    agPressT = setTimeout(() => { agPressT = null; agHeld = true; haptic('rigid'); agAdd = { day, at, q: '', mode: 'menu' }; paintAgAdd(); }, 420);
  }
}, { passive: true });
root.addEventListener('touchmove', e => {
  const p = e.touches[0];
  if (agPressT && Math.hypot(p.clientX - agPressAt.x, p.clientY - agPressAt.y) > 8) agDragOff();
  if (!agDrag) return;
  e.preventDefault();
  if (agDrag.kind === 'fix') {
    // Solo in verticale, dentro la sua colonna.
    const r = agDrag.body.getBoundingClientRect(), h = agDrag.ghost.offsetHeight;
    const top = Math.max(r.top - h + 2, Math.min(r.bottom - 2, p.clientY - agDrag.dy));
    agDrag.ghost.style.top = `${top}px`;
    const end = COL_START + Math.round(((top + h - r.top) / r.height) * (COL_END - COL_START) / 5) * 5;
    agDrag.end = Math.max(COL_START + 5, Math.min(COL_END, end));
    agDrag.ghost.dataset.at = clock(agDrag.end % 1440);
    return;
  }
  agDrag.ghost.style.left = `${p.clientX - agDrag.dx}px`;
  agDrag.ghost.style.top = `${p.clientY - agDrag.dy}px`;
  agEdge(p.clientX);
  const at = agDropAt(p.clientX, p.clientY);
  if (agDrag.over?.el !== at?.el || agDrag.over?.at !== at?.at) {
    agDrag.over?.el.classList.remove('agover');
    at?.el.classList.add('agover');
    if (at) haptic('tick');
    agDrag.over = at;
  }
}, { passive: false });
// Vicino al bordo del calendario i giorni scorrono da soli, uno alla volta.
let agEdgeT = null;
const agEdge = x => {
  const sc = agSc(), r = sc?.getBoundingClientRect();
  const dir = !r || !agDrag ? 0 : x < r.left + 26 ? -1 : x > r.right - 26 ? 1 : 0;
  if (!dir) { clearInterval(agEdgeT); agEdgeT = null; return; }
  if (agEdgeT) return;
  const pile = agMode === 'pile';
  const step = () => { const w = pile ? sc.children[1].offsetLeft - sc.children[0].offsetLeft : sc.clientWidth; sc.scrollBy({ left: dir * w, behavior: 'auto' }); haptic('tick'); };
  if (pile) step();
  agEdgeT = setInterval(step, pile ? 500 : 800);
};
const agDragEnd = e => {
  if (e?.touches?.length) return;
  clearInterval(agEdgeT); agEdgeT = null;
  agDragOff();
  // Alzando il dito dopo una pressione lunga il tocco non deve chiudere quello che si è appena aperto.
  if (agHeld) { agHeld = false; agDragEaten = Date.now(); }
  if (!agDrag) return;
  const d = agDrag;
  agDrag = null;
  agDragEaten = Date.now();
  d.ghost.remove();
  d.el.classList.remove('aglift');
  d.over?.el.classList.remove('agover');
  document.documentElement.classList.remove('agdragging');
  setTimeout(() => { agSettle(); agLater(); }, 60);
  if (d.kind === 'fix') {
    if (d.end == null) return;
    const date = d.end >= 1440 ? (() => { const x = new Date(`${d.day}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + 1); return x.toISOString().slice(0, 10); })() : d.day;
    const at = romeMs(date, d.end % 1440), { eday, e, close } = d.el.dataset;
    const r = runAction(s => close ? moveEntries(s, eday, [e, close], at) : editEntry(s, eday, e, { t: at }));
    haptic('soft');
    paint();
    if (r) showToast(t('me.fixed'), r.undo);
    return;
  }
  const over = d.over;
  if (!over || over.day < agCols.today) return;
  const m = store.all('missions')[d.id];
  haptic('soft');
  moveTo(d.id, { day: over.day, at: over.at ?? (m?.planAt || '') });
};
root.addEventListener('touchend', agDragEnd);
root.addEventListener('touchcancel', agDragEnd);
root.addEventListener('click', e => { if (agHeld || Date.now() - agDragEaten < 350) { e.stopPropagation(); e.preventDefault(); } }, true);

// Sposta: il foglio con giorno, fase della giornata e orario.
// `move` tiene quello che si sta scegliendo; il foglio si disegna una volta e poi si aggiornano solo i segni,
// così il dito sulla barra e i selettori di sistema non perdono mai il loro posto.
let move = null, movePreset = null;
const paintMove = () => {
  const slot = document.getElementById('daySlot');
  if (!slot) return;
  const m = moveId && store.all('missions')[moveId];
  if (!m) { move = null; if (slot.innerHTML && !entryOpen) slot.innerHTML = ''; return; }
  if (move?.id === moveId && slot.querySelector('.mvsheet')) return;
  const days = agendaDays(snapshot(), Date.now(), { back: 0, ahead: 13 }).days, today = days[0].day;
  const ev = m.type === 'evento', was = ev ? m.when?.slice(0, 10) : m.plan;
  const preset = movePreset; movePreset = null;
  move = { id: moveId, ev, today, had: !ev && !!m.plan, day: preset?.day || (was >= today ? was : days[1].day), at: preset?.at || (ev ? m.when?.slice(11, 16) || '' : m.plan >= today ? m.planAt || '' : '') };
  slot.innerHTML = moveHtml(m, { days });
  syncMove();
};
const setMove = next => { if (move) { Object.assign(move, next); syncMove(); } };
const syncMove = () => {
  const box = document.querySelector('.mvsheet');
  if (!box || !move) return;
  const m = store.all('missions')[move.id], now = gameMinute(Date.now()), month = Number((move.day || move.today).slice(5, 7)) - 1;
  const min = atMinute(move.at), on = min == null ? null : phaseOf(move.at) || phaseAt(min);
  const mark = (el, v) => { el.classList.toggle('on', v); el.setAttribute('aria-pressed', v); };
  for (const el of box.querySelectorAll('.mvd')) mark(el, el.dataset.day === move.day);
  for (const el of box.querySelectorAll('.mvp')) {
    const p = phaseOf(el.dataset.ph);
    mark(el, p === on);
    el.disabled = !move.day || !phaseFits(m, p, month) || (move.day === move.today && PHASES[PHASES.indexOf(p) + 1]?.start <= now);
  }
  box.querySelector('.mvname').textContent = on ? t(`ph.${on.id}`) : t('ag.allDay');
  box.querySelector('.mvat').textContent = min == null ? '' : clock(min);
  box.querySelector('#moveDay').value = move.day || '';
  if (document.activeElement?.id !== 'moveTime') box.querySelector('#moveTime').value = move.at && !phaseOf(move.at) ? move.at : '';
  box.querySelector('[data-act="moveGo"]').textContent = !move.day ? t('ag.planClear') : [dayWord(move.day), move.at && (phaseOf(move.at) ? t(`ph.${move.at}`) : move.at)].filter(Boolean).join(' · ');
};
const dayWord = day => day === gameDay(Date.now()) ? t('ag.today') : new Date(`${day}T12:00:00Z`).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', { weekday: 'short', day: 'numeric', ...(day.slice(0, 7) === todayIso().slice(0, 7) ? {} : { month: 'short' }), timeZone: 'UTC' });

const dayShort = day => new Date(`${day}T12:00:00Z`).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', { weekday: 'short', day: 'numeric', month: 'numeric', timeZone: 'UTC' });
const atText = at => phaseOf(at) ? `${t(`ph.${at}`)}, ${clock(phaseOf(at).start)}` : at;
// Spostare (Pol, 31/12, core/fit.js): la fine resta ferma, si chiede solo quando il tempo non torna o quando copre altro.
// `fit` tiene la domanda aperta. Finché non si sceglie niente è cambiato; chiudendo il foglio la missione resta dov'era.
// Da Modifica (`saved`) il salvataggio è già fatto: chiudere il foglio vuol dire tenerli insieme.
let fit = null;
const askFit = next => {
  fit = next;
  const slot = document.getElementById('fitSlot');
  if (!slot) return;
  // L'avviso di prima non copre le scelte.
  if (fit) { clearTimeout(toastTimer); document.getElementById('toast')?.classList.remove('on'); }
  slot.innerHTML = !fit ? '' : fit.ends ? endHtml(fit.state.missions, fit.id, fit.slot, fit.ends) : clashHtml(fit.state.missions, fit.id, fit.clash);
};
const moveTo = (id, { day, at = '', mins = null }) => {
  lateOpen = null;
  const p = planMove(snapshot(), id, { day, at, mins });
  if (!p) { paint(); return; }
  const next = { id, day, at, ...p };
  if (p.ask) { paint(); askFit(next); return; }
  const clash = p.slot && fitOptions(p.state, id, p.before);
  if (clash) { paint(); askFit({ ...next, ends: null, clash }); return; }
  endMove(next, null);
};
// Scrive spostamento e scelta insieme, con un solo Annulla.
const endMove = (f, choice) => {
  const r = f.base.length || choice?.set.length || choice?.drop.length ? runAction(s => applyFit(s, f.base, choice)) : { undo: { day: null, ids: [], missions: {} } };
  paint();
  if (!r) return;
  const undo = f.saved ? { ...r.undo, missions: { ...r.undo.missions, ...f.saved.missions } } : r.undo;
  if (f.saved && !choice?.redate) { showToast(t('plus.saved'), undo); return; }
  const slot = slotOf(store.all('missions')[f.id]), was = f.before && f.before.end - f.before.start;
  // Durata cambiata da sé perché la fine è rimasta ferma: un tocco per dire fino a che ora.
  const more = !choice && slot && was && !f.mins && slot.end - slot.start !== was
    ? { label: t('fit.more'), fn: () => { const st = snapshot(), now = slotOf(st.missions[f.id]); if (now) askFit({ id: f.id, day: f.day, at: f.at || slotClock(now.start), state: st, slot: now, ends: endOptions(st.missions, now, { start: now.start, end: now.start + was }) }); } } : null;
  showToast(t('ag.moved', { d: [f.day === gameDay(Date.now()) ? t('ag.today') : dayShort(f.day), slot ? hours(slot) : atText(f.at)].filter(Boolean).join(' · ') }), undo, more);
  if (choice?.redate) { moveId = choice.redate; paintMove(); }
};
const leaveFit = fn => { const box = document.querySelector('.fitsheet'), f = fit; if (!f || f.gone) return; f.gone = true; (motionOk() ? sheetOut(box) : Promise.resolve()).then(() => { askFit(null); fn(f); }); };
const pickFit = i => {
  if (!fit || fit.gone) return;
  if (fit.ends) { const e = fit.ends[i]; leaveFit(f => moveTo(f.id, { day: f.day, at: f.at, mins: e.mins })); return; }
  // Intanto i dati possono essere cambiati: si ricalcola e vale solo se la scelta è ancora quella.
  const o = fit.clash.options[i], s = snapshot(), r = fit.base.length ? applyFit(s, fit.base, null) : null;
  const now = o.k === 'both' ? o : fitOptions(r ? applyW(s, r.writes) : s, fit.id, fit.before)?.options.find(x => x.k === o.k);
  if (JSON.stringify(now) !== JSON.stringify(o)) { leaveFit(() => showToast(t('plus.failed'))); return; }
  leaveFit(f => endMove(f, o));
};
root.addEventListener('input', e => {
  if (e.target.id !== 'fitEnd' || !fit) return;
  const n = spanMins(slotClock(fit.slot.start), e.target.value), go = document.querySelector('[data-act="fitTime"]');
  go.disabled = !n;
  go.dataset.mins = n || '';
  go.textContent = n ? hours({ start: fit.slot.start, end: fit.slot.start + n }) : t('fit.ok');
});
// Conferma: il foglio esce come quando lo si trascina, poi la missione si sposta.
const doMove = () => {
  if (!move) return;
  const { id, day, at, today } = move, box = document.querySelector('.mvsheet');
  if (day && day < today) { showToast(t('ag.badDay')); return; }
  (motionOk() ? sheetOut(box) : Promise.resolve()).then(() => {
    moveId = null;
    paintMove();
    if (day) { moveTo(id, { day, at }); return; }
    const r = runAction(s => unplanMission(s, id));
    paint();
    if (r) showToast(t('ag.unplanned'), r.undo);
  });
};
// Le fasi: si tocca o si scorre il dito sulla barra. Ritoccando quella scelta si torna a tutto il giorno.
let barWas = null;
const barPick = e => {
  const bar = document.querySelector('.mvbar');
  const el = [...bar.querySelectorAll('.mvp')].find(x => { const r = x.getBoundingClientRect(); return e.clientX >= r.left - 2 && e.clientX <= r.right + 2; });
  if (el && !el.disabled && el.dataset.ph !== move.at) { barWas = null; setMove({ at: el.dataset.ph }); }
};
root.addEventListener('pointerdown', e => {
  const bar = e.target.closest('.mvbar');
  if (!bar || !move) return;
  bar.setPointerCapture(e.pointerId);
  barWas = move.at || null;
  barPick(e);
  bar.onpointermove = barPick;
  bar.onpointerup = bar.onpointercancel = ev => {
    bar.onpointermove = bar.onpointerup = bar.onpointercancel = null;
    if (ev.type === 'pointerup' && barWas && barWas === move?.at && !move.ev) setMove({ at: '' });
  };
});
for (const type of ['input', 'change']) root.addEventListener(type, e => {
  if (e.target.id === 'moveDay' && normalizeDay(e.target.value)) setMove({ day: normalizeDay(e.target.value) });
  else if (e.target.id === 'moveTime') setMove({ at: e.target.value });
});
// Le scelte rapide sotto la casella gialla: la prossima fase, domani, la matita (giorno e ora).
const moveOptions = id => {
  const m = store.all('missions')[id], q = quickMoves(m, Date.now());
  const two = (a, b) => `<span class="swo">${esc(a)}<small>${esc(b)}</small></span>`;
  return [
    q.later && { name: 'later', width: 122, label: `${t('ag.later')}: ${t(`ph.${q.later.phase}`)}`, html: two(t('ag.later'), t(`ph.${q.later.phase}`)) },
    q.tomorrow && { name: 'tomorrow', width: 82, label: t('ag.tomorrow'), html: two(t('ag.tomorrow'), dayShort(q.tomorrow.day).split(/[ ,]+/).slice(0, 2).join(' ').replace(/\/.*$/, '')) },
    { name: 'pick', width: 58, label: t('ag.moveDayTime'), html: glyph.pen }
  ].filter(Boolean);
};

const pickDay = d => {
  calDay = d;
  showLog = false;
  lateOpen = null;
  if (agView !== 'cal') { agView = 'cal'; const m = (Number(d.slice(0, 4)) - Number(todayIso().slice(0, 4))) * 12 + Number(d.slice(5, 7)) - Number(todayIso().slice(5, 7)); monthOff = m; window.scrollTo(0, 0); }
  paint();
};

// Mappa (tavola 8, B con "Da fare fuori"): la città e i percorsi si caricano una volta, il canvas resta vivo.
const loadMapBase = () => {
  if (mapBaseState !== 'idle') return;
  mapBaseState = 'loading';
  Promise.all([fetch('./map/streets.json').then(r => r.json()), fetch('./map/map.json').then(r => r.json()), fetch('./map/transit.json').then(r => r.json()).catch(() => null)])
    .then(([st, mp, tr]) => { mapBase = { streets: prepStreets(st), quarters: prepQuarters(mp), transit: tr && prepTransit(tr) }; mapBaseState = 'ready'; exCache = null; paint(); })
    .catch(() => { mapBaseState = 'fail'; const el = document.getElementById('mapLoad'); if (el) el.textContent = t('map.fail'); });
};

const readTracks = raw => ({ state: 'ready', walks: milanWalks(raw), rides: milanRides(raw) });
// Le strade accese si calcolano una volta, quando ci sono sia la città sia i percorsi.
const heatOf = kind => {
  if (!mapBase || tracks.state !== 'ready') return null;
  tracks.heat ??= streetHeat(mapBase.streets, tracks.walks, tracks.rides);
  return tracks.heat[kind] || null;
};

const loadTracks = () => {
  if (tracks.state !== 'idle' || !files) return;
  tracks = { state: 'loading', walks: null };
  files.get('programma/tracks.json')
    .then(async blob => { tracks = blob ? readTracks(JSON.parse(await blob.text())) : { state: 'none', walks: null }; exCache = null; paint(); })
    .catch(() => { tracks = { state: 'none', walks: null }; paint(); });
};

const loadPhoto = name => {
  if (!name || photoAsked.has(name) || !files) return;
  photoAsked.add(name);
  files.get(`programma/${name}`).then(blob => { if (blob) { photos[name] = URL.createObjectURL(blob); paint(); } }).catch(() => photoAsked.delete(name));
};

let exCache = null, exKey = '';
const explored = () => {
  if (!mapBase || tracks.state !== 'ready') return null;
  const gone = quarterDone(store.all('missions')), key = gone.join('|');
  if (!exCache || exKey !== key) { exCache = exploration(tracks.walks, mapBase.quarters, homeOf(store.all('places')), gone); exKey = key; }
  return exCache;
};

// Da dove si parte e si contano i minuti: dove sei, se la posizione è accesa e sei a Milano, altrimenti casa.
const herePt = () => geoState() === 'on' && geoPos && inMilan([geoPos.lat, geoPos.lon]) ? geoPos : null;
const homePt = () => { const h = homeOf(store.all('places')); return h ? project(h.lon, h.lat) : [0, 0]; };
const hereXy = () => { const p = herePt(); return p && project(p.lon, p.lat); };

const paintMap = today => {
  const body = document.getElementById('body');
  if (body.dataset.k !== 'map') {
    body.dataset.k = 'map';
    body.innerHTML = mapSkeleton();
    mapView?.destroy();
    mapSheet?.destroy();
    const wrap = document.getElementById('mapW');
    mapView = createMapView(wrap, {
      onPick: pickPin, onTransit: pickTransit,
      insets: () => { const top = wrap.querySelector('.mleg:not([hidden])') || wrap.querySelector('.mseg'); return { top: top.offsetTop + top.offsetHeight, bottom: mapSheet?.peek || 0 }; }
    });
    mapSheet = createMapSheet(document.getElementById('mapSheet'), { onMove: h => { wrap.style.setProperty('--peek', `${h}px`); mapView?.refresh(); } });
    loadMapBase();
    loadTracks();
    geoStart();
  }
  const st = { ...snapshot(), disc: store.all('disc'), catalog };
  const now = Date.now(), ex = explored(), home = homeOf(st.places), transit = mapShow.mode === 'transit';
  const todo = {};
  for (const m of Object.values(st.missions)) if (m.placeId && !isDone(m, today.day)) todo[m.placeId] = (todo[m.placeId] || 0) + 1;
  const pins = mapPins(st, today.day, now).map(p => ({ ...p, label: pinLabel(p, st), n: p.k === 'p' && !p.home ? todo[p.id] || 0 : 0 }));
  for (const d of Object.values(st.disc)) loadPhoto(d.photo);
  document.getElementById('mapW').classList.toggle('mz', transit);
  document.getElementById('mapSeg').innerHTML = mapSeg(mapShow.mode);
  const leg = document.getElementById('mapLeg');
  leg.innerHTML = transit ? transitLegend(mapShow.tk) : mapLegend(mapShow.kinds);
  document.getElementById('mapRt').innerHTML = mapButtons({ mode: mapShow.mode, trk: mapShow.trk, tracks: tracks.state === 'ready', geo: !!herePt() });
  const tr = mapBase?.transit || null, on = onlyTransit(tr, mapShow.tk);
  document.getElementById('mapAttr').textContent = `© OpenStreetMap · Comune di Milano${transit && tr ? ` ${tr.date.split('-').reverse().map(Number).join('/')}` : ''}`;
  const stop = tr && mapStop != null ? { ...tr.stops[mapStop], at: unproject(tr.stops[mapStop].p) } : null;
  const { peek, side } = transit ? transitSheet({ tr, on, from: hereXy() || homePt(), stop, line: mapLine })
    : exploreSheet({ out: outsideMissions(st, today.day, now), ctx: rowCtx(today), outAll, ex, qi: mapQi, disc: st.disc, catalog, from: herePt() || home, photos, progress: quarterProgress(catalog, st.disc) });
  document.getElementById('mapPeek').innerHTML = peek;
  document.getElementById('mapSide').innerHTML = side;
  mapSheet.sync();
  if (!mapBase) return;
  document.getElementById('mapLoad').hidden = true;
  const at = hereXy() || homePt();
  mapView.set({
    ...mapBase, transit: on, mode: mapShow.mode, kinds: mapShow.kinds, pins, sel: mapSel, focus: mapFocus,
    heat: mapShow.trk === 'off' ? null : heatOf(mapShow.trk), stop: transit && tr && mapStop != null ? tr.stops[mapStop] : null, line: transit ? mapLine : null,
    home: home ? homePt() : null, me: hereXy()
  }, mapAt || { cx: at[0], cy: at[1], w: HOME_W });
  if (mapAt) mapView.keep();
  mapAt = null;
};

// Mezzi: tocchi una fermata o una linea; fuori da tutto si torna alla mappa intera.
const pickTransit = (hit, fromList = false) => {
  // Dalle linee di una fermata se ne può scegliere una spenta: si riaccendono tutti i mezzi.
  if (hit?.line != null && mapShow.tk !== 'all' && mapBase.transit.lines[hit.line].k !== mapShow.tk) mapShow = { ...mapShow, tk: 'all' };
  mapStop = hit?.stop ? hit.stop.i : null;
  mapLine = hit?.line != null && hit.line !== mapLine ? hit.line : null;
  if (fromList) mapSheet?.set(false);
  paint();
  if (!mapView?.view || !mapBase?.transit) return;
  if (hit?.stop) mapView.center(hit.stop.p, fromList ? Math.min(mapView.view.w, 1.5) : mapView.view.w);
  else if (mapLine != null) {
    const b = mapBase.transit.lines[mapLine].paths.map(o => o.b);
    mapView.fit([Math.min(...b.map(o => o[0])), Math.min(...b.map(o => o[1])), Math.max(...b.map(o => o[2])), Math.max(...b.map(o => o[3]))]);
  }
};

const pickPin = pin => {
  mapSel = pin ? { k: pin.k, id: pin.id } : null;
  if (!pin) mapFocus = null;
  if (pin && mapView?.view) mapView.center(pin.xy);
  paint();
  if (!pin) return;
  if (pin.k === 'm') openSheet(pin.id);
  else openPlace(pin.k, pin.id);
};

const pinFromList = (k, id) => {
  const st = { ...snapshot(), disc: store.all('disc'), catalog };
  const pin = mapPins(st, todayIso(), Date.now()).find(p => p.k === k && p.id === id);
  if (pin) pickPin(pin);
  else openPlace(k, id);
};

const focusQuarter = name => {
  mapFocus = name;
  mapSheet?.set(false);
  const q = mapBase?.quarters.find(x => x.n === name);
  if (q && mapView?.view) mapView.center(q.c, 2.6);
  paint();
};

// Dove sono: accende la posizione la prima volta, poi ci torna.
let geoWait = false;
const goHere = () => {
  const xy = hereXy();
  if (xy) { mapView?.center(xy, Math.min(mapView.view.w, HOME_W)); return; }
  if (geoPos && geoState() === 'on') { showToast(t('map.away')); return; }
  geoWait = true;
  geoEnable();
};
const geoMoved = () => {
  if (tab !== 'map' || !mapView?.view) return;
  const xy = hereXy();
  if (geoWait && !xy) showToast(t('map.away'));
  if (xy && (geoWait || !mapView.touched)) mapView.center(xy, HOME_W);
  geoWait = false;
  mapView.me(xy);
  document.querySelector('[data-act="mhere"]')?.classList.toggle('here', !!xy);
};

// ---------- Il + e Modifica (tavola 10: anteprima A, la matita apre le righe B) ----------
const plusCtx = () => {
  const missions = store.all('missions');
  const stories = [...new Set(Object.values(missions).map(m => m.story).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return { missions, today: calendarDay(Date.now()), stories, places: store.all('places'), xp: draftXp(snapshot(), plus.draft, Date.now()) };
};

const reparse = () => {
  const before = `${plus.draft.kind}|${plus.draft.missionId}|${plus.draft.step}`;
  const p = parsePhrase(plus.text, { missions: store.all('missions'), network: store.all('network'), nowMs: Date.now(), context: plus.ctx });
  plus.draft = draftFromPhrase(p, plus.ctx);
  plus.candidates = p.candidates;
  plus.swap = before !== `${plus.draft.kind}|${plus.draft.missionId}|${plus.draft.step}`;
};

const paintPlus = (full = false) => {
  const slot = document.getElementById('plusSlot');
  if (!slot) return;
  if (!plus) {
    slot.innerHTML = '';
    document.documentElement.classList.remove('plus-open');
    return;
  }
  const body = document.getElementById('plusBody');
  if (full || !body) slot.innerHTML = plusSheetHtml(plus, plusCtx());
  else {
    const box = slot.querySelector('.msheet');
    const keep = box?.scrollTop ?? 0;
    redraw(body, plusBodyHtml(plus, plusCtx()));
    if (box) box.scrollTop = keep;
  }
  plus.swap = false;
  document.documentElement.classList.add('plus-open');
};

const growText = el => { el.style.height = 'auto'; el.style.height = `${Math.min(el.scrollHeight, 160)}px`; };

const openPlus = (ctx = {}, label = '') => {
  plus = { text: '', ctx, ctxLabel: label, draft: emptyDraft(ctx), candidates: [], view: 'preview', open: null, which: false, swap: false };
  history.pushState({ plus: 1 }, '');
  paintPlus(true);
  document.getElementById('plusText')?.focus();
};

const openEdit = (id, row = null) => {
  const m = store.all('missions')[id];
  if (!m) return;
  plus = { text: '', ctx: {}, ctxLabel: '', draft: draftFromMission(m), candidates: [], view: 'edit', open: row, stepOpen: null, which: false, swap: false };
  history.pushState({ plus: 1 }, '');
  paintPlus(true);
  if (row) requestAnimationFrame(() => document.querySelector('.prow.open')?.scrollIntoView({ block: 'center' }));
};

const closePlus = (fromHistory = false) => {
  if (!plus) return;
  plus = null;
  paintPlus(true);
  if (!fromHistory && history.state?.plus) { skipPop = true; history.back(); }
};

// Un campo della bozza, dai bottoni o dagli input.
const setField = (f, v) => {
  const d = plus.draft;
  if (f === 'at') { const dd = normalizeDay(String(v).slice(0, 10)); if (dd) d.at = romeMs(dd, Number(v.slice(11, 13)) * 60 + Number(v.slice(14, 16))); }
  else if (f === 'day') d.day = normalizeDay(v);
  else if (f === 'mins') { plus.anchor = null; d.mins = Number(v) > 0 ? Math.round(Number(v)) : null; }
  else if (f === 'weight') d.weight = Number(v);
  else if (f === 'event') {
    d.event = v === 'true';
    if (!d.event) return;
    // Un lavoro con giorno e ora che diventa impegno li tiene.
    if (d.plan) d.day = d.plan;
    d.time ||= /^\d\d:/.test(d.planAt || '') ? d.planAt : '09:00';
  }
  else if (f === 'plan') { d.plan = normalizeDay(v) || ''; if (!d.plan) d.planAt = ''; }
  // La fine resta ferma (core/fit.js); se il tempo non torna si tiene la durata, e la fine si corregge lì accanto. Si conta
  // sempre dall'orario di partenza: scrivendo l'ora passano anche valori a metà.
  else if (f === 'start') {
    plus.anchor ??= draftSlot(d);
    if (d.event) d.time = v || '09:00'; else d.planAt = v;
    d.mins ||= 60;
    const now = plus.anchor && draftSlot(d);
    if (now) d.mins = keepEnd(plus.anchor, now.start).mins || plus.anchor.end - plus.anchor.start;
  }
  else if (f === 'end') { plus.anchor = null; const n = spanMins(d.event ? d.time : d.planAt, v); if (n) d.mins = n; }
  else if (f === 'kind') {
    plus.swap = d.kind !== v;
    d.kind = v;
    if (v === 'new') { d.missionId = null; d.step = -1; d.mins ??= 30; }
    if ((v === 'done' || v === 'time') && !d.at) d.at = Date.now();
    if (v === 'time' && !d.mins) d.mins = 30;
    if (v !== 'done') d.step = -1;
    if (!d.title) d.title = cleanTitle(plus.text, { infinitive: true });
  } else if (f === 'link') {
    const u = String(v).trim();
    if (/^https?:\/\/\S+$/.test(u)) d.links = [...(d.links || []), { t: linkName(u) || u, u }];
  } else if (f === 'newStep') {
    if (String(v).trim()) d.steps = [...(d.steps || []), { t: String(v).trim(), done: false }];
  } else d[f] = v;
};

const toggleRow = (sel, key, prop) => {
  const was = plus[prop];
  plus[prop] = was === key ? null : key;
  document.querySelectorAll(sel).forEach(el => {
    const on = String(el.dataset.row ?? el.dataset.i) === String(plus[prop]);
    el.classList.toggle('open', on);
    el.querySelector('[aria-expanded]')?.setAttribute('aria-expanded', String(on));
  });
  if (plus[prop] !== null) setTimeout(() => {
    const row = document.querySelector(`${sel}.open`);
    if (row && !row.querySelector('.pedi')?.contains(document.activeElement)) row.querySelector('.pinp')?.focus({ preventScroll: true });
  }, 230);
};

// Elimina da Modifica: si chiude Modifica, poi la scheda (un passo indietro nel sentiero), poi la missione sparisce.
// Un passo alla volta: due "indietro" insieme si mangiano a vicenda `skipPop`.
const doDelete = id => {
  const go = () => {
    const r = runAction(s => deleteMission(s, id, Date.now()));
    paint();
    paintSheet();
    if (r) { haptic('soft'); showToast(t('plus.deleted', { v: r.summary.title }), r.undo); }
  };
  closePlus();
  setTimeout(() => {
    if (openId !== id) return go();
    backCard();
    setTimeout(go, 340);
  }, 80);
};

const doPlusGo = () => {
  const d = plus.draft;
  const missions = store.all('missions');
  if (!plusOk(d, missions)) return;
  if (d.kind === 'edit') {
    const id = d.missionId, before = slotOf(missions[id]);
    const r = runAction(s => updateMission(s, id, d));
    closePlus();
    const state = snapshot(), slot = slotOf(state.missions[id]), clash = r && slot && fitOptions(state, id, before);
    if (clash) askFit({ id, day: d.event ? d.day : d.plan, at: '', state, before, slot, base: [], clash, saved: r.undo });
    else if (r) showToast(t('plus.saved'), r.undo);
    return;
  }
  const r = runAction(s => applyDraft(s, d, Date.now()));
  closePlus();
  if (!r) { haptic('warn'); showToast(t('plus.failed')); return; }
  const sm = r.summary;
  if (sm.closedId) {
    const by = store.all('missions')[sm.closedId];
    if (by?.status === 'done') { askQueue = supersededBy(store.all('missions'), by, Date.now()); askTot = askQueue.length; }
    celebrate = { family: familyOf(by || {}), at: Date.now() };
    setTimeout(() => { celebrate = null; paint(); }, 2600);
  }
  paint();
  const name = sm.contact ? t(`contact.${sm.contact}`) : '';
  const shut = sm.closedId && store.all('log');
  const closeT = shut && flattenLog(shut).find(e => e.kind === 'mission' && e.missionId === sm.closedId)?.t;
  if (sm.kind === 'close' && closeT) showMoto(r, sm.closedId, closeT);
  else showToast(sm.kind === 'close' ? t('gained', { xp: sm.xp, name }) : sm.kind === 'time' ? t('timeLogged', { xp: sm.xp, n: sm.mins }) : sm.kind === 'start' ? t('plus.started', { v: sm.title })
    : sm.kind === 'step' ? t('plus.stepDone', { v: sm.title }) : t('plus.added', { v: sm.title }), r.undo);
};

root.addEventListener('input', e => {
  if (!plus) return;
  const el = e.target;
  if (el.id === 'plusText') { plus.text = el.value; growText(el); reparse(); paintPlus(); return; }
  if (el.dataset.step !== undefined && plus.draft.steps) {
    const st = plus.draft.steps[Number(el.dataset.step)];
    if (st) { if (el.dataset.sf === 't') st.t = el.value; else st.min = Number(el.value) || 0; }
    return;
  }
  const f = el.dataset.f;
  if (f && !['link', 'newStep'].includes(f)) setField(f, el.value);
});
root.addEventListener('change', e => {
  if (!plus) return;
  const el = e.target;
  if (el.dataset.f === 'link' || el.dataset.f === 'newStep') { setField(el.dataset.f, el.value); el.value = ''; }
  if (el.dataset.f || el.dataset.step !== undefined) paintPlus();
  if (el.dataset.f === 'newStep') document.querySelector('.padd .pinp')?.focus();
});
root.addEventListener('change', e => {
});
root.addEventListener('keydown', e => {
  if (!plus || e.key !== 'Enter') return;
  if (e.target.id === 'plusText' && !e.shiftKey) { e.preventDefault(); if (plusOk(plus.draft, store.all('missions'))) doPlusGo(); }
  else if (e.target.matches?.('input.pinp')) { e.preventDefault(); e.target.blur(); }
});

// ---------- Oggi: attese, Scarta, Piccole cose, Non so che fare (tavola 11) ----------
const paintOff = today => {
  const slot = document.getElementById('offSlot');
  if (!slot) return;
  if (!offOpen) { if (slot.innerHTML) slot.innerHTML = ''; return; }
  const box = slot.querySelector('.msheet');
  const keep = box?.scrollTop ?? 0;
  const nowMs = Date.now(), brief = offOpen === 'brief' ? briefView(snapshot(), nowMs) : null, eve = offOpen === 'evening' ? eveningView(snapshot(), nowMs) : null, sun = offOpen === 'sunday' ? sundayView(sundayState(), nowMs) : null;
  // Visto su un altro dispositivo mentre era aperto qui, o passata la sua ora.
  if (typeof offOpen === 'string' && !brief && !eve && !sun) { closeOff(); return; }
  const rev = reminderReview(snapshot());
  slot.innerHTML = brief ? briefSheet(brief, store.all('missions'), fmtTime(brief.savedAt), rev) : sun ? sundaySheet(sun) : eve ? eveningSheet(eve, store.all('missions'), eveAll, rev) : offSheet(today.wanted, store.all('missions'));
  if (!box) slot.querySelector('.msheet').style.animation = '';
  else { slot.querySelector('.msheet').style.animation = 'none'; slot.querySelector('.msheet').scrollTop = keep; }
};
const closeOff = (fromHistory = false) => {
  if (!offOpen) return;
  if (typeof offOpen === 'string') dayLater = offOpen;
  offOpen = false;
  document.getElementById('offSlot').innerHTML = '';
  if (!fromHistory && history.state?.off) { skipPop = true; history.back(); }
};

const paintIdk = () => {
  const slot = document.getElementById('idkSlot');
  if (!slot) return;
  if (!idk.sheet) { if (slot.innerHTML) slot.innerHTML = ''; document.documentElement.classList.remove('idk-open'); return; }
  const missions = store.all('missions');
  const box = slot.querySelector('.msheet');
  if (box) {
    slot.querySelector('.epick').outerHTML = energyPick(idk.energy);
    document.getElementById('idkBody').innerHTML = idkBody(idk, missions);
  } else slot.innerHTML = idkSheet(idk, missions);
  idk.swap = false;
  document.documentElement.classList.add('idk-open');
};
const idkPick = (energy, more = false) => {
  const seen = more ? [...idk.seen] : [];
  let s = suggest({ missions: store.all('missions'), log: store.all('log'), game: store.all('game') }, { energy, nowMs: Date.now(), exclude: seen });
  if (more && !s.ids.length) { seen.length = 0; s = suggest({ missions: store.all('missions'), log: store.all('log'), game: store.all('game') }, { energy, nowMs: Date.now() }); }
  idk = { ...idk, energy, ids: s.ids, seen: [...seen, ...s.ids], left: s.left, sos: s.sos, moves: s.moves, swap: true };
};
const openIdk = () => { idk = { ...idk, sheet: true, energy: 0, ids: [], seen: [], left: 0, sos: [], moves: [] }; history.pushState({ idk: 1 }, ''); paintIdk(); };
const closeIdk = (fromHistory = false) => {
  if (!idk.sheet) return;
  idk = { ...idk, sheet: false };
  paintIdk();
  if (!fromHistory && history.state?.idk) { skipPop = true; history.back(); }
};
const doHabit = hid => {
  const r = runAction(s => logHabit(s, hid, Date.now()));
  if (!r) return;
  popped = hid;
  idk.moves = idk.moves.filter(m => m.id !== hid);
  paint();
  showToast(r.summary.full && !r.summary.xp ? t('o.habitFull') : t('o.habitDone', { xp: r.summary.xp, v: r.summary.label }), r.undo);
};

// La notte in cima a Oggi (Pol, 24/12): "Richiedi dati sonno" finché manca. La matita apre la notte da scrivere a mano; se Watch e Pol sono molto diversi si sceglie qui.
const MOON = '<svg class="gl" viewBox="0 0 24 24" aria-hidden="true"><path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"/></svg>';
const nightRow = (day, x) => {
  const skip = `<button class="ckx" data-act="ckSkip" aria-label="${t('me.ckSkip')}" title="${t('me.ckSkip')}">${glyph.close}</button>`;
  if (x.watch) return `<section class="ckin nrow"><div class="ckh"><b>${t('me.ckTitle')}</b></div>${watchPick(day, x.watch, x)}</section>`;
  return `<section class="ckin ckrow"><button class="ckopen" data-act="healthAsk">${MOON}<b>${t(health?.busy ? 'checking' : 'dt.ask')}</b></button><button class="ckx ckhand" data-act="det" data-k="nights" data-id="${day}" aria-label="${t('me.ckTitle')}">${glyph.pen}</button>${skip}</section>`;
};

// ---------- Salute ----------
// Il Comando rapido scrive in dati/salute; qui si legge l'ultimo file (ognuno porta gli ultimi giorni) e si riempiono i giorni.
const HEALTH_DIR = 'dati/salute', HEALTH_KEY = 'lifelad.health', HEALTH_ASK = 'lifelad.healthAsk';
const HEALTH_URL = 'shortcuts://run-shortcut?name=LifeLAD%20Salute';
const pullHealth = async () => {
  const h = health;
  if (!h || store?.status.state !== 'ready') return false;
  // Nel guscio Salute si legge direttamente (tappa 4): niente Comando rapido né file in dati/salute.
  if (inShell) {
    const text = await readHealth();
    if (!text || h !== health) return false;
    const parsed = parseHealth(text), writes = mergeHealth(store.all('days'), parsed, todayIso());
    applyWrites(writes);
    creditWorkouts(Object.keys(parsed));
    return true;
  }
  try {
    const names = Object.keys(await h.github.listDir(HEALTH_DIR)).filter(n => n.endsWith('.txt')).sort();
    const last = names.at(-1);
    if (!last || last === localStorage.getItem(HEALTH_KEY) || h !== health) return false;
    const { text } = await h.github.getFile(last);
    const parsed = parseHealth(text), writes = mergeHealth(store.all('days'), parsed, todayIso());
    applyWrites(writes);
    creditWorkouts(Object.keys(parsed));
    localStorage.setItem(HEALTH_KEY, last);
    return true;
  } catch { return false; } // cartella non ancora creata, o senza rete: si riprova alla prossima apertura
};
// Gli allenamenti arrivati dal Watch che contano chiudono la missione da soli (Pol, 25/12).
const creditWorkouts = list => {
  let xp = 0;
  for (let i = 0; i < 20; i++) {
    const r = creditWorkout({ ...snapshot(), days: store.all('days') }, list, Date.now());
    if (!r) break;
    applyWrites(r.writes);
    xp += r.close?.summary.xp || 0;
  }
  if (xp) showToast(`${t('tr.train')} +${xp} XP`);
};
const askHealth = async () => {
  // Nel guscio non c'è niente da aprire: si legge Salute e si dice com'è andata.
  if (inShell) {
    if (!health || health.busy) return;
    health.busy = true; paint();
    const ok = await pullHealth();
    health.busy = false; paint();
    showToast(t(ok ? 'dt.got' : 'dt.none'));
    return;
  }
  localStorage.setItem(HEALTH_ASK, String(Date.now()));
  location.href = HEALTH_URL;
};
// Tornando dal Comando rapido si aspetta il file per una quarantina di secondi; altrimenti un'occhiata sola.
const healthBack = async () => {
  if (!health || health.busy) return;
  const asked = Date.now() - Number(localStorage.getItem(HEALTH_ASK) || 0) < 5 * 60000;
  if (!asked) { pullHealth(); return; }
  localStorage.removeItem(HEALTH_ASK);
  health.busy = true;
  paint();
  let ok = false;
  for (let i = 0; i < 14 && !ok; i++) { ok = await pullHealth(); if (!ok) await new Promise(r => setTimeout(r, 3000)); }
  health.busy = false;
  paint();
  showToast(t(ok ? 'dt.got' : 'dt.none'));
};

// ---------- Dettagli: trofeo, streak, notti, quartieri (grill-me del 24/12) ----------
let detailSeen = null;
const paintDetail = (slide = 0) => {
  const slot = document.getElementById('detSlot');
  if (!slot) return;
  if (!detail) { if (slot.innerHTML) slot.innerHTML = ''; detailSeen = null; return; }
  if (nightDrag) return;
  const st = snapshot(), day = current?.day || todayIso(), enter = detailSeen !== `${detail.k}|${detail.id}`;
  let html = '';
  if (detail.k === 'trophy') { const v = trophyView(st, day, detail.id, current?.ranked || []); if (v) html = trophySheet(v, enter); }
  else if (detail.k === 'streak') {
    const s = streakInfo(st.log, day);
    html = streakSheet({ month: monthView(st.log, day, detail.ym || day.slice(0, 7)), current: s.current, best: s.best, sel: detail.day || null, detail: detail.day ? dayLog(st.log, detail.day) : null, missions: st.missions }, slide);
  } else if (detail.k === 'nights') html = nightsSheet(nightsView(store.all('days'), nightsTo(detail.day, day), store.all('char').me), detail.day || day);
  else {
    const m = detail.q && quarterMission(st.missions, detail.q) || null, ex = explored();
    const cur = detail.q || ex?.unexplored[0]?.n, mq = m || (cur && quarterMission(st.missions, cur));
    html = quartersSheet({ ex, quarters: mapBase?.quarters, sel: detail.q, picked: mq && picksOf(st.game, day).includes(mq.id), fresh: detail.fresh });
  }
  if (!html) { closeDetail(); return; }
  const old = slot.querySelector('.msheet'), keep = old?.scrollTop || 0;
  const veil = slot.querySelector('.det-veil');
  // Il velo resta lo stesso, cambia solo il foglio: così non rientra a ogni tocco.
  if (veil) { const tmp = document.createElement('div'); tmp.innerHTML = html; old.className = tmp.querySelector('.msheet').className; old.innerHTML = tmp.querySelector('.msheet').innerHTML; old.scrollTop = keep; }
  else slot.innerHTML = html;
  detailSeen = `${detail.k}|${detail.id}`;
};
const openDetail = (k, id = null) => {
  const had = !!detail;
  detail = { k, id: k === 'trophy' ? id : null, day: k === 'nights' ? id : null, ym: null, q: null };
  if (k === 'quarters') { loadMapBase(); loadTracks(); }
  if (!had) history.pushState({ det: 1 }, '');
  paintDetail();
};
const closeDetail = (fromHistory = false) => {
  if (!detail) return;
  detail = null;
  paintDetail();
  if (!fromHistory && history.state?.det) { skipPop = true; history.back(); }
};
const moveMonth = n => {
  const day = current?.day || todayIso(), m = monthView(store.all('log'), day, detail.ym || day.slice(0, 7));
  if (n < 0 ? !m.prev : !m.next) return;
  const d = new Date(`${m.ym}-15T12:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  detail.ym = d.toISOString().slice(0, 7);
  detail.day = null;
  paintDetail(n);
};
const runDay = fn => { const r = fn({ days: store.all('days') }); if (r) applyWrites(r.writes); };
// Una notte vecchia si apre con le sue vicine, non con le ultime.
const nightsTo = (d, day) => !d || d > addDays(day, -7) ? day : addDays(d, 3);
// Scorrendo di lato sul mese si cambia mese.
let calX = null;
root.addEventListener('touchstart', e => { calX = e.target.closest('#detCal') ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null; }, { passive: true });
root.addEventListener('touchend', e => {
  if (!calX || !detail) return;
  const dx = e.changedTouches[0].clientX - calX.x, dy = e.changedTouches[0].clientY - calX.y;
  calX = null;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) moveMonth(dx < 0 ? 1 : -1);
}, { passive: true });
// I due capi della notte: a scatti di 5 minuti, si salva quando si alza il dito.
root.addEventListener('pointerdown', e => {
  const el = document.getElementById('ntBar');
  if (!el || !el.contains(e.target)) return;
  const day = el.closest('.dop').dataset.day, r = el.getBoundingClientRect();
  const at = { bed: nightPos(el.dataset.bed), wake: nightPos(el.dataset.wake) };
  const min = { bed: NIGHT_FROM + at.bed / 100 * (NIGHT_TO - NIGHT_FROM), wake: NIGHT_FROM + at.wake / 100 * (NIGHT_TO - NIGHT_FROM) };
  const of = x => NIGHT_FROM + Math.max(0, Math.min(1, (x - r.left) / r.width)) * (NIGHT_TO - NIGHT_FROM);
  const k = Math.abs(of(e.clientX) - min.bed) <= Math.abs(of(e.clientX) - min.wake) ? 'bed' : 'wake';
  const off = Math.abs(of(e.clientX) - min[k]) < 60 ? min[k] - of(e.clientX) : 0; // preso dal bordo del tondo non salta
  nightDrag = true;
  el.setPointerCapture(e.pointerId);
  let moved = false;
  const set = ev => {
    let v = Math.round((of(ev.clientX) + off) / 5) * 5;
    v = k === 'bed' ? Math.min(v, min.wake - 30) : Math.max(v, min.bed + 30);
    v = Math.max(NIGHT_FROM, Math.min(NIGHT_TO, v));
    if (v === min[k]) return;
    min[k] = v;
    moved = true;
    el.closest('.dop').classList.remove('ghost');
    const p = x => 100 * (x - NIGHT_FROM) / (NIGHT_TO - NIGHT_FROM), a = p(min.bed), b = p(min.wake);
    const u = el.querySelector('u');
    u.style.left = `${a}%`; u.style.width = `${b - a}%`;
    el.querySelector('[data-k=bed]').style.left = document.getElementById('ntBed').style.left = `${a}%`;
    el.querySelector('[data-k=wake]').style.left = document.getElementById('ntWake').style.left = `${b}%`;
    document.getElementById('ntBed').textContent = minToHm(min.bed);
    document.getElementById('ntWake').textContent = minToHm(min.wake);
    document.getElementById('ntH').textContent = `${(Math.round((min.wake - min.bed) / 6) / 10).toLocaleString(t('tl.loc'))} h`;
  };
  el.onpointermove = set;
  el.onpointerup = el.onpointercancel = ev => {
    el.onpointermove = el.onpointerup = el.onpointercancel = null;
    nightDrag = false;
    if (ev.type === 'pointerup' && moved) runDay(s => saveNight(s, day, { bed: minToHm(min.bed), wake: minToHm(min.wake) }));
    else paintDetail();
    if (paintLater) { paintLater = false; paint(); }
  };
});
// Un quartiere mai visto: crea la missione di andarci, già tra le pescate di oggi. Ritoccando si toglie.
const doQuarter = name => {
  const st = snapshot(), had = quarterMission(st.missions, name);
  if (had) { doPick(had.id); return; }
  const un = explored()?.unexplored.find(q => q.n === name), now = Date.now();
  const n = newQuarterMission(name, t('dt.go', { q: quarterName(name) }), un?.min || 60, now);
  const r = togglePick({ ...st, missions: { ...st.missions, [n.id]: { id: n.id, ...n.data } } }, n.id, now);
  applyWrites([{ coll: 'missions', id: n.id, data: n.data, message: `Nuova: ${n.data.title}` }, ...r.writes]);
  showToast(t('queued'), { missions: { [n.id]: null }, game: r.undo.game });
};

// ---------- Personaggio (grill-me del 22/12) ----------
let meHtml = '';
const paintMeCard = (st, day, x) => {
  const slot = document.getElementById('mcSlot'), page = !ladPage && tileCard && !MEASURE[tileCard];
  const html = ladPage ? cookPage({ today: dayMeals(st.days[day]), week: cookWeek(st.days, day), pantry: pantryByPlace(st.pantry) }) : page ? tileCardHtml(tileCard, tileData, { missions: st.missions, nowMs: Date.now(), doneOpen: tcDone }) : meCard ? measureSheet(meCard, x, { year: trMode === 'y' ? yearTrend(st, day, meCard) : null, months: trMode === 'y' ? monthTrend(st, day, meCard) : [], sel: trMode === 'h' ? null : trSel, one24: trMode === 'h' ? dayTrend(x, meCard, trSel) : null, top: tileCard ? LAD_SEAT : '' }) : '';
  // Il dato non c'è più (l'ultima scadenza chiusa da qui): si torna a Oggi.
  if (page && !html) { setTimeout(() => shutTile()); return; }
  const old = slot.querySelector('.msheet');
  if (!old || !html) slot.innerHTML = html;
  else { const tmp = document.createElement('div'), y = old.scrollTop; tmp.innerHTML = html; old.className = tmp.querySelector('.msheet').className; old.innerHTML = tmp.querySelector('.msheet').innerHTML; seatLad(); old.scrollTop = y; }
  const w = document.getElementById('wipSlot');
  if (wipOpen !== !!w.firstChild) w.innerHTML = wipOpen ? wipSheet() : '';
};
const openMeCard = k => { meCard = k; trSel = null; history.pushState({ mc: 1 }, ''); paint(); };
const closeMeCard = (fromHistory = false) => { meCard = trSel = null; paint(); if (!fromHistory && history.state?.mc) { skipPop = true; history.back(); } };
// Le tessere di Oggi si aprono a tutto schermo (Pol, 28/12): la tessera cresce fino a riempirlo e il Lad ci va dentro;
// chiudendo si torna per la stessa strada. Sonno, energia, passi e allenamento usano la scheda del Personaggio.
const MEASURE = { bo: 'sleep', en: 'energy', st: 'body', tr: 'train' }, TILE_OF = { sleep: 'bo', energy: 'en', body: 'st', train: 'tr' };
const TRIP = { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)', fill: 'both' };
let tileCard = null, tcDone = false;
const tileRect = k => srcOf(document.querySelector(`.tiles3 [data-k=${k}]`) || document.querySelector(`.tiles3 [data-pk=${k}]`)?.closest('.tile3'));
const isWide = () => matchMedia('(min-width: 900px)').matches;
// Il Lad vola da un posto all'altro sopra tutto; `fam` gli dà i colori della schermata.
const flyLad = (from, to, fam, opt) => {
  const out = document.createElement('div'), b = to.width / from.width;
  out.className = `ladtrip ${fam}`;
  Object.assign(out.style, { left: `${from.left}px`, top: `${from.top}px` });
  theLad.size(from.width);
  out.append(theLad.el);
  document.body.append(out);
  return { out, run: out.animate([{ transform: 'none' }, { transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${b})` }], opt) };
};
const openTile = k => {
  if (tileCard || ladTrip) return;
  const src = isWide() ? null : tileRect(k), head = theLad.el.getBoundingClientRect();
  tileCard = k; tcDone = false; meCard = MEASURE[k] || null; trSel = null;
  if (meCard) trMode = k === 'tr' ? 'd' : 'h';
  history.pushState({ mc: 1 }, '');
  paintMe(current);
  seatLad();
  moodLad();
  const box = document.querySelector('#mcSlot .tcard');
  if (!box || !motionOk()) return;
  if (!src || !head.width) { box.animate([{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'ease-out' }); return; }
  const seat = theLad.el.getBoundingClientRect();
  ladTrip = true;
  const { out, run } = flyLad(head, seat, box.className.match(/fam-\w+/)[0], TRIP);
  box.animate([{ clipPath: clipOf(box, src) }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { ...TRIP, fill: 'none' });
  for (const x of box.children) if (x.id !== 'tclad') x.animate([{ opacity: 0, transform: 'translateY(22px)' }, { opacity: 0, transform: 'translateY(22px)', offset: .25 }, { opacity: getComputedStyle(x).opacity, transform: 'none' }], { ...TRIP, fill: 'none' });
  run.onfinish = () => { ladTrip = false; seatLad(); out.remove(); if (paintLater) { paintLater = false; paint(); } };
};
const shutTile = (motion = {}, fromHistory = false) => {
  if (!tileCard || ladTrip) { if (ladTrip && fromHistory) history.pushState({ mc: 1 }, ''); return; }
  const box = document.querySelector('#mcSlot .tcard'), k = tileCard, tile = document.querySelector(`.tiles3 [data-k=${k}]`);
  const end = out => {
    ladTrip = false; tileCard = meCard = trSel = null; trMode = 'd';
    document.getElementById('mcSlot').innerHTML = '';
    seatLad();
    out?.remove();
    paintLater = false;
    paint();
  };
  if (!fromHistory && history.state?.mc) { skipPop = true; history.back(); }
  const home = document.getElementById('ladSlot').getBoundingClientRect();
  if (!box || !motionOk() || isWide() || !home.width) { end(); return; }
  const from = theLad.el.getBoundingClientRect(), dy = Math.max(0, motion.from || 0), opt = { ...TRIP, duration: 380 };
  ladTrip = true;
  moodLad(current, null);
  box.style.transition = 'none'; box.style.transform = box.style.borderRadius = '';
  const src = tile && srcOf(tile);
  const { out, run } = flyLad(from, { left: home.left, top: home.top, width: 78 }, '', opt);
  const cut = `inset(0px 0px 0px 0px round ${dy ? 28 : 0}px)`, shut = clipOf(box, src);
  box.animate([{ transform: `translateY(${dy}px)`, clipPath: cut, opacity: 1 }, { opacity: 1, offset: .6 }, { transform: 'none', clipPath: shut, opacity: 0 }], opt);
  for (const x of box.children) x.animate([{ opacity: getComputedStyle(x).opacity }, { opacity: 0, offset: .35 }, { opacity: 0 }], opt);
  box.parentElement.animate([{ backgroundColor: getComputedStyle(box.parentElement).backgroundColor }, { backgroundColor: 'transparent' }], opt);
  run.onfinish = () => end(out);
};
const paintMe = today => {
  const slot = document.getElementById('meSlot');
  if (!slot) return;
  if (!meShown() && !(tileCard && tab === 'today')) { slot.innerHTML = meHtml = document.getElementById('mcSlot').innerHTML = ''; return; }
  const st = { ...snapshot(), seasons: store.all('seasons'), days: store.all('days'), char: store.all('char') };
  const trendData = trend(st, today.day);
  paintMeCard(st, today.day, trendData);
  if (!meShown()) { slot.innerHTML = meHtml = ''; return; }
  const html = meSheet({
    me: st.char.me, streak: streakInfo(st.log, today.day), season: seasonView(st, today.day), contacts: today.contacts,
    trendData,
    trophyList: trophies(st, today.day), trophyOpen, ladState: today.lad, ladFamily: (k => FAMILY_ANIM[k] ? k : null)(ladMood({ line: today.line, missions: st.missions }).mood)
  });
  const old = slot.querySelector('.msheet');
  if (old && html === meHtml) return;
  meHtml = html;
  if (!old) { slot.innerHTML = html; return; }
  // Il foglio resta lo stesso, cambia solo il contenuto: così non risale e non perde il punto in cui era.
  const tmp = document.createElement('div'), y = old.querySelector('.mescroll').scrollTop;
  tmp.innerHTML = html;
  old.innerHTML = tmp.querySelector('.msheet').innerHTML;
  old.querySelector('.mescroll').scrollTop = y;
};
// Cambiare pagina: quella che si lascia tiene schede, fogli e punto in cui era; quella che si apre li ritrova.
const guard = () => { if (trails[tab].length && !history.state?.sheet) history.pushState({ sheet: 1 }, ''); };
const leavePage = () => {
  const c = topCard();
  if (c) c.y = document.querySelector('#sheetSlot .msheet')?.scrollTop || 0;
  pageY[tab] = sheetScrollY ?? window.scrollY;
  under[tab] = { detail, offOpen, idk: idk.sheet };
  if (tileCard) tileCard = meCard = null;
  detail = null; offOpen = false; idk.sheet = false; moveId = null; sheetScrollY = null;
  if (history.state) history.replaceState(null, '');
};
const enterPage = next => {
  // L'Agenda si apre sempre sulla settimana.
  if (next === 'agenda' && tab !== 'agenda') { agMode = agOpenOn ? 'pile' : 'week'; agJumpTo = agOpenOn || agJumpTo; agOpenOn = null; agMonthOpen = null; agShown = null; }
  tab = next;
  const u = under[tab] || {};
  detail = u.detail || null; offOpen = !!u.offOpen; idk.sheet = !!u.idk;
  if (meShown()) { history.pushState({ me: 1 }, ''); if (meCard) history.pushState({ mc: 1 }, ''); }
  if (detail) history.pushState({ det: 1 }, '');
  if (offOpen) history.pushState({ off: 1 }, '');
  if (idk.sheet) history.pushState({ idk: 1 }, '');
  if (!trails.map.length && tab !== 'map') mapSel = null;
  const y = pageY[tab] || 0;
  render();
  guard();
  if (trails[tab].length) sheetScrollY = y;
  window.scrollTo(0, y);
};
// Il Personaggio è un foglio sopra la pagina da cui si apre (Pol, 25/12): resta lì finché non lo si chiude,
// anche se intanto si passa da un'altra pagina.
const openMe = () => {
  if (meShown()) { replayLad(); return; }
  meOf = tab;
  history.pushState({ me: 1 }, '');
  paint();
};
// Toccando il Lad: balzetto, afferra il bordo del foglio e se lo tira giù.
const jumpMe = btn => {
  const svg = btn.querySelector('svg.lad');
  if (ladFlying()) return;
  // Sullo schermo largo passerebbe sopra la pagina: lì il foglio scende da solo.
  if (meShown() || !svg || !motionOk() || matchMedia('(min-width: 900px)').matches) { openMe(); return; }
  ladJump(svg, { open: openMe, seat: () => document.querySelector('#meSlot .melad svg.lad') });
};
const closeMe = (fromHistory = false) => {
  if (!meShown()) return;
  meOf = meCard = null; wipOpen = false; ladPage = null;
  paint();
  replayLad();
  if (!fromHistory && history.state?.me) { skipPop = true; history.back(); }
};
const paintEntry = () => {
  const slot = document.getElementById('daySlot');
  if (!slot || !entryOpen || moveId) return;
  const e = store.all('log')[entryOpen.day]?.entries?.find(x => x.id === entryOpen.id);
  if (!e) { entryOpen = null; slot.innerHTML = ''; return; }
  if (!slot.querySelector('.esheet')) slot.innerHTML = entrySheet(e, { missions: store.all('missions'), day: entryOpen.day });
};
const saveEntry = (day, id) => {
  const v = sel => document.getElementById(sel)?.value;
  const patch = {};
  const w = v('eWhen');
  const wd = w && normalizeDay(w.slice(0, 10));
  if (wd) patch.t = romeMs(wd, Number(w.slice(11, 13)) * 60 + Number(w.slice(14, 16)));
  if (v('eMins')) patch.mins = Number(v('eMins'));
  const ms = document.getElementById('eMission');
  if (ms) patch.missionId = ms.value || null;
  if (v('eContact')) patch.contact = v('eContact');
  const r = runAction(s => editEntry(s, day, id, patch));
  entryOpen = null;
  document.getElementById('daySlot').innerHTML = '';
  paint();
  if (r) showToast(t('me.fixed'), r.undo);
};
// Ora di una missione chiusa, dalla sua scheda (Pol, 29/12). Sull'iPhone il selettore manda "change" mentre gira:
// si salva quando si chiude, una volta sola.
const saveDoneWhen = el => {
  const w = el.value, id = el.dataset.id, wd = w && normalizeDay(w.slice(0, 10));
  if (!wd || !id) return;
  const at = Math.min(romeMs(wd, Number(w.slice(11, 13)) * 60 + Number(w.slice(14, 16))), Date.now());
  const r = runAction(s => retimeDone(s, id, at));
  if (!r) return;
  haptic('soft');
  paint();
  showToast(t('me.fixed'), r.undo);
};
root.addEventListener('change', e => { if (e.target.id === 'doneWhen' && document.activeElement !== e.target) saveDoneWhen(e.target); });
root.addEventListener('focusout', e => { if (e.target.id === 'doneWhen') saveDoneWhen(e.target); });
const doSkipNight = () => {
  const day = current?.day || todayIso();
  const r = runAction(() => skipNight({ days: store.all('days') }, day));
  paint();
  if (r) showToast(t('me.ckSkipped'), r.undo);
};

const goTab = next => {
  // L'icona della pagina in cui si è già chiude tutto e torna in cima.
  if (next === tab) {
    if (meShown()) closeMe();
    if (trails[tab].length) shutSheet();
    if (viewDay) showDay(null);
    if (tab === 'agenda' && agCols) { if (agMode === 'pile' || agMonthOpen) agGo('week', agCols.today); else { agMark(agCols.today); agTo(agSel); } }
    sheetScrollY = null;
    window.scrollTo({ top: 0, behavior: motionOk() ? 'smooth' : 'auto' });
    return;
  }
  tileEdit = false;
  leavePage();
  enterPage(next);
};

// Le persone stanno dentro il contatto Persone: prima la cerchia, poi i gruppi.
const personeTop = () => {
  const st = { missions: store.all('missions'), network: store.all('network') }, list = peopleList(st, current.day);
  return circleSection(list) + peopleSection(peopleGroups(st, current.day), list, { open: pplOpen, allOpen: peopleAll });
};
const openContact = (c, from = null) => {
  if (topCard()?.id !== c) { showClosed = false; openStories = new Set(); }
  openCard({ k: 'k', id: c }, from);
};
// La missione da cui aprire una storyline: la prossima da fare, o l'ultima se è finita.
const storyMission = name => {
  const missions = store.all('missions'), list = orderStory(Object.values(missions).filter(m => m.story === name && !m.dropped), gameDay(Date.now()));
  return (list.find(m => m.status !== 'done' && !isBlocked(m, missions, Date.now())) || list.find(m => m.status !== 'done') || list.at(-1))?.id;
};
const openCtx = k => openCard({ k: 'x', id: k });
const showOnMap = id => {
  const p = store.all('places')[id];
  if (p?.lat == null) return;
  mapStop = mapLine = null;
  if (tab === 'map') { if (trails.map.length) shutNow(); } else { trails.map = []; goTab('map'); }
  setShow({ mode: 'explore' });
  mapSheet?.set(false);
  mapSel = { k: 'p', id };
  paint();
  window.scrollTo(0, 0);
  const xy = project(p.lon, p.lat);
  let n = 0;
  const go = () => mapView?.view ? mapView.center(xy, Math.min(mapView.view.w, 1.6)) : n++ < 40 && setTimeout(go, 100);
  go();
};

// Un contenitore: gli XP raccolti dentro e il bonus (quello preso, se è chiuso).
const boxOf = (st, m) => {
  const got = Object.values(st.log || {}).flatMap(d => d.entries || []).find(e => e.missionId === m.id && (e.tag === 'branch' || e.kind === 'mission'));
  return { inside: insideXp(st.missions, st.log, m.id), xp: m.status === 'done' && got ? got.xp : tappaXp(st.missions, st.log, m.id) };
};

// Cosa c'è in una scheda del sentiero: null se non esiste più.
const cardHtml = c => {
  const missions = store.all('missions'), places = store.all('places');
  if (c.k === 'm') {
    const m = missions[c.id];
    if (!m) return null;
    const st = snapshot();
    return sheetHtml({ m, v: missionView(st, c.id, Date.now()), missions, places: st.places, timer: st.game.timer?.active ? st.game.timer : null, tab: sheetTab, splitUrl: claudeUrl(t('sheet.splitQ', { v: m.title, id: m.id })), commits: commitmentsOf(st, c.id), box: m.tappa ? boxOf(st, m) : null });
  }
  if (c.k === 's') { const day = gameDay(Date.now()); return storyPageHtml({ p: storyPage(missions, c.id, day, Date.now(), c.m), missions, day, all: !!c.all, picks: new Set(picksOf(snapshot().game, day)) }); }
  if (c.k === 'k') return FAMILY[c.id] ? listSheetHtml(t(`contact.${c.id}`), contactPage(contactBoard(snapshot(), c.id, Date.now()), rowCtx(current), { showClosed, family: FAMILY[c.id], top: c.id === 'persone' ? personeTop() : '' })) : null;
  if (c.k === 'x') return listSheetHtml(t(`ctx.${c.id}`), `<h2 class="stitle">${esc(t(`ctx.${c.id}`))}</h2><section class="blk">${results(findMissions(snapshot(), Date.now(), { q: '', ctx: c.id }), rowCtx(current), { limit: 999, asked: true })}</section>`);
  if (c.k === 'c') {
    const it = catalog.find(x => x.id === c.id);
    return it && !store.all('disc')[`c-${it.id}`] ? catalogSheetHtml(it, { near: !!c.near, busy: scBusy }) : null;
  }
  if (c.k === 'u') {
    const p = personCard(c.id, { missions, log: store.all('log'), network: store.all('network'), places }, Date.now(), todayIso());
    return p && personSheetHtml({ c: p, missions, ctx: rowCtx(current), all: !!c.all });
  }
  const home = homeOf(places), d = c.k === 'd' ? store.all('disc')[c.id] : null, p = c.k === 'p' ? places[c.id] : null;
  if (p) return placeSheetHtml({ p, home, missionIds: placeMissions(p, missions, todayIso()), missions, ctx: rowCtx(current), all: !!c.all, story: placeStory(p, { missions, log: store.all('log'), network: store.all('network') }, Date.now()) });
  return d ? discSheetHtml({ d, home, photo: photos[d.photo] }) : null;
};
// Il nome sulla freccia: la scheda a cui si torna.
const cardName = c => {
  if (c.k === 'm') { const m = store.all('missions')[c.id]; return m?.short || m?.title || ''; }
  if (c.k === 's') return c.id;
  if (c.k === 'u') return peopleIndex(store.all('network'), store.all('missions')).people.get(c.id)?.name || '';
  if (c.k === 'k' || c.k === 'x') return t(`${c.k === 'k' ? 'contact' : 'ctx'}.${c.id}`);
  if (c.k === 'c') return t('map.discovery');
  return (c.k === 'p' ? store.all('places')[c.id]?.name : store.all('disc')[c.id]?.title) || '';
};

const paintSheet = () => {
  const slot = document.getElementById('sheetSlot');
  if (!slot || !current) return;
  let html = null;
  const list = trails[tab];
  for (syncTop(); list.length; list.pop(), syncTop()) if ((html = cardHtml(list.at(-1)))) break;
  if (!html) {
    if (slot.innerHTML) slot.innerHTML = '';
    document.documentElement.classList.remove('sheet-open');
    return;
  }
  const c = list.at(-1), key = `${c.k}:${c.id}`, old = slot.querySelector('.msheet');
  const keep = old?.dataset.card === key ? old.scrollTop : c.y || 0;
  slot.innerHTML = html;
  const box = slot.querySelector('.msheet');
  box.dataset.card = key;
  if (list.length > 1) {
    const head = box.querySelector('.shgrab'), name = cardName(list.at(-2));
    head.classList.add('trail');
    head.insertAdjacentHTML('afterbegin', `<button class="shback" data-act="cardBack" aria-label="${esc(`${t('back')}: ${name}`)}">${glyph.back}<span>${esc(name)}</span></button>`);
  }
  box.scrollTop = keep;
  document.documentElement.classList.add('sheet-open');
};

// Da una scheda all'altra: il contenuto entra dal lato verso cui si va, lo sfondo resta fermo.
const slideCard = dir => {
  const box = document.querySelector('#sheetSlot .msheet');
  if (!box || !dir || !motionOk()) return;
  for (const el of box.children) if (!el.matches('.mfest')) el.animate([{ opacity: 0, transform: `translateX(${dir * 32}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2, .8, .2, 1)' });
};
const openCard = (card, from = null) => {
  const list = trails[tab], had = list.length;
  if (had) list.at(-1).y = document.querySelector('#sheetSlot .msheet')?.scrollTop || 0;
  else sheetScrollY = window.scrollY;
  const dir = pushCard(list, card);
  guard();
  paintSheet();
  const box = document.querySelector('#sheetSlot .msheet');
  if (had) slideCard(dir);
  else if (box?.matches('.msx')) sheetIn(box, from);
  sheetFrom = null;
};
// Un passo indietro: la scheda di prima, dove era rimasta. Dalla prima si torna alla pagina.
const backCard = (fromHistory = false) => {
  if (trails[tab].length < 2) { shutSheet(fromHistory); return; }
  trails[tab].pop();
  paintSheet();
  slideCard(-1);
  if (fromHistory) guard();
};
// La pagina della storyline ad albero (26/12): una scheda del sentiero, sopra la missione da cui si arriva.
const openStoryPage = (name, from) => { if (name) openCard({ k: 's', id: name, m: from || null }, sheetFrom); };
const openSheet = (id, view = 'steps') => { if (store?.all('missions')[id]) openCard({ k: 'm', id, view }, sheetFrom); };

// Scheda che cresce dalla riga toccata e ci torna chiudendo (grill-me del 24/12): ritaglio animato (clip-path), niente ridisegni.
let sheetFrom = null, sheetShutting = null, sheetScrollY = null;
const srcOf = el => {
  if (!el) return null;
  const n = el.getBoundingClientRect().width < innerWidth * 0.5 ? (el.closest('.now, li, .lrow, .card, article') || el) : el;
  const r = n.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return { top: r.top, left: r.left, right: r.right, bottom: r.bottom, rad: parseFloat(getComputedStyle(n).borderTopLeftRadius) || 14 };
};
const clipOf = (box, r) => {
  const b = box.getBoundingClientRect();
  if (!r) { const w = b.width * 0.28, h = b.height * 0.36; return `inset(${h}px ${w}px ${h}px ${w}px round 28px)`; }
  const c = v => Math.max(0, v);
  return `inset(${c(r.top - b.top)}px ${c(b.right - r.right)}px ${c(b.bottom - r.bottom)}px ${c(r.left - b.left)}px round ${r.rad}px)`;
};
const sheetIn = (box, from) => {
  box.classList.add('enter');
  setTimeout(() => box.classList.remove('enter'), 600);
  if (!motionOk()) return;
  box.animate([{ clipPath: clipOf(box, from) }, { clipPath: 'inset(0px 0px 0px 0px round 0px)' }], { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' });
};
const openPlace = (k, id) => openCard({ k, id });

// ---------- Scoperte di Milano (grill-me del 24/12) ----------
// Catalogo nel repository privato (Pol, 24/12: niente dati della mappa in pubblico); la posizione resta sul telefono e serve solo a sapere se sei a 60 m da una scoperta.
// La scoperta conta quando alleghi la foto (la prova), rimpicciolita qui prima di salvarla nel repository privato.
let catalog = [];
const loadCatalog = () => {
  const from = files;
  from.get('scoperte/catalogo.json')
    .then(async blob => {
      const c = blob ? JSON.parse(await blob.text()) : [];
      if (files !== from) return;
      catalog = Array.isArray(c) ? c : [];
      paint();
      geoStart();
    })
    .catch(() => {});
};
let geoWatch = null, geoPos = null, scBusy = false;
const nearShown = new Set();
const geoState = () => { try { return localStorage.getItem('lifelad.geo') || 'off'; } catch { return 'off'; } };
const geoStart = () => {
  if (geoWatch != null || !navigator.geolocation || geoState() !== 'on') return;
  geoWatch = navigator.geolocation.watchPosition(p => {
    geoPos = { lat: p.coords.latitude, lon: p.coords.longitude, accuracy: p.coords.accuracy };
    geoMoved();
    checkNear();
  }, e => {
    if (e.code === 1) { try { localStorage.setItem('lifelad.geo', 'off'); } catch {} geoStop(); showToast(t('sc.geoDenied')); paint(); }
    geoWait = false;
  }, { enableHighAccuracy: true, maximumAge: 20000, timeout: 30000 });
};
const geoStop = () => { if (geoWatch != null) navigator.geolocation.clearWatch(geoWatch); geoWatch = null; };
const geoEnable = () => { try { localStorage.setItem('lifelad.geo', 'on'); } catch {} geoStart(); paint(); };
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') geoStart(); else geoStop(); });
const checkNear = () => {
  if (!store || !catalog.length || appBusy()) return;
  const it = nearbyFind(catalog, store.all('disc'), geoPos);
  if (!it || nearShown.has(it.id)) return;
  nearShown.add(it.id);
  // Sei vicino a una Scoperta: la scheda si apre da sola, uno scatto secco perché te ne accorga col telefono in mano.
  haptic('rigid');
  openPlace('c', it.id);
  placeOpen.near = true;
  paintSheet();
};
const shrink = async (file, max = 1280) => {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  bmp.close?.();
  return new Promise((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('foto'))), 'image/jpeg', 0.8));
};
const discoverWithPhoto = async (id, file) => {
  const it = catalog.find(x => x.id === id);
  if (!it || !file || !files || scBusy) return;
  scBusy = true; paintSheet();
  try {
    const blob = await shrink(file);
    const name = `scoperte/${it.id}-${Date.now()}.jpg`;
    await files.put(`programma/${name}`, blob, `Foto della scoperta: ${it.title}`);
    photos[name] = URL.createObjectURL(blob);
    photoAsked.add(name);
    const r = runAction(st => discoverWrites(st, it, Date.now(), Math.random, name));
    scBusy = false;
    openPlace('d', `c-${it.id}`);
    haptic('done');
    showToast(t('sc.found', { v: it.title, xp: r.entry.xp }));
    replayLad();
  } catch (e) {
    scBusy = false; paintSheet();
    haptic('warn');
    showToast(t('sc.fail'));
  }
};
root.addEventListener('change', e => {
  const inp = e.target.closest?.('input[data-sc]');
  if (inp && inp.files?.[0]) discoverWithPhoto(inp.dataset.sc, inp.files[0]);
});

// ---------- Oggi dinamica (grill-me del 24/12) ----------
let lineSel = null, lineSkip = new Set(), nowEnter = false, meteo = meteoCached();
// Vibrazione (solo nel guscio nativo, ui/native.js; vocabolario lì). Successo quando una cosa si chiude, scatto secco
// quando parte il timer e morbido quando si ferma, scatto di selezione quando scegli tra voci, tocco leggero sul resto.
// Aprire una scheda o cambiare pagina non vibra: su iOS la navigazione è muta.
const HAPTIC = {
  close: 'done', settle: 'done', evDone: 'done', habit: 'done', ckSave: 'done',
  start: 'rigid', startSince: 'rigid', resume: 'rigid', stop: 'soft', discard: 'soft',
  step: 'tap', undo: 'tap', evNot: 'tap', idkOpen: 'tap',
  durLess: 'tick', durMore: 'tick', durOk: 'tap',
  lineSel: 'tick', tileFlip: 'tick', nav: 'rigid'
};
// La griglia: dov'erano le tessere, il movimento in corso, le ultime scadenze viste e la tessera che si sta trascinando.
const TILE_MS = 380;
let tileLay = null, tileMove = null, dueLast = [], tileDrag = null;
// Pile (Pol, 29/12): in modifica le tessere tremano (tileEdit); quale pagina di ogni pila è davanti resta su questo dispositivo.
const FRONT_KEY = 'lifelad.tileFront';
let trayArm = null; // col mouse: la tessera libera scelta, che va nel prossimo posto toccato
let tileEdit = false, tileFront = (() => { try { return JSON.parse(localStorage.getItem(FRONT_KEY)) || {}; } catch { return {}; } })(), trayDrag = null;
const frontOf = k => { const l = tileData?.stacks?.[k]; return l?.includes(tileFront[k]) ? tileFront[k] : k; };
const saveStacks = stacks => { runAction(() => saveTiles(tileData.order, stacks)); paint(); };
const editOff = () => { if (!tileEdit) return; tileEdit = false; trayArm = null; paint(); };
let tileStory = null, tileData = null, tileScroll = false, tileTouch = false, tileGo = false, meteoBusy = false, tilePrev = {};
const refreshMeteo = (force = false) => loadMeteo(force).then(m => { const was = meteo?.at; meteo = m; if (m.at !== was && store) paint(); return true; }).catch(() => false);
refreshMeteo();
setInterval(() => { if (document.visibilityState === 'visible') refreshMeteo(); }, 30 * 60e3);
const tilesHtml = today => {
  const log = store.all('log'), days = store.all('days'), day = today.day;
  const entries = log[day]?.entries || [];
  const xp = entries.reduce((a, e) => a + (e.xp || 0), 0);
  const past = Object.keys(log).filter(d => d < day).sort().slice(-14).map(d => (log[d].entries || []).reduce((a, e) => a + (e.xp || 0), 0)).filter(x => x > 0);
  const xpAvg = past.length ? Math.round(past.reduce((a, b) => a + b, 0) / past.length) : 60;
  const sk = streakInfo(log, day);
  const dd = days[day] || {};
  const sleepH = dd.sleepH != null ? Math.round(Number(dd.sleepH) * 10) / 10 : (dd.bed && dd.wake ? sleepHours(dd.bed, dd.wake) : null);
  const st = snapshot(), picks = storyPicks(st, Date.now());
  const stories = picks.list.map(s => ({ name: s.name, done: s.done, total: s.total, next: s.next ? (st.missions[s.next]?.short || st.missions[s.next]?.title) : '', nextId: s.next || null, fam: FAMILY[s.contact] || 'musica' }));
  // La storyline che stai guardando resta finché esiste; altrimenti la prima che segui (o la tessera vuota).
  if (!stories.some(s => s.name === tileStory)) tileStory = picks.follow[0] || null;
  const due = today.line.dues.map(x => ({ id: x.id, title: st.missions[x.id].title, short: st.missions[x.id].short || st.missions[x.id].title, today: x.due === day, fam: FAMILY[st.missions[x.id].contact] || 'making' })).sort((a, b) => b.today - a.today);
  const order = tileOrder(store.all('game').tiles?.order), lay = packTiles(order, tileSizes(!!due.length)), stacks = tileStacks(store.all('game').tiles?.stacks);
  // Cambiata la griglia (arriva o se ne va una scadenza) ogni tessera scivola e cresce dal posto di prima; chi sparisce resta disegnata finché serve.
  if (tileLay && motionOk() && JSON.stringify(tileLay) !== JSON.stringify(lay)) tileMove = { from: tileLay, at: performance.now() };
  if (tileMove && performance.now() - tileMove.at >= TILE_MS) tileMove = null;
  tileLay = lay;
  if (due.length) dueLast = due;
  const gone = Object.fromEntries(Object.entries(tileMove?.from || {}).filter(([k]) => !lay[k]));
  const x28 = trend({ ...st, days }, day), walk = dayTrend(x28, 'body', day).row;
  const d = {
    order, lay, gone, trend: x28, walk: walk && walk.day >= addDays(day, -2) ? walk : null,
    dues: due.length || !gone.du ? due : dueLast, dueNow: due.length,
    xp, xpAvg, xpSlices: xpSlices(entries, st.missions, xpAvg), closed: entries.filter(e => e.kind === 'mission').length, timerMin: entries.filter(e => e.kind === 'time').reduce((a, e) => a + (e.mins || 0), 0),
    streak: sk.current, best: sk.best, weekDays: sk.week, meteo: meteoFresh(meteo),
    sleepH: sleepH != null && !Number.isNaN(sleepH) ? sleepH : null, steps: dd.steps != null ? Number(dd.steps) : null, energy: dd.energy != null ? Number(dd.energy) : null,
    night: sunElevation(Date.now()) < -6, day,
    xpDays: xpDays(log, day), did: xpRows(entries, st.missions).map(x => ({ ...x, fam: FAMILY[x.contact] || 'making' })),
    stories, follow: picks.follow, storyName: tileStory,
    stacks, free: freeTiles(stacks), meals: dayMeals(dd)
  };
  // Un numero che cambia fa un piccolo salto (bump).
  const vals = { xp: `${d.xp}|${d.streak}`, me: d.meteo?.temp, bo: d.sleepH, sy: `${tileStory}|${stories.find(s => s.name === tileStory)?.done}`, du: due.length || undefined, en: d.energy ?? undefined, tr: x28.train.n };
  const bump = new Set(Object.keys(vals).filter(k => tilePrev[k] !== undefined && tilePrev[k] !== vals[k]));
  tilePrev = vals;
  if (!String(vals.sy).startsWith(`${tileSeen}|`)) bump.delete('sy');
  tileSeen = tileStory;
  tileData = d;
  return tilesStrip(d, { bump, loading: meteoBusy, edit: tileEdit, front: tileFront });
};
let tileSeen = null;
// Dopo ogni ridisegno la tessera torna sulla storyline che si stava guardando; la schermata si apre su quella.
const PEEK_OF = k => { const el = document.querySelector(`.tiles3 [data-pk=${k}]`); return el?.classList.contains('tnone') ? PEEK.none : PEEK[(el?.className.match(/fam-(\w+)/) || [])[1]] || PEEK.none; };
// Giro (Pol, 29/12, variante G di docs/tavole/pila-animazione-2.png, provata dopo la pagina): col dito di lato la tessera
// davanti gira su se stessa attorno al suo centro; a metà è di taglio e dall'altra parte entra la seguente. Lasciata oltre un
// terzo (o di slancio) finisce il giro, prima torna com'era. Dentro il riquadro, senza vedere quello che c'è dietro.
const CARD_EASE = 'cubic-bezier(.2, .8, .2, 1)';
const stacksReady = () => {
  for (const scr of document.querySelectorAll('.tiles3 .tstk')) {
    const slot = scr.dataset.slot, btn = scr.closest('.tile3');
    const cards = () => [...scr.children], frontEl = () => scr.querySelector('.tpg.front') || scr.firstElementChild;
    const other = dir => { const l = cards(), i = l.indexOf(frontEl()); return l[(i + (dir > 0 ? 1 : -1) + l.length) % l.length]; };
    const turn = (el, deg, ms = 0) => { el.style.transition = ms ? `transform ${ms}ms ${CARD_EASE}` : 'none'; el.style.transform = deg ? `perspective(500px) rotateY(${deg}deg)` : ''; };
    // f da 0 a 1: la davanti gira da 0 a 90 nella prima metà, la seguente da -90 a 0 nella seconda.
    const pose = (front, next, f, dir, ms = 0) => {
      const a = Math.min(1, f * 2), b = Math.max(0, f * 2 - 1);
      next.style.zIndex = 4;
      front.style.visibility = a < 1 ? '' : 'hidden';
      next.style.visibility = b > 0 ? '' : 'hidden';
      turn(front, dir * 90 * a, ms);
      turn(next, -dir * 90 * (1 - b), ms);
    };
    const reset = el => { el.style.visibility = ''; el.style.zIndex = ''; turn(el, 0); };
    const ink = () => btn.style.setProperty('--dotc', getComputedStyle(frontEl()).color); // gli esagoni del colore della tessera davanti
    ink();
    let g = null;
    scr.addEventListener('touchstart', e => { const p = e.touches[0]; g = { x: p.clientX, y: p.clientY, dx: 0, on: false, t: performance.now(), next: null }; }, { passive: true });
    scr.addEventListener('touchmove', e => {
      if (!g || tileDrag || trayDrag) return;
      const p = e.touches[0], dx = p.clientX - g.x, dy = p.clientY - g.y;
      if (!g.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) > Math.abs(dx)) { g = null; return; }
        if (Math.abs(dx) < 8) return;
        g.on = true; tileScroll = tileTouch = true; clearTimeout(agPressT); agPressT = null; haptic('prep');
      }
      e.preventDefault();
      const w = scr.clientWidth || 1, f = Math.min(1, Math.abs(dx) / w), dir = dx < 0 ? -1 : 1, next = other(dir);
      if (g.next && g.next !== next) reset(g.next);
      g.dx = dx; g.next = next; g.dir = dir;
      pose(frontEl(), next, f, dir);
    }, { passive: false });
    const end = () => {
      const d = g; g = null;
      if (!d?.on) return;
      const front = frontEl(), next = d.next, w = scr.clientWidth || 1, f = Math.min(1, Math.abs(d.dx) / w), speed = Math.abs(d.dx) / Math.max(1, performance.now() - d.t), motion = motionOk();
      const done = () => { tileTouch = false; setTimeout(() => { tileScroll = false; if (paintLater) { paintLater = false; paint(); } }, 60); };
      const go = (target, after) => {
        // In due tempi, perché a metà si scambia la faccia: prima la davanti fino a taglio, poi la seguente.
        if (!motion) { pose(front, next, target, d.dir); after(); return; }
        if (target > .5 && f < .5) { pose(front, next, .5, d.dir, 110); setTimeout(() => { pose(front, next, 1, d.dir, 150); setTimeout(after, 150); }, 110); }
        else if (target < .5 && f > .5) { pose(front, next, .5, d.dir, 110); setTimeout(() => { pose(front, next, 0, d.dir, 150); setTimeout(after, 150); }, 110); }
        else { pose(front, next, target, d.dir, 160); setTimeout(after, 160); }
      };
      if (!next || (f < 1 / 3 && speed < .5)) { if (!next) { done(); return; } go(0, () => { reset(next); reset(front); done(); }); return; }
      go(1, () => {
        front.classList.remove('front'); next.classList.add('front');
        reset(front); reset(next);
        const pk = next.dataset.pk;
        btn.querySelectorAll('.tdots svg').forEach(x => x.classList.toggle('on', x.dataset.dot === pk));
        ink();
        if (pk === slot) delete tileFront[slot]; else tileFront[slot] = pk;
        localStorage.setItem(FRONT_KEY, JSON.stringify(tileFront));
        btn.style.setProperty('--peek', PEEK_OF(other(1).dataset.pk));
        haptic('soft');
        done();
      });
    };
    scr.addEventListener('touchend', end, { passive: true });
    scr.addEventListener('touchcancel', end, { passive: true });
  }
};
const tilesReady = () => {
  stacksReady();
  const el = document.getElementById('tscr');
  if (!el || !tileData) return;
  const pages = storyPages(tileData);
  el.scrollLeft = Math.max(0, pages.findIndex(p => (p?.name || null) === tileStory)) * el.clientWidth;
  if (tileMove) tilesMorph(el);
  let timer = null;
  const settle = () => {
    if (tileTouch) return;
    tileScroll = tileGo = false;
    if (paintLater) { paintLater = false; paint(); }
  };
  el.addEventListener('scroll', () => {
    if (!el.isConnected || !el.clientWidth || tileMove || tileDrag) return;
    const name = pages[Math.max(0, Math.min(pages.length - 1, Math.round(el.scrollLeft / el.clientWidth)))]?.name || null;
    tileScroll = true;
    clearTimeout(timer);
    timer = setTimeout(settle, 160);
    if (tileGo || name === tileStory) return; // tileGo: la tessera ci sta andando da sola
    tileStory = tileSeen = tileData.storyName = name;
    const s = tileData.stories.find(x => x.name === name);
    el.parentElement.setAttribute('aria-label', s ? `${s.name}, ${s.done}/${s.total}` : t('tl.storyNone'));
  }, { passive: true });
  el.addEventListener('touchstart', () => { tileTouch = true; tileGo = false; }, { passive: true });
  for (const ev of ['touchend', 'touchcancel']) el.addEventListener(ev, () => { tileTouch = false; clearTimeout(timer); timer = setTimeout(settle, 160); }, { passive: true });
};
// Il movimento della griglia: larghezze, altezze e posti veri (Pol, 28/12).
// Se nel mezzo lo schermo si ridisegna, riprende da dov'era.
const TILE_EASE = 'cubic-bezier(.3, .7, .2, 1)';
const tilesMorph = scr => {
  const m = tileMove, box = scr.closest('.tiles3'), run = [], went = performance.now() - m.at;
  const go = (el, frames) => { const a = el.animate(frames, { duration: TILE_MS, easing: TILE_EASE, fill: 'both' }); a.currentTime = went; run.push(a); };
  for (const el of box.children) {
    const a = m.from[el.dataset.k], b = tileLay[el.dataset.k];
    if (a && b) {
      if (JSON.stringify(a) !== JSON.stringify(b)) go(el, [tileBox(a), tileBox(b)]);
      if (a.size !== b.size) for (const c of el.children) go(c, [{ opacity: 0 }, { opacity: 1 }]);
    } else {
      go(el, b ? [{ opacity: 0, transform: 'scale(.5)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.5)' }]);
      if (!b) el.inert = true;
    }
  }
  const page = Math.max(0, storyPages(tileData).findIndex(p => (p?.name || null) === tileStory));
  const follow = () => {
    if (!box.isConnected) return;
    scr.scrollLeft = page * scr.clientWidth;
    if (performance.now() - m.at < TILE_MS) { requestAnimationFrame(follow); return; }
    for (const el of [...box.children]) if (!tileLay[el.dataset.k]) el.remove();
    run.forEach(a => a.cancel());
    tileData.gone = {};
    scr.scrollLeft = page * scr.clientWidth;
    requestAnimationFrame(() => { if (tileMove === m) tileMove = null; });
  };
  follow();
};
// Tenendo premuta una tessera la si porta dove si vuole: le altre le fanno posto, l'ordine resta salvato in game/tiles.
const tileLift = el => {
  const r = el.getBoundingClientRect(), ghost = el.cloneNode(true);
  ghost.classList.add('tzghost');
  Object.assign(ghost.style, { width: `${r.width}px`, height: `${r.height}px`, left: `${r.left}px`, top: `${r.top}px`, margin: 0 });
  document.body.appendChild(ghost);
  const scr = el.querySelector('.tscr');
  if (scr) ghost.querySelector('.tscr').scrollLeft = scr.scrollLeft;
  el.classList.add('tzup');
  tileDrag = { el, ghost, k: el.dataset.k, box: el.parentElement, dx: agPressAt.x - r.left, dy: agPressAt.y - r.top, w: r.width, h: r.height, order: tileData.order };
  document.documentElement.classList.add('agdragging');
  haptic('rigid');
  tileEdit = true; // tenendo premuto si entra in modifica, come la Home dell'iPhone (Pol, 29/12)
  el.parentElement.classList.add('tedit');
};
const tileShift = lay => {
  for (const el of tileDrag.box.children) {
    const c = getComputedStyle(el), from = { left: c.left, top: c.top }, to = tileBox(lay[el.dataset.k]);
    if (el.style.top === to.top && JSON.stringify(tileLay[el.dataset.k]) === JSON.stringify(lay[el.dataset.k])) continue;
    el.getAnimations().filter(a => !(a instanceof CSSAnimation)).forEach(a => a.cancel());
    Object.assign(el.style, to);
    if (motionOk()) el.animate([from, { left: to.left, top: to.top }], { duration: 240, easing: TILE_EASE });
  }
  tileLay = tileData.lay = lay;
};
root.addEventListener('touchstart', e => {
  const el = tab === 'today' && e.touches.length === 1 && !tileMove && e.target.closest('.tiles3 .tile3');
  if (!el) return;
  agPressAt = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  agDragOff();
  agPressT = setTimeout(() => { agPressT = null; if (el.isConnected && !tileScroll) tileLift(el); }, tileEdit ? 180 : 420);
}, { passive: true });
root.addEventListener('touchmove', e => {
  if (!tileDrag) return;
  e.preventDefault();
  const d = tileDrag, p = e.touches[0], left = p.clientX - d.dx, top = p.clientY - d.dy, b = d.box.getBoundingClientRect();
  d.ghost.style.left = `${left}px`;
  d.ghost.style.top = `${top}px`;
  const order = dropTile(d.order, tileSizes(!!tileLay.du), d.k, (left + d.w / 2 - b.left) / b.width * 4, (top + d.h / 2 - b.top) / b.height * 4);
  if (order.join() === d.order.join()) return;
  d.order = order;
  haptic('tick');
  tileShift(packTiles(order, tileSizes(!!tileLay.du)));
}, { passive: false });
const tileDrop = e => {
  if (!tileDrag || e.touches?.length) return;
  const d = tileDrag;
  agDragEaten = Date.now();
  document.documentElement.classList.remove('agdragging');
  const end = () => {
    d.ghost.remove();
    d.el.classList.remove('tzup');
    tileDrag = null;
    if (d.order.join() !== tileData.order.join()) runAction(() => saveTiles(d.order, tileData.stacks));
    paint();
  };
  haptic('soft');
  if (!motionOk()) { end(); return; }
  d.el.getAnimations().filter(a => !(a instanceof CSSAnimation)).forEach(a => a.finish()); // il tremolio della modifica è infinito
  const at = d.el.getBoundingClientRect();
  d.ghost.animate([{}, { left: `${at.left}px`, top: `${at.top}px`, transform: 'none' }], { duration: 180, easing: TILE_EASE, fill: 'forwards' }).onfinish = end;
};
for (const ev of ['touchend', 'touchcancel']) root.addEventListener(ev, tileDrop);
const slotAt = (x, y) => { const el = document.elementFromPoint(x, y)?.closest('.tiles3 .tile3'); return el && STACKABLE.includes(el.dataset.k) ? el : null; };
root.addEventListener('touchstart', e => {
  const chip = tileEdit && e.touches.length === 1 && e.target.closest('.ttray [data-tray]');
  if (!chip) return;
  const r = chip.getBoundingClientRect(), p = e.touches[0], ghost = chip.cloneNode(true);
  ghost.classList.add('tzghost');
  Object.assign(ghost.style, { width: `${r.width}px`, height: `${r.height}px`, left: `${r.left}px`, top: `${r.top}px`, margin: 0 });
  document.body.appendChild(ghost);
  trayDrag = { k: chip.dataset.tray, ghost, dx: p.clientX - r.left, dy: p.clientY - r.top, over: null };
  document.documentElement.classList.add('agdragging');
  haptic('rigid');
}, { passive: true });
root.addEventListener('touchmove', e => {
  if (!trayDrag) return;
  e.preventDefault();
  const d = trayDrag, p = e.touches[0];
  d.ghost.style.left = `${p.clientX - d.dx}px`;
  d.ghost.style.top = `${p.clientY - d.dy}px`;
  const over = slotAt(p.clientX, p.clientY);
  if (over === d.over) return;
  d.over?.classList.remove('tdrop');
  over?.classList.add('tdrop');
  if (over) haptic('tick');
  d.over = over;
}, { passive: false });
const trayDrop = e => {
  if (!trayDrag || e.touches?.length) return;
  const d = trayDrag;
  trayDrag = null;
  agDragEaten = Date.now();
  d.ghost.remove();
  document.documentElement.classList.remove('agdragging');
  d.over?.classList.remove('tdrop');
  if (!d.over) { paint(); return; }
  haptic('done');
  tileFront[d.over.dataset.k] = d.k;
  localStorage.setItem(FRONT_KEY, JSON.stringify(tileFront));
  saveStacks(stackAdd(tileData.stacks, d.over.dataset.k, d.k));
};
for (const ev of ['touchend', 'touchcancel']) root.addEventListener(ev, trayDrop);
// Toccare una tessera la apre a tutto schermo; se il dato manca, porta a metterlo.
const tapTile = k => {
  const d = tileData;
  if (!d) return;
  if (k === 'me' && !d.meteo) {
    if (meteoBusy) return;
    meteoBusy = true;
    document.querySelector('.tile3[data-k=me]')?.classList.add('tload');
    refreshMeteo(true).then(ok => { meteoBusy = false; paint(); if (!ok) showToast(t('tl.meteoNo')); });
    return;
  }
  if ((k === 'bo' && d.sleepH == null) || (k === 'en' && d.energy == null)) { openDetail('nights', current.day); return; }
  if (k === 'st' && !d.walk) return;
  if (k === 'sy' && !d.storyName) {
    if (!d.stories.length) { goTab('missions'); return; }
    tileStory = tileSeen = d.storyName = d.stories[0].name;
    openTile('sy');
    return;
  }
  openTile(k);
};
const doFollow = name => {
  const r = runAction(s => toggleFollow(s, name, Date.now()));
  if (!r) return;
  if (r.full) { showToast(t('tl.followFull')); return; }
  paint();
  showToast(t(r.followed ? 'tl.followOn' : 'tl.followOff', { v: name }), null, { label: t('undo'), fn: () => { runAction(s => toggleFollow(s, name, Date.now())); paint(); } });
};
// Il Lad vive: ogni tanto guarda verso Adesso, la sera tardi sbadiglia, si agita se qualcosa scade o inizia tra poco.
setInterval(() => {
  if (document.visibilityState !== 'visible' || tab !== 'today' || !current || celebrate || ladTrip || tileCard || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!theLad.resting()) return;
  // Il Lad è uno solo dalla v101 (theLad): si muove solo se è in testata, non dentro una schermata o in volo.
  if (!theLad.el.isConnected || !theLad.el.closest('#ladSlot')) return;
  const hr = new Date(Date.now()).getHours(), line = current.line;
  const soon = line?.events.some(ev => ev.start - line.nowMin > 0 && ev.start - line.nowMin <= 30);
  const anim = soon ? 'fidget' : (hr >= 23 || hr < 5) ? 'yawn' : 'peek';
  theLad.play(anim);
}, 20000);

let pplOpen = null; // gruppo di persone aperto nel contatto Persone
// Persone: dal nome (con gli alias) o dalla chiave della scheda.
const openPerson = (name, key) => openPlace('u', key || peopleIndex(store.all('network'), store.all('missions')).resolve(name));

const shutSheet = (fromHistory = false, motion) => {
  if (!openId && !placeOpen) return;
  if (sheetShutting) { if (fromHistory) sheetShutting.fromHistory = true; return; }
  const box = document.querySelector('#sheetSlot .msheet.msx');
  if (box && openId && motionOk()) {
    const job = sheetShutting = { fromHistory };
    sheetOut(box, motion).then(() => { if (sheetShutting !== job) return; sheetShutting = null; shutNow(job.fromHistory); });
    return;
  }
  shutNow(fromHistory);
};
// Fatta dalla scheda: festa (spunta, XP, esagono pieno), poi un passo indietro nel sentiero e la missione si chiude.
let festId = null;
const festClose = (id, force) => {
  if (festId) return;
  festId = id;
  const box = document.querySelector('#sheetSlot .msheet.msx');
  const fest = box?.querySelector('.mfest');
  if (fest) Object.assign(fest.style, { top: `${box.scrollTop}px`, height: `${box.clientHeight}px`, bottom: 'auto' });
  box?.classList.add('fest');
  setTimeout(() => { backCard(); setTimeout(() => { festId = null; doClose(id, force); }, 340); }, 820);
};
const shutNow = (fromHistory = false) => {
  if (!openId && !placeOpen) return;
  const y = sheetScrollY;
  sheetScrollY = null;
  if (y != null) requestAnimationFrame(() => { window.scrollTo(0, y); setTimeout(() => window.scrollTo(0, y), 60); });
  trails[tab] = [];
  syncTop();
  if (mapSel) { mapSel = null; paint(); }
  paintSheet();
  // Il ritorno nella cronologia è solo suo: senza `skipPop` chiudeva anche la pagina sotto (Tu, contatto).
  if (!fromHistory && history.state?.sheet) { skipPop = true; history.back(); }
};
// Trascina giù, X, tocco fuori, Esc, entrata: una regola sola per tutti i fogli (ui/sheets.js).
// La sezione di un LAD (.ckl) è una schermata intera come le tessere, ma si chiude da sé: X, trascina giù, tocco fuori.
const shutLad = () => { if (!ladPage) return; ladPage = null; if (history.state?.mc) { skipPop = true; history.back(); } paint(); };
createSheets({ root, own: (motion, box) => box.matches('.ckl') ? shutLad() : box.matches('.tcard') ? shutTile(motion) : shutSheet(false, motion), sourceOf: srcOf, grow: (box, from) => box.animate([{ clipPath: clipOf(box, from) }, { clipPath: `inset(0px 0px 0px 0px round ${box.matches('.mcard') ? '0px' : '22px 22px 0px 0px'})` }], { duration: 420, easing: 'cubic-bezier(.2, .8, .2, 1)' }) });
window.addEventListener('popstate', () => {
  if (skipPop) { skipPop = false; return; }
  // Un link #m= (widget, Calendario, notifica) cambia l'indirizzo e il browser lo dà anche come "indietro": non è un
  // indietro, è la scheda nuova che arriva (hashchange → readDeep). Prima chiudeva quella aperta e basta (Pol, 29/12).
  if (/^#[mtd]=/.test(location.hash)) return;
  if (plus) closePlus(true);
  else if (entryOpen) { entryOpen = null; document.getElementById('daySlot').innerHTML = ''; }
  else if (idk.sheet) closeIdk(true);
  else if (offOpen && !openId && !moveId) closeOff(true);
  else if (detail && !openId && !placeOpen && !moveId) closeDetail(true);
  else if (openId || placeOpen) backCard(true);
  else if ((meShown() || tileCard) && wipOpen) { wipOpen = false; paint(); }
  else if (ladPage) { ladPage = null; paint(); }
  else if (tileCard) shutTile({}, true);
  else if (meShown() && meCard) closeMeCard(true);
  else if (meShown()) closeMe(true);
});
let toastFn = null;
const showToast = (text, undo = null, extra = null) => {
  const el = document.getElementById('toast');
  if (!el) return;
  lastUndo = undo;
  toastFn = extra?.fn || null;
  el.className = 'toast';
  el.style.transition = el.style.transform = el.style.opacity = '';
  el.innerHTML = `<span>${esc(text)}</span>${extra || undo ? `<span class="tbtns">${extra ? `<button data-act="toastAct">${esc(extra.label)}</button>` : ''}${undo ? `<button data-act="undo">${t('undo')}</button>` : ''}</span>` : ''}`;
  el.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.classList.remove('on'); lastUndo = null; }, undo ? 7000 : 3000);
};

// "A motore acceso" (Pol, 25/12): dopo una chiusura l'avviso mostra l'esagono fatto e, se c'è, la prossima sullo stesso filo.
// Una proposta ignorata non torna per oggi. Le chiusure segnate a posteriori non propongono niente.
const MOTO_MS = 12000;
let motoSkip = { day: null, ids: [] };
const showMoto = (r, id, at, extra = null) => {
  const missions = store.all('missions'), m = missions[id], now = Date.now(), day = gameDay(now);
  const name = t(`contact.${r.summary.contact}`);
  const late = at < now - 60000 ? t('closedAt', { t: new Date(at).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' }) }) : '';
  if (motoSkip.day !== day) motoSkip = { day, ids: [] };
  const nx = !askQueue.length && now - at < 30 * 60000 ? threadNext({ ...snapshot(), days: store.all('days'), seasons: store.all('seasons') }, id, now, { skip: motoSkip.ids }) : null;
  showToast('', r.undo, extra);
  const el = document.getElementById('toast');
  if (!el) return;
  const next = nx && missions[nx.id];
  // Quanto è durata: dal timer o dalla stima (Pol, 27/12). Ignorata resta uno spillo; le cose da un attimo non la chiedono.
  const shut = r.undo?.day && (store.all('log')[r.undo.day]?.entries || []).find(e => e.kind === 'mission' && e.missionId === id && r.undo.ids.includes(e.id));
  const ask = shut && durationAsk(snapshot(), r.undo.day, shut.id);
  const dur = ask && !ask.short ? { ...ask, day: r.undo.day } : null;
  if (next) motoSkip.ids.push(nx.id);
  const note = [r.summary.combo ? `combo ×${r.summary.combo}` : '', late].filter(Boolean).join(' · ');
  el.className = `toast moto fam-${familyOf(next || m) ?? 'making'}`;
  el.style.setProperty('--moms', `${MOTO_MS}ms`);
  el.innerHTML = motoHtml({ xp: r.summary.xp, name, note, from: familyOf(m) ?? 'making', next, nextXp: nx?.xp, mins: nx?.mins, combo: nx?.combo, undo: !!r.undo, extra: extra?.label, dur });
  el.classList.add('on');
  // Con la durata da dire l'avviso resta un po' di più.
  if (dur && !next) { clearTimeout(toastTimer); toastTimer = setTimeout(() => hideToast(el), MOTO_MS); }
  if (!next) return;
  clearTimeout(toastTimer);
  const go = () => { if (!el.querySelector('.mogo')) return; el.classList.add('mogoing'); toastTimer = setTimeout(() => hideToast(el), MOTO_MS); };
  toastTimer = setTimeout(go, motionOk() ? 700 : 0);
};

// La durata di una cosa fatta, dall'avviso di chiusura o dalla nuvoletta della barra: − e + di 5 minuti, o si scrive.
const durHold = el => { const box = el.closest('.toast'); if (box) { clearTimeout(toastTimer); toastTimer = setTimeout(() => hideToast(box), 25000); } };
const durMins = el => el.closest('.durq').querySelector('input');
const durSet = (el, v) => { const n = Math.max(1, Math.min(600, Math.round(Number(v)) || 1)); durMins(el).value = n; if (lineSel && el.closest('.dbub')) lineSel.mins = n; durHold(el); };
const durStep = (el, k) => { const n = Number(durMins(el).value) || 0; durSet(el, Math.max(5, k > 0 ? Math.floor(n / 5) * 5 + 5 : Math.ceil(n / 5) * 5 - 5)); };
const durOk = el => {
  const { e: id, day } = el.dataset, mins = Number(durMins(el).value), box = el.closest('.toast');
  const e = store.all('log')[day]?.entries?.find(x => x.id === id);
  if (!e || !(mins >= 1)) return;
  const same = e.kind === 'time' && e.mins === mins;
  const r = same ? null : runAction(s => e.kind === 'time' ? editEntry(s, day, id, { mins }) : giveDuration({ ...s, days: store.all('days') }, day, id, mins));
  if (!same && !r) return;
  const xp = r ? r.summary.xp : e.xp;
  if (box) {
    // Annulla della chiusura toglie anche la durata appena data.
    if (r && lastUndo && e.kind !== 'time') lastUndo = { ...lastUndo, ids: [...lastUndo.ids, ...r.undo.ids] };
    el.closest('.durq').outerHTML = `<div class="durset mono">${glyph.check}${esc(t('dur.set', { n: mins, xp }))}</div>`;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => hideToast(box), 6000);
    paint();
    return;
  }
  lineSel = null;
  paint();
  if (r) showToast(t('dur.set', { n: mins, xp }), r.undo);
};
root.addEventListener('input', e => { if (e.target.id === 'durMins') { if (lineSel && e.target.closest('.dbub')) lineSel.mins = Number(e.target.value) || 1; durHold(e.target); } });
root.addEventListener('focusin', e => { if (e.target.id === 'durMins') { e.target.select(); durHold(e.target); } });
root.addEventListener('keydown', e => { if (e.target.id === 'durMins' && e.key === 'Enter') { e.preventDefault(); durOk(e.target.closest('.durq').querySelector('.durok')); } });

// Barra (Pol, 24/12, come l'app di Claude per iOS): solo icone; scorrendo il dito l'ovale lo segue, sopra il dito compare il nome,
// a tutto schermo scorre l'anteprima col logo della pagina; alzando il dito la pagina si carica.
const NAV_TABS = ['today', 'missions', 'agenda', 'map'];
let navScrub = null;
// La barra si crea una volta sola, fuori dalla pagina: cambiando schermata cambia il contenuto, la barra resta (Pol, 24/12).
let navBar = null;
const navEl = () => navBar;
const ensureNav = () => {
  if (!navBar) {
    navBar = document.createElement('nav');
    navBar.className = 'pillnav';
    navBar.setAttribute('aria-label', 'LifeLAD');
    navBar.innerHTML = `<span class="nind" aria-hidden="true"></span><span class="nlab" aria-hidden="true"></span>${navItems('ni', tab)}`;
    document.body.appendChild(navBar);
    navBar.addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b && !navBar.dataset.justScrubbed) { haptic('rigid'); goTab(b.dataset.tab); } delete navBar.dataset.justScrubbed; });
    navBar.addEventListener('touchstart', navStart, { passive: true });
    navBar.addEventListener('touchmove', navTouchMove, { passive: false });
    navBar.addEventListener('touchend', navEnd);
    navBar.addEventListener('touchcancel', navEnd);
  }
  navBar.hidden = view !== 'home';
  for (const b of navBar.querySelectorAll('[data-tab]')) { const on = b.dataset.tab === tab; b.classList.toggle('on', on); if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current'); }
  requestAnimationFrame(() => placeInd());
};
const navBtns = () => [...(navBar?.querySelectorAll('[data-tab]') || [])];
const placeInd = (x = null) => {
  const nav = navEl(), ind = nav?.querySelector('.nind');
  if (!nav || !ind) return;
  const btns = navBtns(), nr = nav.getBoundingClientRect();
  const on = btns.find(b => b.dataset.tab === tab) || btns[0];
  if (!on) return;
  const w = on.getBoundingClientRect().width;
  const left = x == null ? on.getBoundingClientRect().left - nr.left : Math.max(5, Math.min(nr.width - w - 5, x - nr.left - w / 2));
  ind.style.width = `${w}px`;
  ind.style.transform = `translateX(${left}px)`;
};
addEventListener('resize', () => placeInd());
// Fluido (Pol, 24/12: era la parte meno stabile): misure prese una volta all'appoggio del dito, un aggiornamento per fotogramma,
// anteprima già pronta, solo trasformazioni (niente sfocature né ritardi).
let navGeo = null, navRaf = 0, navX = 0;
const navIndexAt = x => {
  const g = navGeo || (() => { const r = navEl().getBoundingClientRect(); return { left: r.left, width: r.width }; })();
  return Math.max(0, Math.min(NAV_TABS.length - 1, Math.floor(((x - g.left) / g.width) * NAV_TABS.length)));
};
let navPv = null;
const navPreview = () => {
  if (!navPv) {
    navPv = document.createElement('div');
    navPv.className = 'navpv';
    navPv.innerHTML = `<div class="npvt">${NAV_TABS.map(k => `<div class="npvs"><span class="npvi">${navIcon('npv', k)}</span><b>${t(`nav.${k}`)}</b></div>`).join('')}</div>`;
    document.body.appendChild(navPv);
  }
  return navPv;
};
const navFrame = () => {
  navRaf = 0;
  if (!navScrub || !navGeo) return;
  const g = navGeo, x = navX;
  const rel = Math.max(0, Math.min(g.width, x - g.left));
  const pos = Math.max(0, Math.min(NAV_TABS.length - 1, (rel / g.width) * NAV_TABS.length - 0.5));
  // Calamita: il logo segue il dito ma si ferma al centro e passa in fretta al successivo.
  const base = Math.floor(pos), f = pos - base;
  const snap = base + (f < 0.5 ? 4 * f * f * f : 1 - 4 * (1 - f) ** 3);
  g.track.style.transform = `translate3d(${-snap * g.vw}px,0,0)`;
  const left = Math.max(5, Math.min(g.width - g.btnW - 5, rel - g.btnW / 2));
  g.ind.style.transform = `translate3d(${left}px,0,0)`;
  g.lab.style.transform = `translate3d(${Math.max(40, Math.min(g.width - 40, rel))}px,0,0) translateX(-50%)`;
  const i = Math.max(0, Math.min(NAV_TABS.length - 1, Math.floor((rel / g.width) * NAV_TABS.length)));
  // Nel guscio la vibrazione arriva anche mentre il dito scorre: uno scatto secco a ogni schermata attraversata
  // (con lo scatto di selezione non si sentiva, Pol 25/12).
  if (i !== navScrub.i) { navScrub.i = i; g.lab.textContent = t(`nav.${NAV_TABS[i]}`); haptic('rigid'); }
};
function navStart(e) {
  if (e.touches.length !== 1) return;
  const nav = navEl(), r = nav.getBoundingClientRect(), btn = navBtns()[0];
  const pv = navPreview();
  navGeo = { left: r.left, width: r.width, btnW: btn ? btn.getBoundingClientRect().width : r.width / 4, vw: innerWidth,
    ind: nav.querySelector('.nind'), lab: nav.querySelector('.nlab'), track: pv.querySelector('.npvt') };
  navScrub = { moved: false, x: e.touches[0].clientX, i: navIndexAt(e.touches[0].clientX) };
}
function navTouchMove(e) {
  if (!navScrub) return;
  const p = e.touches[0];
  if (!navScrub.moved && Math.abs(p.clientX - navScrub.x) < 8) return;
  if (!navScrub.moved) {
    navScrub.moved = true;
    navEl()?.classList.add('scrubbing');
    navGeo.lab.textContent = t(`nav.${NAV_TABS[navScrub.i]}`);
    navPreview().classList.add('on');
  }
  e.preventDefault();
  navX = p.clientX;
  if (!navRaf) navRaf = requestAnimationFrame(navFrame);
}
function navEnd(e) {
  if (!navScrub) return;
  const { moved, i } = navScrub;
  navScrub = null;
  navEl()?.classList.remove('scrubbing');
  navPv?.classList.remove('on');
  if (navRaf) { cancelAnimationFrame(navRaf); navRaf = 0; }
  navGeo = null;
  if (!moved) return;
  e?.preventDefault?.();
  navBar.dataset.justScrubbed = '1';
  setTimeout(() => { if (navBar) delete navBar.dataset.justScrubbed; }, 400);
  const next = NAV_TABS[i];
  if (next && next !== tab) goTab(next);
  else placeInd();
}

// Avvisi: uno swipe (in giù, o in su quando l'avviso sta in alto) li nasconde subito (Pol, 24/12).
let toastDrag = null;
const TOAST_AWAY = 36;
const hideToast = el => {
  clearTimeout(toastTimer);
  lastUndo = null;
  el.classList.remove('on');
  el.style.transition = el.style.transform = el.style.opacity = '';
};
root.addEventListener('touchstart', e => {
  const el = e.target.closest?.('.toast.on');
  if (!el || e.touches.length !== 1) return;
  toastDrag = { el, y: e.touches[0].clientY, dy: 0, up: document.documentElement.classList.contains('ask-open') };
  el.style.transition = 'none';
}, { passive: true });
root.addEventListener('touchmove', e => {
  if (!toastDrag) return;
  const raw = e.touches[0].clientY - toastDrag.y;
  const dy = toastDrag.up ? Math.min(0, raw) : Math.max(0, raw);
  toastDrag.dy = dy;
  toastDrag.el.style.transform = `translate(-50%, ${dy}px)`;
  toastDrag.el.style.opacity = String(Math.max(0.15, 1 - Math.abs(dy) / 110));
  if (Math.abs(dy) > 3) e.preventDefault();
}, { passive: false });
const toastEnd = () => {
  if (!toastDrag) return;
  const { el, dy } = toastDrag;
  toastDrag = null;
  if (Math.abs(dy) > TOAST_AWAY) { haptic('soft'); el.style.transition = 'opacity .15s, transform .15s'; el.style.transform = `translate(-50%, ${dy > 0 ? 80 : -80}px)`; el.style.opacity = '0'; setTimeout(() => hideToast(el), 160); }
  else { el.style.transition = el.style.transform = el.style.opacity = ''; }
};
root.addEventListener('touchend', toastEnd);
root.addEventListener('touchcancel', toastEnd);

const applyWrites = writes => {
  for (const w of writes) {
    if (w.op === 'delete') store.remove(w.coll, w.id, w.message);
    else store.set(w.coll, w.id, w.data, w.message);
  }
};

const runAction = fn => {
  const r = fn(snapshot());
  if (r) applyWrites(r.writes);
  return r;
};

const doClose = (id, force = false) => {
  // Oggi dinamica: chiudendo Adesso la scheda vola via e la prossima entra da sotto.
  const card = document.querySelector('.colnow .now');
  if (card && current?.now?.id === id && !card.classList.contains('fly') && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    card.classList.add('fly');
    setTimeout(() => { nowEnter = true; doCloseNow(id, force); setTimeout(() => { nowEnter = false; }, 600); }, 260);
    return;
  }
  doCloseNow(id, force);
};
// Chiusure segnate dopo: l'impegno alla sua fine, le cose che servono a un impegno già iniziato prima del suo inizio
// (core/closeat.js); l'avviso offre "Segna adesso" (Pol, 24/12 e 29/12).
const doCloseNow = (id, force = false, atNow = false) => {
  // Col timer ancora acceso è durato davvero fino a adesso.
  const tm = store.all('game').timer, live = tm?.active && tm.missionId === id;
  const at = atNow ? Date.now() : closeAt(store.all('missions'), id, Date.now(), { live });
  const r = runAction(s => closeMission(s, id, at, { force }));
  if (!r) return;
  const by = store.all('missions')[id];
  if (by?.status === 'done') {
    askQueue = supersededBy(store.all('missions'), by, Date.now());
    askTot = askQueue.length;
  }
  const fam = familyOf(store.all('missions')[id] || {});
  celebrate = { family: fam, at: Date.now() };
  paint();
  setTimeout(() => { celebrate = null; paint(); }, 2600);
  const undo = r.undo;
  showMoto(r, id, at, at < Date.now() - 60000 ? { label: t('markNow'), fn: () => { applyWrites(undoWrites(snapshot(), undo)); doCloseNow(id, force, true); } } : null);
};

// Missioni superate: la domanda dopo la chiusura, una alla volta, e le stesse risposte dal riquadro "Da sistemare".
const paintAsk = () => {
  const slot = document.getElementById('askSlot');
  if (!slot) return;
  const missions = store.all('missions');
  askQueue = askQueue.filter(o => missions[o.id] && missions[o.id].status !== 'done' && missions[o.by]);
  slot.innerHTML = askQueue.length ? askHtml(askQueue[0], missions, { n: askTot - askQueue.length + 1, tot: askTot }) : '';
  document.documentElement.classList.toggle('ask-open', askQueue.length > 0);
};

const doSettle = (how, id, by) => {
  const now = Date.now();
  const r = runAction(s => how === 'absorb' ? absorbMission(s, id, by, now) : how === 'drop' ? dropMission(s, id, now) : keepMission(s, id, now));
  askQueue = askQueue.filter(o => o.id !== id);
  paint();
  if (!r) return;
  showToast(how === 'absorb' ? t('ask.absorbed', { xp: r.summary.xp, name: t(`contact.${r.summary.contact}`) }) : how === 'drop' ? t('ask.dropped') : t('ask.kept'), r.undo);
};

// Il piatto scelto diventa una missione e va in Adesso.
const doCook = dishId => {
  const r = runAction(s => chooseDish(s, dishId, Date.now()));
  if (!r) return;
  haptic('tap');
  setPin(r.summary.id);
  nowEnter = true;
  paint();
  setTimeout(() => { nowEnter = false; }, 600);
  showToast(t('cook.picked'), r.undo);
};

const doStop = () => {
  const r = runAction(s => stopTimer(s, Date.now()));
  if (!r) return;
  showToast(r.summary.mins >= 1 ? t('timeLogged', { xp: r.summary.xp, n: r.summary.mins }) : t('tooShort'), r.undo);
};

const hmRome = ms => new Date(ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Rome' });
const doStart = (id, since = false) => {
  setPin(id);
  viewDay = null;
  const from = since ? begunAt(store.all('missions')[id], Date.now(), store.all('game').timer) : null;
  const r = runAction(s => startTimer(s, id, Date.now(), undefined, from ?? undefined));
  if (r && from != null) showToast(t('o3.since', { t: hmRome(from) }), r.undo);
  if (r) window.scrollTo({ top: 0, behavior: 'smooth' });
};

const doStep = (id, i) => {
  setPin(id);
  const r = runAction(s => toggleStep(s, id, i, Date.now()));
  if (r?.summary.xp) showToast(t('started', { xp: r.summary.xp }), r.undo);
};

const doReopen = (id = openId) => {
  const r = runAction(s => reopenMission(s, id, Date.now()));
  if (r) showToast(t('reopened', { xp: r.summary.xp }), r.undo);
};

const doPick = id => {
  const r = runAction(s => togglePick(s, id, Date.now()));
  if (r) showToast(r.summary.picked ? t('queued') : t('unqueued'), r.undo);
};

const doUnlock = () => {
  const r = runAction(s => unlockMission(s, openId));
  if (r) showToast(t('unlocked'), r.undo);
};

const doUndo = () => {
  if (!lastUndo) return;
  applyWrites(undoWrites(snapshot(), lastUndo));
  lastUndo = null;
  showToast(t('undone'));
};

setInterval(() => {
  if (view !== 'home' || !store || document.visibilityState !== 'visible') return;
  if (Math.floor(Date.now() / 60000) !== paintedMinute) paint();
  for (const c of [document.getElementById('clock'), document.getElementById('sheetClock')]) {
    if (c && current?.timer) c.textContent = timerClock(current.timer);
  }
}, 1000);

const render = () => {
  if (mapView?.view && mapView.touched) mapAt = { ...mapView.view };
  mapView?.destroy();
  mapSheet?.destroy();
  mapView = mapSheet = null;
  root.innerHTML = view === 'step' ? screens[`step${step}`]() : screens[view]();
  paint();
  ensureNav();
};

const go = v => { view = v; error = ''; render(); };

const checkKey = async () => {
  draft.token = document.getElementById('token').value.trim();
  draft.repo = document.getElementById('repo').value.trim();
  if (!draft.token || !draft.repo.includes('/')) return;
  busy = true; error = ''; render();
  const [owner, repo] = draft.repo.split('/');
  try {
    const gh = createGitHub({ owner, repo, token: draft.token });
    const head = await gh.head();
    if (!head.sha) throw new GitHubError(404);
    step = 3;
  } catch (e) {
    error = e.limited ? t('status.limit') : e.status === 401 || e.status === 403 ? t('errAuth') : e.status === 404 ? t('errNotFound') : e.status === 0 ? t('errOffline') : t('errOther');
  }
  busy = false;
  view = 'step';
  render();
};

const finish = async () => {
  draft.expires = document.getElementById('expires').value || draft.expires;
  config = { repo: draft.repo, token: draft.token, expires: draft.expires };
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
  go('loading');
  await startStore();
  if (store.status.state === 'ready') { go('home'); scheduleSync(); }
  else { error = t(`status.${store.status.state}`); render(); }
};

const replayLad = () => {
  if (!meShown()) { theLad.play(STATE_ANIM[current?.lad ?? 'pronto']); return; }
  const svg = document.querySelector('.melad svg.lad');
  if (!svg) return;
  const classes = [...svg.classList].filter(c => c !== 'lad');
  svg.classList.remove(...classes);
  void svg.getBoundingClientRect();
  svg.classList.add(...classes);
};

// Con un selettore di data o ora in uso la pagina non si ridisegna (ui/keep.js): lo fa quando si esce dal campo.
root.addEventListener('focusout', () => setTimeout(() => { if (paintLater && !openPicker()) { paintLater = false; paint(); } }, 300));
// Pressione lunga su un esagono di missione: la mette in Oggi o la toglie (Pol, 26/12/2026, "Missioni come archivio").
// Il tocco che segue non apre la scheda; muovendo il dito (scorrere) non parte.
let pressT = null, pressAt = null, pressEaten = 0;
const pressOff = () => { clearTimeout(pressT); pressT = null; };
root.addEventListener('pointerdown', e => {
  const el = e.target.closest('[data-pick]');
  if (!el) return;
  pressAt = { x: e.clientX, y: e.clientY };
  pressOff();
  pressT = setTimeout(() => { pressT = null; pressEaten = Date.now(); haptic('rigid'); doPick(el.dataset.pick); }, 480);
});
root.addEventListener('pointermove', e => { if (pressT && Math.hypot(e.clientX - pressAt.x, e.clientY - pressAt.y) > 8) pressOff(); }, { passive: true });
for (const type of ['pointerup', 'pointercancel']) root.addEventListener(type, pressOff);
root.addEventListener('click', e => { if (pressEaten && Date.now() - pressEaten < 800) { pressEaten = 0; e.stopPropagation(); e.preventDefault(); } }, true);
root.addEventListener('contextmenu', e => { if (e.target.closest('[data-pick]')) e.preventDefault(); });
// Su iPhone e iPad i link di Gmail aprono la mail nell'app Gmail, dovunque compaiano (core/text.js gmailApp).
const onIos = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
if (onIos) document.addEventListener('click', e => {
  const a = e.target.closest?.('a[href^="https://mail.google.com/"]'), to = a && gmailApp(a.href);
  if (to) { a.removeAttribute('target'); a.href = to; }
}, true);
root.addEventListener('click', e => { const p = openPicker(); if (p && !p.contains(e.target) && !e.target.closest('label')?.contains(p)) p.blur(); }, true);
root.addEventListener('click', e => { if (tileEdit && !tileDrag && !e.target.closest('.tiles3, .ttray')) { e.stopPropagation(); e.preventDefault(); editOff(); } }, true);

root.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || (e.target.closest('a[href]') && !el.matches('a'))) return;
  if (el.dataset.act === 'closeSheet' && e.target.closest('[data-stop]') && !e.target.closest('.iconbtn')) return;
  const act = el.dataset.act;
  if (HAPTIC[act]) haptic(HAPTIC[act]);
  if (act !== 'signOut') signOutArmed = false;
  // Inizia o la scheda dalla proposta: l'avviso ha finito.
  if (el.closest('.moto') && ['start', 'open'].includes(act)) hideToast(el.closest('.moto'));
  if (act === 'lang') { setLang(el.dataset.lang); render(); }
  else if (act === 'begin') { view = 'step'; step = 1; error = ''; render(); }
  else if (act === 'back') { error = ''; if (step === 1) go(config ? 'home' : 'welcome'); else { step -= 1; render(); } }
  else if (act === 'next') { step = 2; render(); }
  else if (act === 'check') checkKey();
  else if (act === 'finish') finish();
  else if (act === 'settings') { sheet = true; render(); }
  else if (act === 'closeSheet') { sheet = false; render(); }
  else if (act === 'refresh') refreshAll();
  else if (act === 'replay') replayLad();
  else if (act === 'close' && el.closest('.msheet.msx') && openId === el.dataset.id && motionOk()) festClose(el.dataset.id, !!el.dataset.force);
  else if (act === 'close') doClose(el.dataset.id, !!el.dataset.force);
  else if (act === 'settle') doSettle(el.dataset.how, el.dataset.id, el.dataset.by);
  else if (act === 'remRev') { const r = runAction(s => settleReminder(s, el.dataset.id, el.dataset.how, Date.now())); haptic(el.dataset.how === 'done' ? 'done' : 'tap'); paint(); if (r && el.dataset.how !== 'keep') showToast(t(el.dataset.how === 'done' ? 'rm.closed' : 'ask.dropped'), r.undo); }
  else if (act === 'askSkip') { askQueue.shift(); paintAsk(); }
  else if (act === 'start') { if (idk.sheet) closeIdk(); doStart(el.dataset.id); }
  else if (act === 'startSince') { if (idk.sheet) closeIdk(); doStart(el.dataset.id, true); }
  else if (act === 'resume') { const r = runAction(s => resumeWait(s, el.dataset.id, Date.now())); if (r) { setPin(el.dataset.id); showToast(t('o.resumed', { v: r.summary.title }), r.undo); window.scrollTo({ top: 0, behavior: 'smooth' }); } }
  else if (act === 'discard') { const r = runAction(s => discardTimer(s)); if (r) showToast(t('o.dropped'), r.undo); }
  else if (act === 'habit') doHabit(el.dataset.h);
  else if (act === 'habAll') { habAll = !habAll; paint(); }
  else if (act === 'idkOpen') openIdk();
  else if (act === 'openMe') jumpMe(el);
  else if (act === 'evDone') { const id = el.dataset.id; lineSel = null; lineSkip.add(id); doClose(id); }
  else if (act === 'evNot') { const id = el.dataset.id; askedAdd(current?.day || todayIso(), id); lineSel = null; lineSkip.add(id); paint(); }
  else if (act === 'lineSel') tapLine(el.dataset.k, el.dataset.id);
  else if (act === 'dayNow') showDay(null);
  else if (act === 'briefSeen') { haptic('done'); closeOff(); runAction(s => seeBrief(s, Date.now())); paint(); }
  else if (act === 'dayAgenda' && tab === 'agenda') { if (agMode === 'pile') agGo('week'); else { agMonthOpen = agMonthOpen ? null : agSel.slice(0, 7); haptic('soft'); paintAgenda(); } }
  else if (act === 'dayAgenda') { agJumpTo = viewDay || current?.day || null; trails.agenda = []; goTab('agenda'); }
  else if (act === 'tile') { if (!tileEdit) tapTile(frontOf(el.dataset.k)); else if (trayArm && STACKABLE.includes(el.dataset.k)) { const k = trayArm; trayArm = null; haptic('done'); tileFront[el.dataset.k] = k; localStorage.setItem(FRONT_KEY, JSON.stringify(tileFront)); saveStacks(stackAdd(tileData.stacks, el.dataset.k, k)); } }
  else if (act === 'tileOff') { haptic('soft'); delete tileFront[el.dataset.k]; saveStacks(stackOff(tileData.stacks, el.dataset.k)); }
  else if (act === 'tileDone') { haptic('tap'); editOff(); }
  else if (act === 'trayArm') { trayArm = trayArm === el.dataset.tray ? null : el.dataset.tray; document.querySelectorAll('.ttray [data-tray]').forEach(x => x.classList.toggle('tarm', x.dataset.tray === trayArm)); }
  else if (act === 'follow') doFollow(el.dataset.name);
  else if (act === 'lineToggle') { dayOpen = !dayOpen; const el2 = document.querySelector('.dline'); if (el2) { el2.classList.toggle('open', dayOpen); el2.querySelector('.dlh').setAttribute('aria-expanded', String(dayOpen)); } }
  else if (act === 'meShut') closeMe();
  else if (act === 'diaryDay') { agOpenOn = el.dataset.day; trails.agenda = []; goTab('agenda'); }
  else if (act === 'ckSkip') doSkipNight();
  else if (act === 'eveSeen') { haptic('done'); closeOff(); runAction(s => seeEvening(s, Date.now())); paint(); }
  else if (act === 'sunSeen') { haptic('done'); closeOff(); runAction(s => seeSunday(s, Date.now())); paint(); }
  else if (act === 'eveAll') { eveAll = true; paint(); }
  else if (act === 'eveAdd') { agAdd = { day: el.dataset.day, q: '', mode: 'menu', eve: true }; paintAgAdd(); }
  // Niente avviso: coprirebbe il +, e la X è già l'annulla.
  else if (act === 'eveOff') { haptic('soft'); runAction(s => unplanMission(s, el.dataset.id)); paint(); }
  else if (act === 'cookPick') doCook(el.dataset.id);
  else if (act === 'cookSkip') { const day = todayIso(); localStorage.setItem(COOK_KEY, JSON.stringify({ day, no: [...cookNo(day), el.dataset.m] })); haptic('soft'); paint(); }
  else if (act === 'trOpen') openMeCard(el.dataset.k);
  else if (act === 'trShut') { if (tileCard) shutTile(); else closeMeCard(); }
  else if (act === 'tcDone') { tcDone = !tcDone; paint(); }
  else if (act === 'trDay') { trSel = trSel === el.dataset.day ? null : el.dataset.day; paint(); }
  else if (act === 'trSpan') { if (trMode === 'y' || el.dataset.v === 'y') trSel = null; trMode = el.dataset.v; paint(); }
  else if (act === 'trDayGo') { trSel = el.dataset.day || trSel; paint(); }
  else if (act === 'trSwap') { meCard = el.dataset.k; if (tileCard) tileCard = TILE_OF[meCard]; trSel = el.dataset.day; paint(); }
  else if (act === 'wipOpen') { wipOpen = true; history.pushState({ wip: 1 }, ''); paint(); }
  else if (act === 'ladOpen') { haptic('tap'); if (el.dataset.lad === 'cook') { ladPage = 'cook'; history.pushState({ mc: 1 }, ''); } else { wipOpen = true; history.pushState({ wip: 1 }, ''); } paint(); }
  else if (act === 'ladShut') shutLad();
  else if (act === 'wipShut') { wipOpen = false; paint(); if (history.state?.wip) { skipPop = true; history.back(); } }
  else if (act === 'trophies') { trophyOpen = !trophyOpen; paint(); }
  else if (act === 'moodSet') runDay(s => saveMood(s, el.dataset.day, Number(el.dataset.m)));
  else if (act === 'entryEdit') { entryOpen = { day: el.dataset.day, id: el.dataset.e }; history.pushState({ entry: 1 }, ''); paintEntry(); }
  else if (act === 'entryShut') { entryOpen = null; document.getElementById('daySlot').innerHTML = ''; if (history.state?.entry) { skipPop = true; history.back(); } }
  else if (act === 'entryDel') {
    if (history.state?.entry) { skipPop = true; history.back(); }
    entryOpen = null;
    document.getElementById('daySlot').innerHTML = '';
    const r = runAction(s => removeEntry(s, el.dataset.day, el.dataset.e));
    paint();
    if (r) { haptic('soft'); showToast(t('removed', { xp: r.summary.xp }), r.undo); }
  }
  else if (act === 'entrySave') { if (history.state?.entry) { skipPop = true; history.back(); } saveEntry(el.dataset.day, el.dataset.e); }
  else if (act === 'offOpen') { offOpen = true; history.pushState({ off: 1 }, ''); paint(); }
  else if (act === 'offShut') closeOff();
  else if (act === 'det') openDetail(el.dataset.k, el.dataset.id || null);
  else if (act === 'detShut') closeDetail();
  else if (detail && act === 'detDay') { const d = el.dataset.day; if (detail.k !== 'streak') detail = { k: 'streak', day: d, ym: d.slice(0, 7) }; else detail.day = detail.day === d ? null : d; paintDetail(); }
  else if (detail && act === 'detMonth') moveMonth(Number(el.dataset.d));
  else if (detail && act === 'detNight') { detail.day = el.dataset.day; paintDetail(); }
  else if (detail && act === 'detQ') { detail.q = el.dataset.q; paintDetail(); }
  else if (act === 'quarterGo') doQuarter(el.dataset.q);
  else if (act === 'nightWho') runDay(s => chooseNight(s, el.dataset.day, el.dataset.who));
  else if (act === 'nightE') { if (el.closest('.feel')) feelOpen = el.dataset.day; runDay(s => saveEnergy(s, el.dataset.day, Number(el.dataset.e))); }
  else if (act === 'healthAsk') askHealth();
  else if (act === 'idkShut') closeIdk();
  else if (act === 'idkE') { idkPick(Number(el.dataset.e)); if (idk.sheet) paintIdk(); else paint(); }
  else if (act === 'idkMore') { idkPick(idk.energy, true); if (idk.sheet) paintIdk(); else paint(); }
  else if (act === 'stop') doStop();
  else if (act === 'step') doStep(el.dataset.id, Number(el.dataset.i));
  else if (act === 'undo') doUndo();
  else if (act === 'durLess') durStep(el, -1);
  else if (act === 'durMore') durStep(el, 1);
  else if (act === 'durOk') durOk(el);
  else if (act === 'moreDay') { dayOpen = true; paint(); }
  else if (act === 'open') { if (!openId) sheetFrom = srcOf(el); openSheet(el.dataset.id); }
  else if (act === 'openStory') { const m = store.all('missions')[el.dataset.id]; if (m?.story) { if (!trails[tab].length) sheetFrom = srcOf(el); openStoryPage(m.story, m.id); } }
  else if (act === 'storyName') { if (!trails[tab].length) sheetFrom = srcOf(el); openStoryPage(el.dataset.s, storyMission(el.dataset.s)); }
  else if (act === 'storyFold') { const c = topCard(); if (c) { c.all = !c.all; paintSheet(); } }
  else if (act === 'ctxList') openCtx(el.dataset.k);
  else if (act === 'placeMap') showOnMap(el.dataset.id);
  else if (act === 'storyToggle') { const m = store.all('missions')[openId]; if (m?.story) openStoryPage(m.story, m.id); }
  else if (act === 'nav') goTab(el.dataset.tab);
  else if (act === 'day') pickDay(el.dataset.day);
  else if (act === 'showLog') { showLog = !showLog; paint(); }
  else if (act === 'mo') { monthOff += Number(el.dataset.d); paint(); }
  else if (act === 'agView') { agView = el.dataset.v; lateOpen = null; if (agView === 'cal' && !calDay) monthOff = 0; paint(); }
  else if (act === 'nextToggle') { nextOpen = !nextOpen; paint(); }
  else if (act === 'lateRow') { lateOpen = lateOpen === el.dataset.id ? null : el.dataset.id; paint(); }
  else if (act === 'move') { moveId = el.dataset.id; paintMove(); }
  else if (act === 'toastAct') { const fn = toastFn; toastFn = null; document.getElementById('toast')?.classList.remove('on'); fn?.(); }
  else if (act === 'mvDay') setMove({ day: move?.day === el.dataset.day && move.had ? '' : el.dataset.day, ...(move?.day === el.dataset.day && move.had ? { at: '' } : {}) });
  else if (act === 'mvPhase') { if (!e.detail) setMove({ at: el.dataset.ph }); }
  else if (act === 'mvPick') { if (matchMedia('(pointer: fine)').matches) try { el.querySelector('input').showPicker(); } catch {} }
  else if (act === 'moveGo') doMove();
  else if (act === 'agOpen') agGo('pile', el.dataset.day);
  else if (act === 'agClose') agGo('week', el.dataset.day);
  else if (act === 'agAddMode' && agAdd) { agAdd.mode = 'pick'; paintAgAdd(); setTimeout(() => document.getElementById('agQ')?.focus(), 50); }
  else if (act === 'agAddNew') { const day = el.dataset.day; agAdd = null; paintAgAdd(); openPlus({ day }); }
  else if (act === 'agMonthGo') { agMonthOpen = el.dataset.m; paintAgenda(); }
  else if (act === 'agJump') { agMonthOpen = null; agMode = 'week'; agJumpTo = el.dataset.day; paintAgenda(); }
  else if (act === 'agAddShut') { agAdd = null; paintAgAdd(); }
  // Dal foglio della sera basta un tocco: domani, senza un momento.
  else if (act === 'agAddPick' && agAdd?.eve) { const { day } = agAdd; agAdd = null; paintAgAdd(); haptic('done'); runAction(s => moveMission(s, el.dataset.id, { day, at: '' })); paint(); }
  else if (act === 'agAddPick') { const pre = agAdd ? { day: agAdd.day, at: agAdd.at || '' } : null; agAdd = null; paintAgAdd(); moveId = el.dataset.id; movePreset = pre; paintMove(); }
  else if (act === 'moveShut') { moveId = null; paintMove(); }
  else if (act === 'fitShut') { const f = fit; askFit(null); if (f?.saved) endMove(f, null); }
  else if (act === 'fitPick') { haptic('soft'); pickFit(Number(el.dataset.i)); }
  else if (act === 'fitTime') { const mins = Number(el.dataset.mins); if (mins) { haptic('soft'); leaveFit(f => moveTo(f.id, { day: f.day, at: f.at, mins })); } }
  else if (act === 'contact') openContact(el.dataset.c, srcOf(el));
  else if (act === 'plusOpen' && !el.dataset.day && !el.dataset.c && !el.dataset.story) { plusPick = true; paintPick(); }
  else if (act === 'pickShut') { plusPick = false; setTimeout(paintPick); }
  else if (act === 'plusQuick') { plusPick = false; paintPick(); openPlus({}); }
  else if (act === 'plusOpen') openPlus({ contact: el.dataset.c || null, day: el.dataset.day || null, story: el.dataset.story || '', to: el.dataset.to || '' }, el.dataset.label || '');
  else if (act === 'plusShut') closePlus();
  else if (act === 'edit') openEdit(el.dataset.id || openId, el.dataset.row);
  else if (plus && act === 'plusEdit') { plus.view = 'edit'; plus.which = false; plus.swap = true; const row = el.dataset.row || null; plus.open = null; paintPlus(); if (row) requestAnimationFrame(() => toggleRow('.prow', row, 'open')); }
  else if (plus && act === 'plusBack') { plus.view = 'preview'; plus.open = null; plus.swap = true; paintPlus(); }
  else if (plus && act === 'plusRow') toggleRow('.prow', el.dataset.row, 'open');
  else if (plus && act === 'plusSet') { setField(el.dataset.f, el.dataset.v); paintPlus(); }
  else if (plus && act === 'plusAt') { const now = Date.now(), today = calendarDay(now); const v = el.dataset.v; plus.draft.at = v === 'now' ? now : v === 'hour' ? now - 3600000 : v === 'morning' ? romeMs(today, 600) : romeMs(calendarDay(now - 86400000), 1260); paintPlus(); }
  else if (plus && act === 'plusWhich') { plus.which = !plus.which; paintPlus(); }
  else if (plus && act === 'plusMission') { const d = plus.draft; const id = el.dataset.id; plus.swap = true; if (!id) { d.missionId = null; d.step = -1; d.title ||= cleanTitle(plus.text, { infinitive: true }); if (d.kind === 'timer' || d.kind === 'done') d.mins ??= 15; } else { d.missionId = id; d.step = el.dataset.step !== undefined ? Number(el.dataset.step) : -1; } plus.which = false; paintPlus(); }
  else if (plus && act === 'plusToggle') { plus.draft.closeToo = !plus.draft.closeToo; paintPlus(); }
  else if (plus && act === 'plusEx') { const ta = document.getElementById('plusText'); const add = el.dataset.text; plus.text = add.startsWith(' ') ? `${plus.text.trim()}${add}` : `${add}${plus.text}`; ta.value = plus.text; reparse(); paintPlus(); ta.focus(); const at = add.startsWith(' ') ? 0 : add.length; ta.setSelectionRange(add.startsWith(' ') ? 0 : at, add.startsWith(' ') ? 0 : at); }
  else if (plus && act === 'plusLinkDel') { plus.draft.links = plus.draft.links.filter((_, i) => i !== Number(el.dataset.i)); paintPlus(); }
  else if (plus && act === 'stepOpen') toggleRow('.psteps li[data-i]', el.dataset.i, 'stepOpen');
  else if (plus && act === 'stepWait') { const st = plus.draft.steps[Number(el.dataset.i)]; st.wait = !isWaitStep(st); paintPlus(); }
  else if (plus && act === 'stepMove') { const i = Number(el.dataset.i), j = i + Number(el.dataset.d), a = plus.draft.steps; if (a[j]) { [a[i], a[j]] = [a[j], a[i]]; plus.stepOpen = String(j); paintPlus(); } }
  else if (plus && act === 'stepDel') { plus.draft.steps.splice(Number(el.dataset.i), 1); plus.stepOpen = null; paintPlus(); }
  else if (plus && act === 'plusGo') doPlusGo();
  else if (plus && act === 'missionDel') doDelete(plus.draft.missionId);
  else if (act === 'mhome') { const xy = homePt(); mapView?.view && mapView.center(xy, HOME_W); }
  else if (act === 'mhere') goHere();
  else if (act === 'mapSheet') mapSheet?.toggle();
  else if (act === 'mapMode') { mapStop = mapLine = mapSel = null; setShow({ mode: el.dataset.k }); }
  else if (act === 'mtk') { mapStop = mapLine = null; setShow({ tk: el.dataset.k === mapShow.tk ? 'all' : el.dataset.k }); }
  else if (act === 'mk') setShow({ kinds: pickKind(mapShow.kinds, el.dataset.k) });
  else if (act === 'mshoe') setShow({ trk: { all: 'w', w: 'b', b: 'off', off: 'all' }[mapShow.trk] || 'all' });
  else if (act === 'mline') pickTransit({ line: Number(el.dataset.i) }, true);
  else if (act === 'mstop') pickTransit({ stop: mapBase.transit.stops[Number(el.dataset.i)] }, true);
  else if (act === 'mnone') pickTransit(null);
  else if (act === 'pin') { mapSheet?.set(false); pinFromList(el.dataset.k, el.dataset.id); }
  else if (act === 'mapQ') focusQuarter(el.dataset.q);
  else if (act === 'mapQnext') { mapQi += 1; const ex = explored(); if (ex?.unexplored.length) focusQuarter(ex.unexplored[mapQi % ex.unexplored.length].n); }
  else if (act === 'moreOut') { outAll = true; paint(); }
  else if (act === 'morePlace') { topCard().all = true; paintSheet(); }
  else if (act === 'person') openPerson(el.dataset.p, el.dataset.k);
  else if (act === 'road') {
    roadOpen = roadOpen === el.dataset.s ? null : el.dataset.s; ngDone = false; paint();
    // Il gruppo aperto resta in vista: la sua testata sale sotto la barra se era più in basso.
    const g = roadOpen && [...document.querySelectorAll('[data-act="road"]')].find(x => x.dataset.s === roadOpen)?.closest('.ng, .ngi');
    if (g && g.getBoundingClientRect().top < 70) window.scrollTo({ top: g.getBoundingClientRect().top + scrollY - 84, behavior: motionOk() ? 'smooth' : 'auto' });
  }
  else if (act === 'ngDone') { ngDone = !ngDone; paint(); }
  else if (act === 'lens') setLens(!lensOpen);
  else if (act === 'pickGo') doPick(el.dataset.id);
  else if (act === 'placeCard') openPlace('p', el.dataset.id);
  else if (act === 'morePerson') { topCard().all = true; paintSheet(); }
  else if (act === 'pplGroup') { pplOpen = pplOpen === el.dataset.k ? null : el.dataset.k; paint(); }
  else if (act === 'morePeople') { peopleAll = true; paint(); }
  else if (act === 'filter') { filters[el.dataset.f] = !filters[el.dataset.f]; resLimit = 30; paintSearch(); paintResults(); }
  else if (act === 'moreRes') { resLimit += 50; paintResults(); }
  else if (act === 'moreStory') { openStories.add(el.dataset.s); paint(); }
  else if (act === 'showClosed') { showClosed = !showClosed; paint(); }
  else if (act === 'cardBack') backCard();
  else if (act === 'shut') shutSheet();
  else if (act === 'tab') { topCard().view = el.dataset.tab; paintSheet(); }
  else if (act === 'reopen') doReopen();
  else if (act === 'queue') doPick(openId);
  else if (act === 'unlock') doUnlock();
  else if (act === 'appUpdate') location.reload();
  else if (act === 'warn') { const p = document.getElementById('warnPop'); p.innerHTML = p.innerHTML ? '' : `<p class="pop">${esc(document.getElementById('warnSlot').dataset.text)}</p>`; }
  else if (act === 'changeKey') { sheet = false; draft = { ...draft, repo: config.repo, token: '' }; view = 'step'; step = 1; render(); }
  else if (act === 'signOut') {
    // Prima si prova a salvare quello che è in coda; se non parte lo si dice, e serve un altro tocco per perderlo.
    if (!signOutArmed || (store?.status.pending && signOutArmed !== 'lose')) { armSignOut(); return; }
    store?.close();
    for (const k of Object.keys(localStorage)) if (k.startsWith('lifelad.') && k !== 'lifelad.lang') localStorage.removeItem(k);
    clearShell();
    draft = { repo: DRAFT_REPO, token: '', expires: addDays(todayIso(), 30) };
    freshNav();
    mapShow = { ...MAP0 };
    plus = null;
    files?.clear();
    files = null;
    tracks = { state: 'idle', walks: null };
    catalog = [];
    geoStop();
    exCache = null;
    config = null; store = null; sheet = false; signOutArmed = false; clearInterval(syncTimer);
    go('welcome');
  }
});

// Versione nuova: il service worker nuovo si installa da solo, ma la pagina aperta resta quella vecchia
// finché non si ricarica (sull'iPhone l'app dalla Home può restare aperta per giorni). Si controlla
// tornando nell'app e ogni 5 minuti; quando c'è una versione nuova compare "Nuova versione", e tornando
// nell'app senza niente di aperto si ricarica da sola. Le modifiche in coda restano salvate sul dispositivo.
let updateReady = false;
let swReg = null;
const UPDATE_MS = 5 * 60 * 1000;
const appBusy = () => Boolean(openPicker() || plusPick || plus || openId || moveId || entryOpen || placeOpen || offOpen || detail || nightDrag || idk.sheet || sheet || tileCard || ladTrip || meShown() || ladFlying());
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  const hadController = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' }).then(reg => {
    if (!reg) return;
    swReg = reg;
    const check = () => reg.update().catch(() => {});
    setInterval(() => { if (document.visibilityState === 'visible') check(); }, UPDATE_MS);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState !== 'visible') return;
      if (updateReady && !appBusy()) location.reload();
      else check();
    });
  }).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadController) return; // prima installazione, la pagina è già quella giusta
    updateReady = true;
    paint();
  });
}

// Aggiorna tutto: dati da GitHub e, se c'è, la versione nuova dell'app (allora ricarica la pagina).
// Ritorna false se i dati non sono arrivati (senza rete, chiave scaduta).
const refreshAll = async () => {
  const update = swReg ? swReg.update().catch(() => {}) : Promise.resolve();
  await Promise.all([store?.sync(), update]);
  if (swReg?.installing || swReg?.waiting) await new Promise(r => {
    const stop = setTimeout(r, 2500);
    navigator.serviceWorker.addEventListener('controllerchange', () => { clearTimeout(stop); r(); }, { once: true });
  });
  if (updateReady) { location.reload(); return new Promise(() => {}); }
  return store?.status.state === 'ready';
};

// Trascina giù per aggiornare: solo nella home, in cima alla pagina, con niente di aperto e fuori dalla mappa.
// Righe trascinabili (grill-me del 24/12): caselle a sinistra, a destra in oggi.
const SWHINT_KEY = 'lifelad.swHint';
const rowActions = row => swipeActions(store.all('missions')[row.dataset.id], { missions: store.all('missions'), day: gameDay(Date.now()), nowMs: Date.now(), past: row.matches('.arow.done'), picks: picksOf(store.all('game'), gameDay(Date.now())) });
swipe = createSwipe({
  root,
  canSwipe: row => view === 'home' && (!row.closest('.veil, .msheet') || !!row.closest('.csheet, .tcard')) && !openId && !plus && !askQueue.length,
  // Le sciolte stanno in colonne strette: solo a destra, in oggi.
  actionsFor: row => (a => row.matches('.lcard') ? { ...a, left: [], full: null } : a)(rowActions(row)),
  optionsFor: moveOptions,
  label: n => t(n === 'close' ? 'done' : n === 'move' ? 'ag.move' : n === 'reopen' ? 'sheet.reopen' : n === 'pickin' ? 'queued' : n === 'unpick' ? 'unqueued' : 'more'),
  onIdle: () => { if (paintLater) { paintLater = false; setTimeout(paint, 260); } },
  act: (name, id, row) => {
    localStorage.setItem(SWHINT_KEY, '1');
    if (name === 'close') doClose(id);
    else if (name === 'pickin' || name === 'unpick') doPick(id);
    else if (name === 'reopen') doReopen(id);
    else if (name === 'pick') { moveId = id; paintMove(); }
    else if (name === 'later' || name === 'tomorrow') { const q = quickMoves(store.all('missions')[id], Date.now())[name]; if (q) moveTo(id, q); }
    else { sheetFrom = srcOf(row); openSheet(id); }
  }
});
// Alla prima apertura la prima riga di Poi si muove da sola, una volta (solo col dito).
const swipeHint = () => {
  if (localStorage.getItem(SWHINT_KEY) || tab !== 'today' || !matchMedia('(pointer: coarse)').matches || !motionOk() || document.visibilityState !== 'visible') return;
  const row = document.querySelector('.trow[data-id]');
  const r = row?.getBoundingClientRect();
  if (!r || r.top < 0 || r.bottom > innerHeight - 90) return;
  if (swipe.hint(row)) localStorage.setItem(SWHINT_KEY, '1');
};
let hintTimer = null;
addEventListener('scroll', () => { clearTimeout(hintTimer); if (!localStorage.getItem(SWHINT_KEY)) hintTimer = setTimeout(swipeHint, 700); }, { passive: true });
setTimeout(swipeHint, 2500);

// Scorrere tra i giorni dalla barra di Oggi (Pol, 25/12): dal primo giorno del registro a due mesi avanti.
const showDay = (d, dir = 0) => {
  const from = viewDay || current?.day;
  viewDay = d && d !== current?.day ? d : null;
  lineSel = null; lineSkip.clear();
  paint();
  const body = document.getElementById('body');
  const way = dir || Math.sign(Date.parse(viewDay || current.day) - Date.parse(from));
  if (body && way && motionOk()) body.animate([{ opacity: 0, transform: `translateX(${way * 28}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
};
const dayAt = n => {
  const st = snapshot(), d = addDays(viewDay || current.day, n), b = dayBounds(st, Date.now());
  return d < b.from || d > b.to ? null : d;
};
daySwipe = createDaySwipe({
  root,
  slot: () => document.getElementById('lineSlot'),
  canStart: () => view === 'home' && tab === 'today' && current && !appBusy(),
  near: n => { const d = dayAt(n), st = { ...snapshot(), days: store.all('days') }; return d ? dayLine(d === current.day ? current.line : dayLineOf(st, d, Date.now()), st.missions, d) : null; },
  peek: n => { document.getElementById('day').textContent = dayTitle(addDays(viewDay || current.day, n)); },
  settle: n => showDay(dayAt(n), n),
  done: () => paint()
});
addEventListener('keydown', e => {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key) || e.metaKey || e.altKey || e.ctrlKey || e.target.closest?.('input, textarea, select') || view !== 'home' || tab !== 'today' || !current || appBusy()) return;
  const n = e.key === 'ArrowLeft' ? -1 : 1, d = dayAt(n);
  if (d) showDay(d, n);
});
// Il punto in cui si era resta sul telefono: iOS può chiudere l'app mentre si è in Mappe, e tornando si ritrova tutto.
// Dopo 30 minuti fuori si riparte da Oggi, pulita, a meno che non si stia scrivendo qualcosa.
const freshNav = () => {
  tileCard = meCard = trSel = null; wipOpen = false;
  trails = emptyTrails(); pageY = {}; under = {}; meOf = null; mapAt = null; mapSel = null; viewDay = null; sheetScrollY = null;
  detail = null; offOpen = false; idk.sheet = false; query = ''; filters = {}; agSel = null; pplOpen = null; stillOpen = false; roadOpen = null; lensOpen = false; tab = 'today';
  syncTop();
};
const saveNav = () => {
  if (view !== 'home' || !store) return;
  const c = topCard();
  if (c) c.y = document.querySelector('#sheetSlot .msheet')?.scrollTop || 0;
  localStorage.setItem(NAV_KEY, packNav({ tab, meOf, viewDay, trails, open: { pplOpen, stillOpen, roadOpen }, y: { ...pageY, [tab]: sheetScrollY ?? window.scrollY } }, Date.now()));
};
const bootNav = () => {
  const n = readNav(localStorage.getItem(NAV_KEY), Date.now());
  if (!n || !config) return;
  ({ trails, meOf, viewDay } = n);
  pageY = n.y;
  pplOpen = n.open.pplOpen || null; stillOpen = !!n.open.stillOpen; roadOpen = n.open.roadOpen || null;
  tab = n.tab;
  if (meShown() && !history.state) history.pushState({ me: 1 }, '');
  syncTop();
  if (trails[tab].length) sheetScrollY = pageY[tab] || 0;
  guard();
  let n2 = 0;
  // I dati arrivano un attimo dopo: si torna al punto quando la pagina è abbastanza alta.
  const go = () => { window.scrollTo(0, pageY[tab] || 0); if (Math.abs(window.scrollY - (pageY[tab] || 0)) > 2 && n2++ < 20) setTimeout(go, 100); };
  if (pageY[tab]) setTimeout(go);
};
addEventListener('pagehide', saveNav);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') { saveNav(); return; }
  if (!hiddenAt || Date.now() - hiddenAt <= TRAIL_MS || view !== 'home' || plus || moveId || entryOpen || openPicker() || askQueue.length) return;
  freshNav();
  if (history.state) history.replaceState(null, '');
  render();
  window.scrollTo(0, 0);
});
// Tornando nell'app dopo un po' si riparte da oggi.
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') hiddenAt = Date.now();
  else if (viewDay && hiddenAt && Date.now() - hiddenAt > 5 * 60000) showDay(null);
});

createPull({
  held: () => !!agDrag || !!tileDrag || agHeld,
  canStart: target => view === 'home' && tab !== 'map' && !appBusy() && !(target.closest('.gvpile')?.scrollTop > 0) && !target.closest('.mapw, .pillnav, .toast, input, textarea, select'),
  refresh: () => { refreshMeteo(true); return refreshAll(); }, // il meteo per conto suo: se non arriva non blocca i dati
  content: () => document.querySelector('#app .main')
});

bootNav();
render();
if (config) { startStore().then(() => paint()); scheduleSync(); }
