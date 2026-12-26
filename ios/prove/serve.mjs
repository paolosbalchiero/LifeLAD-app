// Server di prova per il guscio sul simulatore: l'app web di questa cartella più un GitHub finto dentro la pagina,
// con una vita inventata costruita al momento dell'apertura (gli impegni sono relativi all'ora vera).
//   node ios/prove/serve.mjs            (da app/), poi i test con TEST_RUNNER_LIFELAD_URL=http://127.0.0.1:8971/
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const PORT = Number(process.env.PORT || 8971);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };

// Gira nella pagina prima di tutto il resto: chiave finta, dati inventati, fetch verso GitHub risposto qui.
const FAKE = `(() => {
  localStorage.setItem('lifelad.config', JSON.stringify({ repo: 'prova/prova', token: 'x', expires: '2099-12-31' }));
  localStorage.setItem('lifelad.swHint', '1');
  const MIN = 60000, now = Date.now();
  const rome = ms => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms).replace(' ', 'T');
  const doc = (id, data) => JSON.stringify({ id, data, version: 1, updatedAt: now });
  // Un impegno che comincia tra 17 minuti (il promemoria suona tra uno e due: l'ora è al minuto), uno finito un'ora fa e non segnato.
  const missions = [
    doc('prova1', { title: 'Prova con Mario', contact: 'live', type: 'evento', when: rome(now + 17 * MIN), mins: 15, status: 'open', createdAt: now }),
    doc('pranzo1', { title: 'Pranzo da Bowser', contact: 'persone', type: 'evento', when: rome(now - 120 * MIN), mins: 60, status: 'open', createdAt: now }),
    doc('piante1', { title: 'Annaffiare le piante', contact: 'casa', type: 'secondaria', mins: 15, status: 'open', createdAt: now, steps: [{ t: "Riempire l'annaffiatoio", min: 2 }, { t: 'Bagnare il basilico', min: 5 }] }),
    doc('allen1', { title: 'Allenamento', contact: 'salute', type: 'secondaria', repeat: 'weekly', times: 3, runs: [], mins: 45, status: 'open', createdAt: now }),
    doc('pane1', { title: 'Comprare il pane', contact: 'casa', type: 'free', mins: 15, status: 'open', createdAt: now }),
    doc('bici1', { title: 'Riparare la bici di Yoshi', contact: 'making', type: 'secondaria', mins: 45, status: 'open', createdAt: now }),
  ];
  const files = { 'dati/collezioni/missions.jsonl': missions.join('\\n') + '\\n', 'dati/collezioni/game.jsonl': '', 'dati/collezioni/log.jsonl': '' };
  let commits = 1;
  const sha = s => 's' + [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const b64 = s => btoa(unescape(encodeURIComponent(s)));
  const unb64 = s => decodeURIComponent(escape(atob(s)));
  const reply = (body, status = 200, headers = {}) => new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
  const real = window.fetch.bind(window);
  window.fetch = async (input, init = {}) => {
    const url = new URL(typeof input === 'string' ? input : input.url, location.href);
    if (url.host === 'api.open-meteo.com') return reply({ current: { temperature_2m: 8, weather_code: 1 }, hourly: { precipitation_probability: Array(24).fill(5) }, daily: { temperature_2m_max: [10], temperature_2m_min: [2] } });
    if (url.host !== 'api.github.com') return real(input, init);
    const p = decodeURIComponent(url.pathname), method = (init.method || 'GET').toUpperCase();
    if (p.includes('/commits/')) return reply({ sha: 'c' + commits }, 200, { etag: '"c' + commits + '"' });
    if (p.includes('/compare/')) return reply({ files: [] });
    const name = p.split('/contents/')[1];
    if (method === 'PUT') { const body = JSON.parse(init.body); files[name] = unb64(body.content); commits++; return reply({ content: { sha: sha(files[name]) }, commit: { sha: 'c' + commits } }); }
    if (files[name] !== undefined) {
      const accept = new Headers(init.headers || {}).get('accept') || '';
      return accept.includes('raw') ? new Response(files[name], { status: 200 }) : reply({ content: b64(files[name]), size: files[name].length, sha: sha(files[name]) });
    }
    const dir = Object.keys(files).filter(k => k.startsWith(name + '/'));
    return dir.length ? reply(dir.map(k => ({ path: k, sha: sha(files[k]) }))) : reply({ message: 'Not Found' }, 404);
  };
})();`;

createServer(async (req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname);
  if (path === '/__fake.js') { res.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' }); return res.end(FAKE); }
  const file = normalize(join(ROOT, path.endsWith('/') ? path + 'index.html' : path));
  if (!file.startsWith(ROOT)) { res.writeHead(403); return res.end(); }
  try {
    let body = await readFile(file);
    // Il GitHub finto entra prima degli script dell'app.
    if (file.endsWith('index.html')) body = Buffer.from(String(body).replace('<head>', '<head><script src="/__fake.js"></script>'));
    // Niente service worker nelle prove: servirebbe la pagina vecchia dalla cache.
    if (file.endsWith('sw.js')) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[extname(file)] || 'application/octet-stream', 'cache-control': 'no-store' });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(PORT, '127.0.0.1', () => console.log(`prova su http://127.0.0.1:${PORT}/`));
