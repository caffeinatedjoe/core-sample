import { redact } from './github-redact.js';
import { isIgnoredPath } from './vault-paths.js';

export function cleanClientId(value) {
  const id = String(value ?? '').trim();
  if (!id) return '';
  if (/\s/.test(id) || id.includes('://') || id.length > 100) {
    throw new Error('That client id does not look right.');
  }
  return id;
}

export function cleanRelayUrl(value) {
  const raw = String(value ?? '').trim();
  if (!raw) return '';
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('The relay URL needs to be an https address.');
  }
  if (url.protocol !== 'https:') throw new Error('The relay URL needs to start with https.');
  if (url.username || url.password) throw new Error('The relay URL cannot include a password.');
  if (url.search || url.hash) throw new Error('The relay URL should be the worker address only.');
  return url.origin;
}

export function cleanRepo(value) {
  const repo = String(value ?? '').trim();
  if (!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repo)) throw new Error('Use owner/repo.');
  return repo;
}

export function cleanBranch(value) {
  const branch = String(value ?? '').trim();
  if (!branch || branch.startsWith('-') || /[\s~^:?*[\\]/.test(branch)) {
    throw new Error('Use a branch name.');
  }
  return branch;
}

export function cleanRoot(value) {
  const root = String(value ?? '').trim().replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
  if (!root) return '';
  if (root.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error('Use a folder path without ..');
  }
  return root;
}

export function relayEndpoint(relayUrl, which) {
  const base = cleanRelayUrl(relayUrl);
  if (!base) throw new Error('Add the relay URL first.');
  if (which === 'code') return `${base}/device/code`;
  if (which === 'token') return `${base}/oauth/access_token`;
  throw new Error('Unknown relay request.');
}

export function encodeUtf8Base64(text) {
  const bytes = new TextEncoder().encode(String(text ?? ''));
  return encodeBytesBase64(bytes);
}

export function encodeBytesBase64(buffer) {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer || []);
  const chunk = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunk) {
    const slice = bytes.subarray(i, i + chunk);
    binary += String.fromCharCode.apply(null, slice);
  }
  return btoa(binary);
}

export function decodeUtf8Base64(value) {
  const clean = String(value ?? '').replace(/\s/g, '');
  const binary = atob(clean);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new TextDecoder().decode(bytes);
}

function encodePath(path) {
  return String(path).split('/').map((part) => encodeURIComponent(part)).join('/');
}

export function repoPath(root, localPath) {
  const folder = cleanRoot(root);
  const local = String(localPath || '').replace(/^\/+/, '');
  if (!local || local.split('/').some((part) => !part || part === '.' || part === '..')) {
    throw new Error('That note has no path.');
  }
  return folder ? `${folder}/${local}` : local;
}

export function contentsUrl(repo, path, branch) {
  const safeRepo = cleanRepo(repo);
  const ref = cleanBranch(branch);
  return `https://api.github.com/repos/${safeRepo}/contents/${encodePath(path)}?ref=${encodeURIComponent(ref)}`;
}

export function treeUrl(repo, branch) {
  return `https://api.github.com/repos/${cleanRepo(repo)}/git/trees/${encodeURIComponent(cleanBranch(branch))}?recursive=1`;
}

export function repoUrl(repo) {
  return `https://api.github.com/repos/${cleanRepo(repo)}`;
}

export function githubHeaders(token) {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'core-sample',
  };
}

export function listVaultEntries(treeResponse, root, { allowTruncated = false } = {}) {
  if (!treeResponse || !Array.isArray(treeResponse.tree)) {
    throw new Error('GitHub did not list that branch.');
  }
  if (treeResponse.truncated && !allowTruncated) {
    throw new Error('That repository listing was cut off.');
  }
  const folder = cleanRoot(root);
  const entries = [];
  for (const item of treeResponse.tree) {
    if (!item || item.type !== 'blob' || typeof item.path !== 'string') continue;
    let local = item.path;
    if (folder) {
      const prefix = `${folder}/`;
      if (!item.path.startsWith(prefix)) continue;
      local = item.path.slice(prefix.length);
    }
    if (!local || local.split('/').some((part) => !part || part === '.' || part === '..')) continue;
    if (isIgnoredPath(local)) continue;
    entries.push({
      path: local,
      sha: typeof item.sha === 'string' ? item.sha : '',
      size: Number(item.size) || 0,
    });
  }
  entries.sort((a, b) => a.path.localeCompare(b.path));
  return entries;
}

export function listVaultFiles(treeResponse, root, options) {
  return listVaultEntries(treeResponse, root, options).map((entry) => entry.path);
}

export async function fetchRawBytes(fetchImpl, { repo, path, branch, token }) {
  const url = contentsUrl(repo, path, branch);
  if (token && String(url).includes(token)) throw new Error('The request was refused.');
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'application/vnd.github.raw',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'User-Agent': 'core-sample',
      },
      cache: 'no-store',
    });
  } catch {
    const error = new Error(githubStatusReason(0));
    error.status = 0;
    throw error;
  }
  if (!response.ok) {
    const error = new Error(githubStatusReason(response.status || 0));
    error.status = response.status || 0;
    throw error;
  }
  const bytes = await response.arrayBuffer();
  return { bytes, url };
}

export function isMarkdownPath(path) {
  return String(path || '').toLowerCase().endsWith('.md');
}

export function selectAttachments(treeResponse, root) {
  return listVaultEntries(treeResponse, root)
    .filter((entry) => entry.sha && !isMarkdownPath(entry.path))
    .map((entry) => ({ localPath: entry.path, sha: entry.sha, size: entry.size || 0 }));
}

export function fileFromRemoteAttachment(entry, now = Date.now()) {
  return {
    path: entry.localPath,
    content: '',
    kind: 'binary',
    encoding: 'binary',
    bytes: Number(entry.size) || 0,
    createdAt: now,
    updatedAt: now,
    trashedAt: null,
    remoteSha: entry.sha,
    baseSha: entry.sha,
    dirty: false,
    conflict: false,
  };
}

export function selectMarkdown(treeResponse, root) {
  if (!treeResponse || !Array.isArray(treeResponse.tree)) {
    throw new Error('GitHub did not list that branch.');
  }
  if (treeResponse.truncated) {
    throw new Error('That repository listing was cut off, so nothing was downloaded.');
  }
  const folder = cleanRoot(root);
  const notes = [];
  for (const item of treeResponse.tree) {
    if (!item || item.type !== 'blob' || typeof item.path !== 'string' || typeof item.sha !== 'string') continue;
    if (!item.path.toLowerCase().endsWith('.md')) continue;
    let local = item.path;
    if (folder) {
      if (item.path === folder) continue;
      const prefix = `${folder}/`;
      if (!item.path.startsWith(prefix)) continue;
      local = item.path.slice(prefix.length);
    }
    if (!local || local.endsWith('/') || isIgnoredPath(local)) continue;
    notes.push({ localPath: local, repoPath: item.path, sha: item.sha });
  }
  notes.sort((a, b) => a.localPath.localeCompare(b.localPath));
  return notes;
}

export function planDownload(localFiles, remoteNotes, mode) {
  const locals = localFiles || [];
  if (mode === 'alongside') {
    const writes = [];
    const skipped = [];
    for (const note of remoteNotes) {
      const existing = locals.find((file) => file.path === note.localPath);
      if (existing) skipped.push(note.localPath);
      else writes.push(note);
    }
    return { writes, skipped, remove: [] };
  }
  if (mode === 'replace') {
    return {
      writes: [...remoteNotes],
      skipped: [],
      remove: locals.map((file) => file.path),
    };
  }
  throw new Error('Choose how to keep the notes already on this device.');
}

export function fileFromRemote(note, content, sha, now = Date.now()) {
  return {
    path: note.localPath,
    content,
    kind: 'markdown',
    encoding: 'utf-8',
    createdAt: now,
    updatedAt: now,
    trashedAt: null,
    remoteSha: sha,
    baseSha: sha,
    dirty: false,
    conflict: false,
  };
}

export function pushRequest(file, branch) {
  if (!file || file.trashedAt) throw new Error('That note is not available to push.');
  const body = {
    message: `Update ${file.path} from Core Sample`,
    content: encodeUtf8Base64(file.content),
    branch: cleanBranch(branch),
  };
  if (file.remoteSha) body.sha = file.remoteSha;
  return body;
}

export function applyPushResult(file, result) {
  if (!result || result.ok !== true || typeof result.sha !== 'string' || !result.sha) {
    let message = 'The note was not pushed. The copy on this device was kept.';
    if (result && result.status === 409) {
      message = 'GitHub has a different copy of this note. The copy on this device was kept.';
    } else if (result && result.status === 422) {
      message = 'GitHub already has this path. The copy on this device was kept.';
    } else if (result && typeof result.message === 'string' && result.message && !result.message.startsWith('GitHub returned')) {
      message = `${result.message} The copy on this device was kept.`;
    }
    return { file, changed: false, message };
  }
  return {
    file: { ...file, remoteSha: result.sha, baseSha: result.sha, dirty: false, conflict: false },
    changed: true,
    message: 'Pushed this note.',
  };
}

export function applyPull(local, remote) {
  if (!remote || typeof remote.content !== 'string' || typeof remote.sha !== 'string' || !remote.sha) {
    return { action: 'keep', file: local, message: 'GitHub did not return that note. The copy on this device was kept.' };
  }
  if (!local) {
    return {
      action: 'create',
      file: fileFromRemote({ localPath: remote.path }, remote.content, remote.sha),
      message: 'Downloaded this note.',
    };
  }
  if (local.content === remote.content) {
    return {
      action: 'adopt',
      file: { ...local, remoteSha: remote.sha, baseSha: remote.sha, dirty: false, conflict: false },
      message: 'This note already matches GitHub.',
    };
  }
  if (local.dirty || !local.remoteSha) {
    return {
      action: 'keep',
      file: local,
      message: 'This note has local changes. It was not replaced.',
    };
  }
  return {
    action: 'update',
    file: { ...local, content: remote.content, remoteSha: remote.sha, baseSha: remote.sha, dirty: false, conflict: false, updatedAt: Date.now() },
    message: 'Pulled this note.',
  };
}

export function githubStatusReason(status, { missingRepo = false } = {}) {
  if (missingRepo && status === 404) return 'No access to repo';
  if (!status) return "Couldn't reach GitHub (offline)";
  return `Couldn't reach GitHub (HTTP ${status})`;
}

export function readErrorMessage(status, bodyText, secrets) {
  let message = `GitHub returned ${status}.`;
  try {
    const body = JSON.parse(bodyText);
    if (body && typeof body.message === 'string' && body.message) message = body.message;
  } catch {
    // The status is enough. Do not surface a raw body.
  }
  return redact(message, secrets);
}

export function folderList(paths) {
  const folders = new Set();
  for (const path of paths || []) {
    const parts = String(path).split('/').slice(0, -1);
    let acc = '';
    for (const part of parts) {
      if (!part || part === '.' || part === '..') continue;
      acc = acc ? `${acc}/${part}` : part;
      folders.add(acc);
    }
  }
  return [...folders].sort();
}

export function readRemoteContent(body, localPath) {
  const label = typeof localPath === 'string' && localPath ? localPath : 'that note';
  if (Array.isArray(body) || !body || typeof body.sha !== 'string' || !body.sha || body.encoding !== 'base64' || typeof body.content !== 'string') {
    throw new Error(`GitHub left out the text of ${label}. Nothing was changed.`);
  }
  try {
    return { path: label, content: decodeUtf8Base64(body.content), sha: body.sha };
  } catch {
    throw new Error(`GitHub left out the text of ${label}. Nothing was changed.`);
  }
}

function responseHeaders(response) {
  const out = {};
  const headers = response && response.headers;
  if (!headers) return out;
  if (typeof headers.forEach === 'function') {
    headers.forEach((value, key) => {
      out[String(key).toLowerCase()] = value;
    });
    return out;
  }
  if (typeof headers.entries === 'function') {
    for (const [key, value] of headers.entries()) out[String(key).toLowerCase()] = value;
    return out;
  }
  for (const [key, value] of Object.entries(headers)) out[String(key).toLowerCase()] = value;
  return out;
}

export async function githubRequest(fetchImpl, url, { token, method = 'GET', body, secrets = [], etag = '', signal } = {}) {
  if (token && String(url).includes(token)) throw new Error('The request was refused.');
  const headers = githubHeaders(token);
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (etag) headers['If-None-Match'] = etag;
  const init = {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
  };
  if (signal) init.signal = signal;
  let response;
  try {
    response = await fetchImpl(url, init);
  } catch (error) {
    if ((signal && signal.aborted) || (error && error.timedOut)) {
      const timedOut = new Error('GitHub took too long to answer.');
      timedOut.timedOut = true;
      throw timedOut;
    }
    throw new Error('GitHub could not be reached. The copy on this device was kept.');
  }
  let text = '';
  try {
    text = await response.text();
  } catch {
    text = '';
  }
  const headerMap = responseHeaders(response);
  return {
    ok: response.ok,
    status: response.status,
    body: parseJson(text),
    message: readErrorMessage(response.status, text, [token, ...secrets]),
    headers: headerMap,
    etag: headerMap.etag || '',
  };
}

function parseJson(text) {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

export async function relayPost(fetchImpl, relayUrl, which, payload, secrets = []) {
  const url = relayEndpoint(relayUrl, which);
  let response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'application/json',
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
    });
  } catch {
    throw new Error('The sign-in request failed.');
  }
  let text = '';
  try {
    text = await response.text();
  } catch {
    throw new Error('The sign-in request failed.');
  }
  const body = parseJson(text);
  if (!response.ok && !(body && typeof body.error === 'string')) {
    throw new Error(readErrorMessage(response.status, text, secrets));
  }
  if (!body || typeof body !== 'object') throw new Error('The sign-in request failed.');
  return body;
}

export async function lookupRepository(fetchImpl, { repo, token }) {
  const result = await githubRequest(fetchImpl, repoUrl(repo), { token, secrets: [token] });
  if (!result.ok) {
    const error = new Error(githubStatusReason(result.status, { missingRepo: true }));
    error.status = result.status || 0;
    throw error;
  }
  const branch = result.body && result.body.default_branch;
  if (typeof branch !== 'string') throw new Error('GitHub did not name a branch.');
  return { defaultBranch: cleanBranch(branch) };
}

export const ACCESS_CHECK_MS = 8000;

function withTimeout(promise, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      const error = new Error("Couldn't reach GitHub (timed out)");
      error.timedOut = true;
      reject(error);
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error) => {
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}

function loginName(body) {
  const login = body && body.login;
  return typeof login === 'string' && /^[A-Za-z0-9-]+$/.test(login) ? login : '';
}

export const USER_URL = 'https://api.github.com/user';
export const AUTH_RECHECK_MS = Object.freeze([700, 2000]);

function pause(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

// GET /user, asked again after a short wait when it says 401. Only a 401
// that holds on every try means the saved token no longer works.
export async function readUser(fetchImpl, token, { sleep = pause, recheckMs = AUTH_RECHECK_MS } = {}) {
  let user = await githubRequest(fetchImpl, USER_URL, { token, secrets: [token] });
  const firstStatus = user.status;
  for (const ms of recheckMs) {
    if (user.status !== 401) break;
    await sleep(ms);
    user = await githubRequest(fetchImpl, USER_URL, { token, secrets: [token] });
  }
  if (firstStatus === 401) user.authRecheck = user.status === 401 ? 'still-401' : 'ok';
  return user;
}

// Only a 401 from GET /user means the saved sign-in needs replacing.
// A 401 on any other call stays a request error and leaves the session alone.
async function readAccess(fetchImpl, { token, repo }, recheck) {
  let user;
  try {
    user = await readUser(fetchImpl, token, recheck);
  } catch {
    return { state: 'signed-in', login: '', message: githubStatusReason(0) };
  }
  if (user.status === 401) {
    return {
      state: 'unauthorized',
      login: '',
      message: 'Sign in again',
      recheck: user.authRecheck || '',
      failure: { endpoint: 'GET /user', status: 401, message: user.message },
    };
  }
  if (!user.ok) {
    return { state: 'signed-in', login: '', message: githubStatusReason(user.status), recheck: user.authRecheck || '' };
  }
  const login = loginName(user.body);
  const who = login ? `Signed in as ${login}` : 'Signed in.';
  const recovered = { recheck: user.authRecheck || '' };
  if (!repo) return { state: 'signed-in', login, message: who, ...recovered };
  let found;
  try {
    found = await githubRequest(fetchImpl, repoUrl(repo), { token, secrets: [token] });
  } catch {
    return { state: 'signed-in', login, message: `${who}. ${githubStatusReason(0)}`, ...recovered };
  }
  if (found.status === 404) {
    return { state: 'signed-in', login, message: `${who}. ${githubStatusReason(404, { missingRepo: true })}`, ...recovered };
  }
  if (!found.ok) return { state: 'signed-in', login, message: `${who}. ${githubStatusReason(found.status)}`, ...recovered };
  return { state: 'signed-in', login, message: who, ...recovered };
}

// Plain words for the GitHub sheet. The token is never part of the text.
// `state` is `unauthorized` only when GET /user returns 401.
export async function describeAccess(fetchImpl, { token, repo } = {}, { timeoutMs = ACCESS_CHECK_MS, sleep, recheckMs } = {}) {
  if (!token) return { state: 'signed-out', login: '', message: '' };
  const recheck = {};
  if (sleep) recheck.sleep = sleep;
  if (recheckMs) recheck.recheckMs = recheckMs;
  try {
    return await withTimeout(readAccess(fetchImpl, { token, repo }, recheck), timeoutMs);
  } catch (error) {
    if (error && error.timedOut) {
      return { state: 'signed-in', login: '', message: "Couldn't reach GitHub (timed out)" };
    }
    return { state: 'signed-in', login: '', message: githubStatusReason(0) };
  }
}

export async function lookupLogin(fetchImpl, token) {
  try {
    const result = await githubRequest(fetchImpl, USER_URL, { token, secrets: [token] });
    if (!result.ok) return '';
    const login = result.body && result.body.login;
    return typeof login === 'string' && /^[A-Za-z0-9-]+$/.test(login) ? login : '';
  } catch {
    return '';
  }
}

export async function pushFile(fetchImpl, { file, repo, branch, root, token }) {
  const path = repoPath(root, file.path);
  const url = contentsUrl(repo, path, branch);
  const result = await githubRequest(fetchImpl, url, {
    token,
    method: 'PUT',
    body: pushRequest(file, branch),
    secrets: [token],
  });
  if (!result.ok) return applyPushResult(file, { ok: false, status: result.status, message: result.message });
  const sha = result.body && result.body.content && result.body.content.sha;
  if (typeof sha !== 'string' || !sha) return applyPushResult(file, { ok: false, status: result.status });
  return applyPushResult(file, { ok: true, sha });
}

export async function pullFile(fetchImpl, { file, repo, branch, root, token }) {
  const path = repoPath(root, file.path);
  const url = contentsUrl(repo, path, branch);
  const result = await githubRequest(fetchImpl, url, { token, secrets: [token] });
  if (!result.ok) {
    const message = result.status === 404
      ? 'GitHub did not return that note. The copy on this device was kept.'
      : `${result.message} The copy on this device was kept.`;
    return { action: 'keep', file, message: redact(message, [token]) };
  }
  try {
    return applyPull(file, readRemoteContent(result.body, file.path));
  } catch (error) {
    return {
      action: 'keep',
      file,
      message: redact(error && error.message ? error.message : 'GitHub left out the text of that note. Nothing was changed.', [token]),
    };
  }
}

export async function collectDownload(fetchImpl, { repo, branch, root, token }, onProgress) {
  const listed = await githubRequest(fetchImpl, treeUrl(repo, branch), { token, secrets: [token] });
  if (!listed.ok) throw new Error(listed.message);
  const notes = selectMarkdown(listed.body, root);
  const attachments = selectAttachments(listed.body, root);
  const loaded = [];
  for (let index = 0; index < notes.length; index += 1) {
    if (onProgress) onProgress(index + 1, notes.length);
    const note = notes[index];
    const result = await githubRequest(fetchImpl, contentsUrl(repo, note.repoPath, branch), { token, secrets: [token] });
    if (!result.ok) throw new Error(result.message);
    const remote = readRemoteContent(result.body, note.localPath);
    loaded.push({
      localPath: note.localPath,
      repoPath: note.repoPath,
      sha: remote.sha,
      content: remote.content,
    });
  }
  loaded.attachments = attachments;
  return loaded;
}

export function cleanRepoName(value) {
  const name = String(value ?? '').trim();
  if (!name) throw new Error('Choose a repository name.');
  if (!/^[A-Za-z0-9_.-]+$/.test(name)) {
    throw new Error('Use letters, numbers, dots, hyphens, or underscores.');
  }
  if (name === '.' || name === '..') throw new Error('Use a different repository name.');
  return name;
}

export function userReposUrl({ perPage = 100, page = 1, sort = 'updated' } = {}) {
  const params = new URLSearchParams({
    per_page: String(Math.min(100, Math.max(1, Number(perPage) || 100))),
    page: String(Math.max(1, Number(page) || 1)),
    sort: sort || 'updated',
    affiliation: 'owner,collaborator',
  });
  return `https://api.github.com/user/repos?${params}`;
}

export function createRepoUrl() {
  return 'https://api.github.com/user/repos';
}

// Prefer a single folder that contains `.obsidian`, else the repo root.
export function inferNotesRootFromTree(treeResponse) {
  const tree = treeResponse && Array.isArray(treeResponse.tree) ? treeResponse.tree : [];
  const roots = new Set();
  for (const item of tree) {
    if (!item || typeof item.path !== 'string') continue;
    const parts = item.path.split('/');
    const idx = parts.indexOf('.obsidian');
    if (idx === 0) return '';
    if (idx > 0) roots.add(parts.slice(0, idx).join('/'));
  }
  if (roots.size === 1) return [...roots][0];
  return '';
}

export function filterRepositories(repos, query) {
  const list = Array.isArray(repos) ? repos : [];
  const needle = String(query || '').trim().toLowerCase();
  if (!needle) return list.slice();
  return list.filter((repo) => {
    const full = String(repo.fullName || repo.full_name || '').toLowerCase();
    const desc = String(repo.description || '').toLowerCase();
    return full.includes(needle) || desc.includes(needle);
  });
}

export function isEmptyVaultTree(treeResponse, root = '') {
  const markdown = selectMarkdown(treeResponse, root).filter((note) => {
    const base = String(note.localPath || '').toLowerCase();
    return base !== 'readme.md';
  });
  const attachments = selectAttachments(treeResponse, root);
  return markdown.length === 0 && attachments.length === 0;
}

export async function listRepositories(fetchImpl, { token, perPage = 100, maxPages = 5 } = {}) {
  const repos = [];
  for (let page = 1; page <= maxPages; page += 1) {
    const result = await githubRequest(fetchImpl, userReposUrl({ perPage, page }), {
      token,
      secrets: [token],
    });
    if (!result.ok) {
      const error = new Error(result.message || githubStatusReason(result.status));
      error.status = result.status || 0;
      throw error;
    }
    const batch = Array.isArray(result.body) ? result.body : [];
    for (const item of batch) {
      if (!item || typeof item.full_name !== 'string') continue;
      repos.push({
        fullName: item.full_name,
        name: typeof item.name === 'string' ? item.name : item.full_name.split('/').pop(),
        private: item.private === true,
        description: typeof item.description === 'string' ? item.description : '',
        defaultBranch: typeof item.default_branch === 'string' ? item.default_branch : 'main',
        updatedAt: typeof item.updated_at === 'string' ? item.updated_at : '',
      });
    }
    if (batch.length < perPage) break;
  }
  return repos;
}

export async function createRepository(fetchImpl, {
  token,
  name,
  privateRepo = true,
  autoInit = true,
  description = 'Notes vault for Core Sample',
} = {}) {
  const repoName = cleanRepoName(name);
  const result = await githubRequest(fetchImpl, createRepoUrl(), {
    token,
    method: 'POST',
    secrets: [token],
    body: {
      name: repoName,
      private: privateRepo !== false,
      auto_init: autoInit !== false,
      description: description || undefined,
    },
  });
  if (result.status === 422) {
    const error = new Error('That repository name is already taken.');
    error.status = 422;
    error.code = 'name-taken';
    throw error;
  }
  if (!result.ok || !result.body || typeof result.body.full_name !== 'string') {
    const error = new Error(result.message || githubStatusReason(result.status));
    error.status = result.status || 0;
    throw error;
  }
  return {
    fullName: result.body.full_name,
    name: result.body.name || repoName,
    private: result.body.private === true,
    defaultBranch: typeof result.body.default_branch === 'string' ? result.body.default_branch : 'main',
  };
}

function gitApiUrl(repo, suffix) {
  return `https://api.github.com/repos/${cleanRepo(repo)}${suffix}`;
}

// Push local vault files into a repo (new or empty notes root). Idempotent when
// the same paths already match. Never deletes remote paths.
export async function pushVaultFiles(fetchImpl, {
  token,
  repo,
  branch,
  root = '',
  files = [],
  message = 'Add notes from Core Sample',
} = {}) {
  const refPath = `/git/ref/heads/${cleanBranch(branch)}`;
  const ref = await githubRequest(fetchImpl, gitApiUrl(repo, refPath), { token, secrets: [token] });
  if (!ref.ok || !ref.body?.object?.sha) {
    const error = new Error(ref.message || 'GitHub did not name a branch head.');
    error.status = ref.status || 0;
    throw error;
  }
  const headSha = ref.body.object.sha;
  const commit = await githubRequest(fetchImpl, gitApiUrl(repo, `/git/commits/${headSha}`), {
    token,
    secrets: [token],
  });
  if (!commit.ok || !commit.body?.tree?.sha) {
    const error = new Error(commit.message || 'GitHub did not return that commit.');
    error.status = commit.status || 0;
    throw error;
  }
  const baseTreeSha = commit.body.tree.sha;
  const treeList = await githubRequest(fetchImpl, treeUrl(repo, branch), { token, secrets: [token] });
  if (!treeList.ok) {
    const error = new Error(treeList.message || 'GitHub did not list that branch.');
    error.status = treeList.status || 0;
    throw error;
  }
  const existing = new Map();
  for (const item of treeList.body?.tree || []) {
    if (item && item.type === 'blob' && typeof item.path === 'string' && typeof item.sha === 'string') {
      existing.set(item.path, item.sha);
    }
  }
  const entries = [];
  const written = [];
  for (const file of files || []) {
    if (!file || typeof file.path !== 'string' || !file.path) continue;
    if (file.trashedAt || isIgnoredPath(file.path)) continue;
    const remotePath = repoPath(root, file.path);
    if (file.kind === 'binary') {
      const data = file.data;
      if (!data) continue;
      const blob = await githubRequest(fetchImpl, gitApiUrl(repo, '/git/blobs'), {
        token,
        method: 'POST',
        secrets: [token],
        body: { content: encodeBytesBase64(data), encoding: 'base64' },
      });
      if (!blob.ok || typeof blob.body?.sha !== 'string') {
        const error = new Error(blob.message || 'Could not upload an attachment.');
        error.status = blob.status || 0;
        throw error;
      }
      if (existing.get(remotePath) === blob.body.sha) continue;
      entries.push({ path: remotePath, mode: '100644', type: 'blob', sha: blob.body.sha });
      written.push({ path: file.path, sha: blob.body.sha, kind: 'binary' });
      continue;
    }
    const content = String(file.content ?? '');
    const blob = await githubRequest(fetchImpl, gitApiUrl(repo, '/git/blobs'), {
      token,
      method: 'POST',
      secrets: [token],
      body: { content, encoding: 'utf-8' },
    });
    if (!blob.ok || typeof blob.body?.sha !== 'string') {
      const error = new Error(blob.message || 'Could not upload a note.');
      error.status = blob.status || 0;
      throw error;
    }
    if (existing.get(remotePath) === blob.body.sha) continue;
    entries.push({ path: remotePath, mode: '100644', type: 'blob', sha: blob.body.sha });
    written.push({ path: file.path, sha: blob.body.sha, kind: file.kind || 'markdown' });
  }
  if (!entries.length) {
    return { headSha, written: [], unchanged: true };
  }
  const treeWrite = await githubRequest(fetchImpl, gitApiUrl(repo, '/git/trees'), {
    token,
    method: 'POST',
    secrets: [token],
    body: { base_tree: baseTreeSha, tree: entries },
  });
  if (!treeWrite.ok || typeof treeWrite.body?.sha !== 'string') {
    const error = new Error(treeWrite.message || 'Could not build the commit tree.');
    error.status = treeWrite.status || 0;
    throw error;
  }
  const commitWrite = await githubRequest(fetchImpl, gitApiUrl(repo, '/git/commits'), {
    token,
    method: 'POST',
    secrets: [token],
    body: {
      message,
      tree: treeWrite.body.sha,
      parents: [headSha],
    },
  });
  if (!commitWrite.ok || typeof commitWrite.body?.sha !== 'string') {
    const error = new Error(commitWrite.message || 'Could not create the commit.');
    error.status = commitWrite.status || 0;
    throw error;
  }
  const update = await githubRequest(fetchImpl, gitApiUrl(repo, `/git/refs/heads/${cleanBranch(branch)}`), {
    token,
    method: 'PATCH',
    secrets: [token],
    body: { sha: commitWrite.body.sha, force: false },
  });
  if (!update.ok) {
    const error = new Error(update.message || 'Could not update the branch.');
    error.status = update.status || 0;
    throw error;
  }
  return { headSha: commitWrite.body.sha, written, unchanged: false };
}
