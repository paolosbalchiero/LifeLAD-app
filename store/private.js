// File personali del repository privato che non sono collezioni (percorsi di Salute, foto delle Scoperte).
// Restano solo sul dispositivo (Cache Storage) e si riscaricano quando lo sha su GitHub cambia.
export const PRIVATE_CACHE = 'lifelad-private';
const KEY = 'lifelad.private';

export const createPrivateFiles = ({ github, storage, caches = globalThis.caches }) => {
  const listings = new Map();
  const meta = () => JSON.parse(storage.getItem(KEY) || '{}');
  const keyOf = path => `./__private/${path}`;
  const open = () => caches ? caches.open(PRIVATE_CACHE) : Promise.resolve(null);

  const shaOf = async path => {
    const dir = path.split('/').slice(0, -1).join('/');
    if (!listings.has(dir)) listings.set(dir, github.listDir(dir).catch(e => { listings.delete(dir); throw e; }));
    return (await listings.get(dir))[path] ?? null;
  };

  // Restituisce un Blob, oppure null se il file non c'è. Senza rete usa la copia del dispositivo.
  const get = async path => {
    const cache = await open();
    const m = meta();
    let sha;
    try {
      sha = await shaOf(path);
    } catch {
      sha = undefined;
    }
    if (sha === null) return null;
    if (cache && m[path] && (sha === undefined || m[path] === sha)) {
      const hit = await cache.match(keyOf(path));
      if (hit) return hit.blob();
    }
    if (sha === undefined) return null;
    const blob = await github.getRaw(path);
    if (cache) {
      await cache.put(keyOf(path), new Response(blob));
      storage.setItem(KEY, JSON.stringify({ ...meta(), [path]: sha }));
    }
    return blob;
  };

  const clear = async () => {
    storage.removeItem?.(KEY);
    if (caches) await caches.delete(PRIVATE_CACHE);
  };

  // Salva un file nuovo (una foto) su GitHub e ne tiene la copia sul dispositivo.
  const put = async (path, blob, message) => {
    const buf = new Uint8Array(await blob.arrayBuffer());
    let bin = '';
    for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000));
    const { sha } = await github.putBase64(path, btoa(bin), message);
    const cache = await open();
    if (cache) {
      await cache.put(keyOf(path), new Response(blob));
      storage.setItem(KEY, JSON.stringify({ ...meta(), [path]: sha }));
    }
    listings.delete(path.split('/').slice(0, -1).join('/'));
    return sha;
  };

  return { get, put, clear, refresh: () => listings.clear() };
};
