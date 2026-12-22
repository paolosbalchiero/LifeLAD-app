import { createHash } from 'node:crypto';
import { GitHubError } from '../store/github.js';

const sha1 = s => createHash('sha1').update(s).digest('hex');

export const fakeGitHub = (files = {}) => {
  const state = { files: { ...files }, commits: [], offline: false, authFail: false, calls: [] };
  const commit = (paths, message) => {
    const sha = sha1(JSON.stringify([state.commits.length, paths, message]));
    state.commits.push({ sha, paths, message });
    return sha;
  };
  commit(Object.keys(files), 'init');
  const guard = name => {
    state.calls.push(name);
    if (state.offline) throw new GitHubError(0, 'offline');
    if (state.authFail) throw new GitHubError(401, 'Bad credentials');
  };
  return {
    state,
    remoteWrite: (path, text, message = 'remote') => {
      state.files[path] = text;
      commit([path], message);
    },
    getFile: async path => {
      guard('getFile');
      const text = state.files[path];
      return text === undefined ? { text: '', sha: null } : { text, sha: sha1(text) };
    },
    putFile: async (path, text, sha, message) => {
      guard('putFile');
      const cur = state.files[path];
      if (cur !== undefined && sha !== sha1(cur)) throw new GitHubError(409, `${path} does not match ${sha}`);
      if (cur === undefined && sha) throw new GitHubError(422, 'sha wasn\'t supplied');
      state.files[path] = text;
      return { sha: sha1(text), commit: commit([path], message) };
    },
    head: async etag => {
      guard('head');
      const sha = state.commits.at(-1).sha;
      return etag === `"${sha}"` ? { changed: false, etag } : { changed: true, sha, etag: `"${sha}"` };
    },
    listDir: async path => {
      guard('listDir');
      return Object.fromEntries(Object.entries(state.files).filter(([k]) => k.startsWith(path + '/') && !k.slice(path.length + 1).includes('/')).map(([k, v]) => [k, sha1(v)]));
    },
    getRaw: async path => {
      guard('getRaw');
      if (state.files[path] === undefined) throw new GitHubError(404);
      return new Blob([state.files[path]]);
    },
    changedFiles: async (base, head) => {
      guard('changedFiles');
      const i = state.commits.findIndex(c => c.sha === base), j = state.commits.findIndex(c => c.sha === head);
      return [...new Set(state.commits.slice(i + 1, j + 1).flatMap(c => c.paths))];
    }
  };
};

export const memoryStorage = () => {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), map: m };
};
