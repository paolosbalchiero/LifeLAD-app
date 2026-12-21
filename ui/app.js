import { createGitHub, createStore, GitHubError } from '../store/index.js';
import { progress, flattenLog, wanted, gameDay, ladState, addDays } from '../core/index.js';
import { t, lang, setLang, LANGS } from './i18n.js';
import { lad, glyph, STATE_ANIM } from './draw.js';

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
let draft = { repo: 'paolosbalchiero/lifelad', token: localStorage.getItem('lifelad.spike.tok') || '', expires: addDays(todayIso(), 30) };
let error = '';
let busy = false;
let sheet = false;
let signOutArmed = false;
let shownState = null;
let syncTimer = null;

const fmtDate = (iso, opts = { day: 'numeric', month: 'long' }) => new Date(iso).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', opts);
const fmtTime = iso => new Date(iso).toLocaleTimeString(lang() === 'it' ? 'it-IT' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
const daysLeft = () => config?.expires ? Math.ceil((Date.parse(`${config.expires}T23:59:59`) - Date.now()) / 864e5) : null;

const startStore = () => {
  const [owner, repo] = config.repo.split('/');
  store = createStore({ github: createGitHub({ owner, repo, token: config.token }), storage: localStorage, collections: COLLECTIONS });
  store.subscribe(() => paint());
  return store.load();
};

const scheduleSync = () => {
  clearInterval(syncTimer);
  syncTimer = setInterval(() => { if (document.visibilityState === 'visible') store?.sync(); }, SYNC_MS);
};
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') store?.sync(); });

const progressRow = n => `<div class="progress" aria-hidden="true">${[1, 2, 3].map(i =>
  `<svg viewBox="0 0 24 24" class="${i < n ? 'done' : i === n ? 'now' : 'todo'}"><path d="M12 2 20.7 7v10L12 22 3.3 17V7Z"/></svg>`).join('')}</div>`;

const stepHeader = n => `<button class="backlink" data-act="back">${glyph.back}${t('back')}</button>
  <p class="mono muted">${t('stepOf', { n, total: 3 })}</p>${progressRow(n)}`;

const errorLine = () => error ? `<p class="error" role="alert">${glyph.warning}<span>${esc(error)}</span></p>` : '';

const screens = {
  welcome: () => `<section class="stack welcome grow">
    <div class="brand">${lad({ state: 'pronto', anim: 'hop', size: 88, label: 'Lad' })}<span class="mono">LifeLAD</span></div>
    <h1>${t('welcomeTitle')}</h1>
    <button class="bigcard" data-act="start"><b>${t('connectTitle')}</b><span class="muted">${t('connectText')}</span></button>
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

  home: () => `<section class="stack grow">
    <div class="top"><span class="mono small muted" id="dataAt"></span>
      <span><span id="warnSlot"></span><button class="iconbtn" data-act="settings" aria-label="${t('settings')}">${glyph.gear}</button></span></div>
    <div id="warnPop"></div>
    <div class="hero"><button id="ladSlot" data-act="replay" aria-label="Lad"></button><p class="day" id="day"></p>
      <p class="wantedline mono" id="wantedLine"></p></div>
    <div class="stats">
      <div class="stat"><span class="mono small muted">${t('xpToday')}</span><b id="xpToday">–</b></div>
      <div class="stat"><span class="mono small muted">${t('streak')}</span><b id="streak">–</b></div>
      <div class="stat"><span class="mono small muted">${t('wanted')}</span><b id="stars">–</b></div>
    </div>
    <p class="mono small muted status" id="status" style="margin-top:14px"></p>
  </section>${sheet ? settingsSheet() : ''}`
};

const settingsSheet = () => {
  const d = daysLeft();
  const st = store?.status ?? { state: 'idle', pending: 0 };
  return `<div class="veil" data-act="closeSheet"><div class="sheet" role="dialog" aria-label="${t('settings')}" data-stop>
    <div class="sheethead"><h2>${t('settings')}</h2><button class="iconbtn" data-act="closeSheet" aria-label="${t('close')}">${glyph.close}</button></div>
    <div class="row"><b>${t('key')}</b><span class="val"><span class="mono">${d !== null && d < 0 ? t('expired') : t('expiresOn', { date: fmtDate(config.expires) })}</span>${d !== null && d >= 0 ? `<span class="mono small muted">${t('inDays', { n: d })}</span>` : ''}</span></div>
    <div class="row"><b>${t('repo')}</b><span class="mono">${esc(config.repo)}</span></div>
    <div class="row"><span class="mono small muted">${t(`status.${st.state}`)}${st.pending ? ' · ' + t('pending', { n: st.pending }) : ''}</span></div>
    <div class="row"><button class="rowbtn" data-act="refresh">${t('refresh')}</button></div>
    <div class="row"><button class="rowbtn" data-act="changeKey">${t('changeKey')}</button></div>
    <div class="row"><b>${t('language')}</b><span class="langs">${LANGS.map(l => `<button class="pill${l === lang() ? ' on' : ''}" data-act="lang" data-lang="${l}">${l.toUpperCase()}</button>`).join('')}</span></div>
    <div class="row"><button class="rowbtn danger" data-act="signOut">${signOutArmed ? t('signOutConfirm') : t('signOut')}</button></div>
  </div></div>`;
};

const paint = () => {
  if (view !== 'home' || !store) return;
  const st = store.status;
  const $ = id => document.getElementById(id);
  if (!$('day')) return;
  const day = todayIso();
  const log = store.all('log');
  const missions = store.all('missions');
  const loaded = Object.keys(missions).length > 0;
  $('dataAt').textContent = st.lastSync ? t('dataAt', { date: fmtDate(st.lastSync), time: fmtTime(st.lastSync) }) : t('noData');
  $('day').textContent = new Date(`${day}T12:00:00`).toLocaleDateString(lang() === 'it' ? 'it-IT' : 'en-GB', { weekday: 'long', day: 'numeric' }).replace(/^\w/, c => c.toUpperCase());
  const d = daysLeft();
  const warn = st.state === 'auth' ? t('keyBroken') : d !== null && d <= WARN_DAYS ? t('keyExpiring', { n: Math.max(d, 0) }) : '';
  $('warnSlot').innerHTML = warn ? `<button class="iconbtn" data-act="warn" aria-label="${esc(warn)}">${glyph.warning}</button>` : '';
  $('warnSlot').dataset.text = warn;
  $('status').textContent = st.state === 'ready' && !st.pending ? '' : t(`status.${st.state}`) + (st.pending ? ' · ' + t('pending', { n: st.pending }) : '');
  if (!loaded) return;
  const p = progress(log, day);
  const w = wanted(missions, flattenLog(log), day);
  const state = ladState({ activeToday: p.activeDays.includes(day), stars: w.stars });
  $('xpToday').textContent = p.today;
  $('streak').textContent = p.streak;
  $('stars').innerHTML = w.stars ? `<span class="stars">${glyph.star.repeat(w.stars)}</span>` : '0';
  $('wantedLine').textContent = w.priority ? `${t('wanted')} · ${t('missionsN', { n: w.missions.length })} · ${t('firstThese')}` : '';
  if (state !== shownState) {
    $('ladSlot').innerHTML = lad({ state, anim: STATE_ANIM[state], size: 112, label: 'Lad' });
    shownState = state;
  }
};

const render = () => {
  root.innerHTML = view === 'step' ? screens[`step${step}`]() : screens[view]();
  shownState = null;
  paint();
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
    error = e.status === 401 || e.status === 403 ? t('errAuth') : e.status === 404 ? t('errNotFound') : e.status === 0 ? t('errOffline') : t('errOther');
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
  const svg = document.querySelector('#ladSlot svg.lad');
  if (!svg) return;
  const classes = [...svg.classList].filter(c => c !== 'lad');
  svg.classList.remove(...classes);
  void svg.getBoundingClientRect();
  svg.classList.add(...classes);
};

root.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  if (el.dataset.act === 'closeSheet' && e.target.closest('[data-stop]') && !e.target.closest('.iconbtn')) return;
  const act = el.dataset.act;
  if (act !== 'signOut') signOutArmed = false;
  if (act === 'lang') { setLang(el.dataset.lang); render(); }
  else if (act === 'start') { view = 'step'; step = 1; error = ''; render(); }
  else if (act === 'back') { error = ''; if (step === 1) go(config ? 'home' : 'welcome'); else { step -= 1; render(); } }
  else if (act === 'next') { step = 2; render(); }
  else if (act === 'check') checkKey();
  else if (act === 'finish') finish();
  else if (act === 'settings') { sheet = true; render(); }
  else if (act === 'closeSheet') { sheet = false; render(); }
  else if (act === 'refresh') store?.sync();
  else if (act === 'replay') replayLad();
  else if (act === 'warn') { const p = document.getElementById('warnPop'); p.innerHTML = p.innerHTML ? '' : `<p class="pop">${esc(document.getElementById('warnSlot').dataset.text)}</p>`; }
  else if (act === 'changeKey') { sheet = false; draft = { ...draft, repo: config.repo, token: '' }; view = 'step'; step = 1; render(); }
  else if (act === 'signOut') {
    if (!signOutArmed) { signOutArmed = true; render(); return; }
    localStorage.removeItem(CONFIG_KEY);
    localStorage.removeItem('lifelad.store');
    config = null; store = null; sheet = false; signOutArmed = false; clearInterval(syncTimer);
    go('welcome');
  }
});

if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

render();
if (config) { startStore().then(() => paint()); scheduleSync(); }
