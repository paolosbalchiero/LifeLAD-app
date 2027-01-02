const VERSION = 'lifelad-v136';
const SHELL = [
  './', './index.html', './manifest.webmanifest',
  './ui/tokens.css', './ui/app.css', './ui/app.js', './ui/i18n.js', './ui/draw.js', './ui/art.js', './ui/today.js', './ui/sheet.js', './ui/missions.js', './ui/roads.js', './ui/agenda.js', './ui/agmorph.js', './ui/mappage.js', './ui/mapview.js', './ui/mapsheet.js', './ui/placeicons.js', './ui/plus.js', './ui/oggi.js', './ui/habicons.js', './ui/swipe.js', './ui/character.js', './ui/trend.js', './ui/version.js', './ui/keep.js', './ui/fling.js', './ui/sheets.js', './ui/ladjump.js', './ui/pull.js', './ui/dayswipe.js', './ui/people.js', './ui/tiles.js', './ui/tilecard.js', './ui/ladmotion.js', './ui/detail.js', './ui/native.js',
  './store/index.js', './store/store.js', './store/github.js', './store/jsonl.js', './store/merge.js', './store/private.js',
  './core/index.js', './core/contacts.js', './core/dates.js', './core/xp.js', './core/progress.js', './core/wanted.js', './core/mood.js',
  './core/missions.js', './core/planner.js', './core/rules.js', './core/today.js', './core/onward.js', './core/brief.js', './core/follow.js', './core/roads.js', './core/reminders.js', './core/tree.js', './core/now.js', './core/agcols.js', './core/tiles.js', './core/ladmood.js', './core/cook.js', './core/evening.js', './core/calsync.js', './core/sunday.js', './core/remind.js', './core/closeat.js', './core/live.js', './core/slots.js', './core/fit.js', './ui/fit.js', './ui/cooklad.js', './ui/ladlogos.js', './ui/cook.js', './core/done.js', './ui/storypage.js', './ui/branches.js', './core/widget.js', './core/trail.js', './core/workouts.js', './core/trend.js', './core/mission.js', './core/board.js', './core/agenda.js', './core/superseded.js', './core/text.js', './core/map.js', './core/heat.js', './core/transit.js', './core/phrase.js', './core/compose.js', './core/extras.js', './core/ontrack.js', './core/next.js', './core/people.js', './core/scoperte.js', './core/story.js', './core/phase.js', './core/sun.js', './core/swipe.js', './core/hive.js', './core/health.js', './core/details.js', './core/character.js',
  './fonts/DMSans-Variable.ttf', './fonts/DMMono-Medium.ttf',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'
];

// I file dell'app arrivano dalla rete scavalcando la cache HTTP (Pages li tiene 10 minuti): una versione
// nuova non deve mai contenere file vecchi.
self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== 'lifelad-private').map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

const SHELL_URLS = new Set(SHELL.map(u => new URL(u, self.location.href).href));

// I file dell'app si servono solo dalla cache della loro versione, senza aggiornarli uno per uno: così non si
// mescolano mai file di due versioni. Gli altri file (mappa e simili) si aggiornano in background.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(caches.open(VERSION).then(async cache => {
    const cached = await cache.match(e.request, { ignoreSearch: true });
    url.search = '';
    if (cached && (SHELL_URLS.has(url.href) || e.request.mode === 'navigate')) return cached;
    const fresh = fetch(e.request).then(res => {
      if (res.ok) cache.put(e.request, res.clone());
      return res;
    }).catch(() => cached);
    return cached || fresh;
  }));
});
