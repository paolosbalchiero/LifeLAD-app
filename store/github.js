const decode = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64.replace(/\n/g, '')), c => c.charCodeAt(0)));

const encode = text => {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};

export class GitHubError extends Error {
  constructor(status, message, limited = false) {
    super(message || `HTTP ${status}`);
    this.status = status;
    this.limited = limited; // troppe richieste: la chiave è buona, basta aspettare
  }
}

// GitHub risponde 403 sia a una chiave senza permessi sia a troppe richieste: il secondo si riconosce da qui.
const isLimited = (res, message) => res.status === 429 || (res.status === 403
  && (res.headers.get('x-ratelimit-remaining') === '0' || res.headers.has('retry-after') || /rate limit/i.test(message ?? '')));

export const createGitHub = ({ owner, repo, branch = 'main', token, fetch: f = globalThis.fetch }) => {
  const info = { rateRemaining: null, tokenExpires: null };

  const call = async (method, path, { body, headers } = {}) => {
    let res;
    try {
      res = await f(`https://api.github.com/repos/${owner}/${repo}${path}`, {
        method,
        cache: 'no-store',
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: 'application/vnd.github+json',
          'X-GitHub-Api-Version': '2022-11-28',
          ...(body ? { 'Content-Type': 'application/json' } : {}),
          ...headers
        },
        body: body ? JSON.stringify(body) : undefined
      });
    } catch (e) {
      throw new GitHubError(0, 'offline');
    }
    info.rateRemaining = res.headers.get('x-ratelimit-remaining') ?? info.rateRemaining;
    info.tokenExpires = res.headers.get('github-authentication-token-expiration') ?? info.tokenExpires;
    if (res.status === 304) return { status: 304, etag: res.headers.get('etag') };
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new GitHubError(res.status, json?.message, isLimited(res, json?.message));
    return { status: res.status, json, etag: res.headers.get('etag') };
  };

  const getFile = async path => {
    try {
      const { json } = await call('GET', `/contents/${path}?ref=${branch}`);
      if (json.content || json.size === 0) return { text: json.content ? decode(json.content) : '', sha: json.sha };
      const blob = await call('GET', `/git/blobs/${json.sha}`);
      return { text: decode(blob.json.content), sha: json.sha };
    } catch (e) {
      if (e.status === 404) return { text: '', sha: null };
      throw e;
    }
  };

  const putFile = async (path, text, sha, message) => {
    const { json } = await call('PUT', `/contents/${path}`, {
      body: { message, content: encode(text), branch, ...(sha ? { sha } : {}) }
    });
    return { sha: json.content.sha, commit: json.commit.sha };
  };

  const head = async etag => {
    const r = await call('GET', `/commits/${branch}`, { headers: etag ? { 'If-None-Match': etag } : {} });
    return r.status === 304 ? { changed: false, etag } : { changed: true, sha: r.json.sha, etag: r.etag };
  };

  const changedFiles = async (base, headSha) => {
    const { json } = await call('GET', `/compare/${base}...${headSha}`);
    return (json.files ?? []).map(x => x.filename);
  };

  // File personali che non sono collezioni (percorsi, foto delle Scoperte): elenco con gli sha e contenuto grezzo.
  const listDir = async path => {
    const { json } = await call('GET', `/contents/${path}?ref=${branch}`);
    return Object.fromEntries((Array.isArray(json) ? json : []).map(x => [x.path, x.sha]));
  };

  const getRaw = async path => {
    let res;
    try {
      res = await f(`https://api.github.com/repos/${owner}/${repo}/contents/${path}?ref=${branch}`, {
        cache: 'no-store',
        headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github.raw', 'X-GitHub-Api-Version': '2022-11-28' }
      });
    } catch (e) {
      throw new GitHubError(0, 'offline');
    }
    if (!res.ok) throw new GitHubError(res.status);
    return res.blob();
  };

  // Un file nuovo già in base64 (le foto delle Scoperte): senza sha, il nome è sempre nuovo.
  const putBase64 = async (path, base64, message) => {
    const { json } = await call('PUT', `/contents/${path}`, { body: { message, content: base64, branch } });
    return { sha: json.content.sha, commit: json.commit.sha };
  };

  return { getFile, putFile, putBase64, head, changedFiles, listDir, getRaw, info };
};
