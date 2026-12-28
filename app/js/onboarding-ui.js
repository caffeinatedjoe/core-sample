// First-run onboarding sheets. Talks to the state machine and app hooks.

import { commitFiles, getMeta, listFiles, setMeta } from './db.js';
import {
  cleanClientId,
  cleanRelayUrl,
  cleanRepo,
  collectDownload,
  createRepository,
  filterRepositories,
  githubRequest,
  inferNotesRootFromTree,
  isEmptyVaultTree,
  listRepositories,
  lookupRepository,
  pushVaultFiles,
  relayPost,
  treeUrl,
} from './github-api.js';
import {
  createDeviceSignIn,
  deviceCodeRequest,
  pendingFlow,
  readDeviceStart,
  tokenPollRequest,
  DEVICE_PAGE,
} from './github-device.js';
import {
  claimDevicePoll,
  clearPendingFlow,
  completeDeviceSignIn,
  loadGithubSettings,
  loadPendingFlow,
  releaseDevicePoll,
  saveGithubConfig,
  saveGithubLogin,
  saveGithubTarget,
  savePendingFlow,
} from './github-store.js';
import { rememberImage } from './images.js';
import { folderList } from './github-api.js';
import { seedWelcomeNote, WELCOME_PATH } from './notes.js';
import {
  emptyOnboardingState,
  loadOnboardingState,
  pickOpenNotePath,
  reduceOnboarding,
  saveOnboardingState,
  shouldShowOnboarding,
  SOURCES,
  startSettingsRerun,
  STEPS,
} from './onboarding.js';
import {
  detectInstallPlatform,
  installCopy,
  isStandaloneDisplay,
  requestPersistentStorage,
  shouldShowInstallStep,
} from './onboarding-install.js';
import {
  entriesFromFileList,
  entriesFromZipFile,
  fileFromImportEntry,
  formatImportSummary,
  summarizeImportEntries,
} from './onboarding-import.js';
import {
  buildSampleVault,
  SAMPLE_META_KEY,
  SAMPLE_TOUR_PATH,
  sampleFolderList,
} from './onboarding-sample.js';

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function iosShareSvg() {
  return `<svg class="onboard-illo" viewBox="0 0 160 120" aria-hidden="true">
    <rect x="40" y="18" width="80" height="90" rx="12" fill="none" stroke="currentColor" stroke-width="3"/>
    <path d="M80 40v36" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    <path d="M66 52l14-14 14 14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="58" y="88" width="44" height="8" rx="2" fill="currentColor" opacity="0.35"/>
  </svg>`;
}

function androidInstallSvg() {
  return `<svg class="onboard-illo" viewBox="0 0 160 120" aria-hidden="true">
    <rect x="36" y="22" width="88" height="76" rx="10" fill="none" stroke="currentColor" stroke-width="3"/>
    <circle cx="80" cy="96" r="4" fill="currentColor"/>
    <path d="M80 40v28" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
    <path d="M68 56l12 12 12-12" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;
}

export function mountOnboarding(doc, db, hooks = {}) {
  const sheet = doc.getElementById('onboarding-sheet');
  if (!sheet) {
    return {
      async maybeStart() { return false; },
      openFromSettings() {},
      visible() { return false; },
    };
  }

  const card = sheet.querySelector('.sheet-card') || sheet;
  const view = doc.defaultView || globalThis;
  const fetchImpl = hooks.fetchImpl || view.fetch.bind(view);
  const now = hooks.now || (() => Date.now());
  const sleep = hooks.sleep || ((ms) => new Promise((resolve) => view.setTimeout(resolve, ms)));

  let state = emptyOnboardingState();
  let busy = false;
  let deviceSignIn = null;
  let repoCache = [];
  let repoQuery = '';
  let importEntries = null;
  let deferredPrompt = null;
  let platform = detectInstallPlatform(view.navigator?.userAgent || '', {
    standalone: isStandaloneDisplay(view),
  });

  view.addEventListener?.('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event;
    if (state.step === STEPS.install) paint();
  });

  async function persist() {
    await saveOnboardingState(db, state, { setMeta });
  }

  async function dispatch(action) {
    state = reduceOnboarding(state, action);
    await persist();
    paint();
    await runEffect();
  }

  function hide() {
    sheet.hidden = true;
    sheet.setAttribute('aria-hidden', 'true');
  }

  function show() {
    sheet.hidden = false;
    sheet.setAttribute('aria-hidden', 'false');
  }

  function choiceButton(label, attrs = '') {
    return `<button type="button" class="onboard-choice" ${attrs}>${escapeHtml(label)}</button>`;
  }

  function skipLink() {
    return `<button type="button" class="onboard-skip" data-act="skip">Skip, just let me write</button>`;
  }

  function backButton(showBack) {
    if (!showBack) return `<span class="onboard-back-spacer"></span>`;
    return `<button type="button" class="sheet-done onboard-back" data-act="back">Back</button>`;
  }

  function errorBlock() {
    if (!state.error) return '';
    return `<p class="onboard-error" role="alert">${escapeHtml(state.error)}</p>
      <button type="button" class="onboard-primary" data-act="retry">Try again</button>`;
  }

  function frame({ title, body, showBack = true, footer = '' }) {
    return `
      <header class="sheet-head onboard-head">
        ${backButton(showBack)}
        <h2 id="onboarding-heading">${escapeHtml(title)}</h2>
        <span class="onboard-back-spacer"></span>
      </header>
      <div class="onboard-body settings-body">
        ${body}
        ${errorBlock()}
      </div>
      <div class="onboard-foot">${footer || skipLink()}</div>`;
  }

  function paint() {
    const step = state.step;
    if (step === STEPS.done) {
      hide();
      return;
    }
    show();
    let html = '';
    if (step === STEPS.welcome) {
      html = frame({
        showBack: false,
        title: 'Core Sample',
        body: `<p class="onboard-lead">Markdown notes on this phone, with optional GitHub sync. Obsidian-compatible.</p>
          <button type="button" class="onboard-primary" data-act="start">Get started</button>`,
      });
    } else if (step === STEPS.source) {
      html = frame({
        title: 'Where are your notes now?',
        body: `<div class="onboard-choices">
          ${choiceButton('Nowhere yet', 'data-source="nowhere"')}
          ${choiceButton('In a GitHub repo', 'data-source="github"')}
          ${choiceButton('In a folder or Obsidian vault on this device', 'data-source="folder"')}
          ${choiceButton('Just looking', 'data-source="looking"')}
        </div>`,
      });
    } else if (step === STEPS.destination) {
      const summary = state.importSummary
        ? `<p class="onboard-note">Import ready: ${escapeHtml(formatImportSummary(state.importSummary))}.</p>`
        : '';
      html = frame({
        title: 'Where should they live?',
        body: `${summary}<div class="onboard-choices">
          ${choiceButton('On this device only', 'data-dest="local"')}
          ${choiceButton('Back up to GitHub', 'data-dest="github"')}
        </div>
        <p class="onboard-note">Import always starts a fresh vault. It will not merge into an existing repo.</p>`,
      });
    } else if (step === STEPS.importPick) {
      html = frame({
        title: 'Pick your vault',
        body: `<p class="onboard-lead">Choose a folder or a .zip. Obsidian and Git folders are skipped.</p>
          <div class="onboard-choices">
            <button type="button" class="onboard-choice" data-act="pick-folder">Choose folder</button>
            <button type="button" class="onboard-choice" data-act="pick-zip">Choose .zip</button>
          </div>
          <input id="onboard-folder-input" type="file" webkitdirectory directory multiple hidden>
          <input id="onboard-zip-input" type="file" accept=".zip,application/zip" hidden>
          ${state.importSummary ? `<p class="onboard-note">${escapeHtml(formatImportSummary(state.importSummary))}.</p>` : ''}
          ${busy ? '<p class="onboard-note">Reading files…</p>' : ''}`,
      });
    } else if (step === STEPS.githubSignIn) {
      html = frame({
        title: 'Sign in with GitHub',
        body: paintSignIn(),
      });
    } else if (step === STEPS.githubPickRepo) {
      html = frame({
        title: 'Choose a repository',
        body: paintRepoPicker(),
      });
    } else if (step === STEPS.githubCreateRepo) {
      html = frame({
        title: 'Create a private repo',
        body: `<p class="onboard-lead">Your notes will be pushed to a new private repository.</p>
          <label class="onboard-label">Repository name
            <input id="onboard-repo-name" autocomplete="off" autocapitalize="off" spellcheck="false" value="${escapeHtml(state.repoName || 'notes')}">
          </label>
          <button type="button" class="onboard-primary" data-act="create-repo" ${busy ? 'disabled' : ''}>${busy ? 'Creating…' : 'Create and push'}</button>
          <p class="onboard-note">Private by default. If the name is taken, change it and try again.</p>`,
      });
    } else if (step === STEPS.sampleKeepWipe) {
      html = frame({
        title: 'Keep or wipe the sample notes?',
        body: `<div class="onboard-choices">
          ${choiceButton('Keep the sample notes', 'data-act="sample-keep"')}
          ${choiceButton('Wipe the sample notes', 'data-act="sample-wipe"')}
        </div>`,
        footer: `<button type="button" class="onboard-skip" data-act="back">Cancel</button>`,
      });
    } else if (step === STEPS.install) {
      html = frame({
        title: installCopy(platform).title || 'Almost done',
        body: paintInstall(),
        footer: `<button type="button" class="onboard-skip" data-act="skip-install">Not now</button>`,
      });
    }
    card.innerHTML = html;
  }

  function paintSignIn() {
    const client = doc.getElementById('github-client-id')?.value || '';
    const relay = doc.getElementById('github-relay')?.value || '';
    return `<p class="onboard-lead">Authorize Core Sample with a device code. The token stays on this phone.</p>
      <label class="onboard-label">Client id
        <input id="onboard-client-id" autocomplete="off" autocapitalize="off" spellcheck="false" value="${escapeHtml(client)}">
      </label>
      <label class="onboard-label">Relay URL
        <input id="onboard-relay" type="url" inputmode="url" autocomplete="off" spellcheck="false" value="${escapeHtml(relay)}">
      </label>
      <div id="onboard-device" class="onboard-device" hidden>
        <p id="onboard-signin-state" class="onboard-note"></p>
        <button type="button" id="onboard-user-code" class="user-code"></button>
        <button type="button" class="onboard-primary" data-act="open-github">Copy code and open GitHub</button>
        <div class="github-actions">
          <button type="button" data-act="check-github">Check now</button>
          <button type="button" data-act="cancel-github">Cancel</button>
        </div>
      </div>
      <button type="button" class="onboard-primary" data-act="start-github" ${busy ? 'disabled' : ''}>${busy ? 'Starting…' : 'Continue with GitHub'}</button>
      <p class="onboard-note">Uses the same sign-in as Settings. Paste the client id and relay from your OAuth app if they are not filled in yet.</p>`;
  }

  function paintRepoPicker() {
    const filtered = filterRepositories(repoCache, repoQuery);
    const rows = filtered.slice(0, 80).map((repo) => {
      const mark = repo.private ? 'Private' : 'Public';
      return `<button type="button" class="onboard-repo" data-repo="${escapeHtml(repo.fullName)}">
        <span class="onboard-repo-name">${escapeHtml(repo.fullName)}</span>
        <span class="onboard-repo-meta">${escapeHtml(mark)}</span>
      </button>`;
    }).join('');
    return `<label class="onboard-label">Search
      <input id="onboard-repo-search" type="search" enterkeyhint="search" value="${escapeHtml(repoQuery)}" placeholder="owner/repo">
    </label>
    <div class="onboard-repo-list">${rows || `<p class="onboard-note">${busy ? 'Loading repositories…' : 'No repositories matched.'}</p>`}</div>
    <button type="button" class="onboard-choice" data-act="refresh-repos">Refresh list</button>`;
  }

  function paintInstall() {
    const copy = installCopy(platform);
    const illo = platform.kind === 'ios' ? iosShareSvg() : androidInstallSvg();
    const persistNote = platform.needsPersistNudge
      ? '<p class="onboard-note onboard-strong">Home Screen apps keep notes when Safari would otherwise clear site data after about 7 days without a visit.</p>'
      : '';
    const installBtn = copy.action === 'install'
      ? `<button type="button" class="onboard-primary" data-act="install-app" ${deferredPrompt ? '' : 'disabled'}>${deferredPrompt ? 'Install app' : 'Install is not available yet'}</button>`
      : '';
    return `${illo}
      <p class="onboard-lead">${escapeHtml(copy.body)}</p>
      ${persistNote}
      ${installBtn}
      ${busy ? '<p class="onboard-note">Working…</p>' : ''}`;
  }

  async function runEffect() {
    const effect = state.effect;
    if (!effect || busy) return;
    if (effect === 'skipLocal') {
      await finishSkipLocal();
      return;
    }
    if (effect === 'ensureLocalVault') {
      await ensureLocalVault();
      return;
    }
    if (effect === 'ensureGithubSignIn') {
      await maybeSkipSignIn();
      return;
    }
    if (effect === 'loadSample') {
      await loadSample();
      return;
    }
    if (effect === 'wipeSample') {
      await wipeSample();
      return;
    }
    if (effect === 'maybeInstall') {
      await maybeSkipInstall();
      return;
    }
    if (effect === 'finish') {
      await finishOnboarding();
      return;
    }
    if (effect === 'cancelSettings') {
      state = reduceOnboarding(state, { type: 'clearEffect' });
      await persist();
      hide();
      return;
    }
  }

  async function finishSkipLocal() {
    busy = true;
    paint();
    try {
      const files = await listFiles(db);
      if (!files.length) await seedWelcomeNote(db, now());
      await setMeta(db, 'seeded', true);
      state = reduceOnboarding(state, { type: 'clearEffect' });
      state = { ...state, step: STEPS.done, openPath: WELCOME_PATH };
      await persist();
      await finishOnboarding();
    } catch (error) {
      await dispatch({ type: 'setError', message: error.message || 'Could not create a local vault.' });
    } finally {
      busy = false;
    }
  }

  async function ensureLocalVault() {
    busy = true;
    try {
      if (importEntries?.length) {
        await writeImport(importEntries);
      } else {
        const files = await listFiles(db);
        if (!files.length) await seedWelcomeNote(db, now());
      }
      await setMeta(db, 'seeded', true);
      const files = await listFiles(db);
      const openPath = pickOpenNotePath({ source: state.source, files, fallback: WELCOME_PATH });
      await dispatch({ type: 'localReady', openPath });
    } catch (error) {
      await dispatch({ type: 'setError', message: error.message || 'Could not save notes on this device.' });
    } finally {
      busy = false;
      paint();
    }
  }

  async function writeImport(entries) {
    const stamp = now();
    const put = [];
    const images = [];
    for (const entry of entries) {
      const file = fileFromImportEntry(entry, stamp);
      if (file.kind === 'binary') {
        const data = file.data;
        delete file.data;
        delete file.type;
        put.push(file);
        if (data) images.push({ path: file.path, data, type: entry.type || '' });
      } else {
        put.push(file);
      }
    }
    await commitFiles(db, { put, remove: (await listFiles(db)).map((file) => file.path) });
    for (const image of images) {
      await rememberImage(db, { repo: '', path: image.path, data: image.data, type: image.type });
    }
    const folders = folderList(put.map((file) => file.path));
    await setMeta(db, 'folders', folders);
    importEntries = null;
  }

  async function loadSample() {
    busy = true;
    try {
      const existing = await listFiles(db);
      await commitFiles(db, {
        put: buildSampleVault(now()),
        remove: existing.map((file) => file.path),
      });
      await setMeta(db, 'folders', sampleFolderList());
      await setMeta(db, 'seeded', true);
      await setMeta(db, SAMPLE_META_KEY, true);
      await dispatch({ type: 'sampleLoaded', openPath: SAMPLE_TOUR_PATH });
    } catch (error) {
      await dispatch({ type: 'setError', message: error.message || 'Could not load the sample vault.' });
    } finally {
      busy = false;
      paint();
    }
  }

  async function wipeSample() {
    busy = true;
    try {
      const files = await listFiles(db);
      await commitFiles(db, { put: [], remove: files.map((file) => file.path) });
      await setMeta(db, 'folders', []);
      await setMeta(db, 'recent', []);
      await setMeta(db, SAMPLE_META_KEY, false);
      await setMeta(db, 'seeded', false);
      state = reduceOnboarding(state, { type: 'clearEffect' });
      await persist();
      await hooks.onVaultChanged?.();
    } catch (error) {
      await dispatch({ type: 'setError', message: error.message || 'Could not wipe the sample notes.' });
    } finally {
      busy = false;
      paint();
    }
  }

  async function maybeSkipSignIn() {
    const settings = await loadGithubSettings(db);
    if (settings.token) {
      await dispatch({ type: 'githubSignedIn' });
      if (state.step === STEPS.githubPickRepo) await refreshRepos();
    } else {
      state = reduceOnboarding(state, { type: 'clearEffect' });
      await persist();
    }
  }

  async function maybeSkipInstall() {
    state = reduceOnboarding(state, { type: 'clearEffect' });
    platform = detectInstallPlatform(view.navigator?.userAgent || '', {
      standalone: isStandaloneDisplay(view),
    });
    if (platform.needsPersistNudge) {
      const result = await requestPersistentStorage(view.navigator?.storage);
      if (result.supported) await hooks.recordPersist?.(result.granted);
    }
    if (!shouldShowInstallStep(platform)) {
      await dispatch({ type: 'skipInstall' });
      return;
    }
    await persist();
    paint();
  }

  async function finishOnboarding() {
    const openPath = state.openPath || WELCOME_PATH;
    const sampleBanner = state.sampleBanner === true;
    state = { ...state, step: STEPS.done, effect: null, error: null };
    await persist();
    hide();
    await hooks.onFinished?.({ openPath, sampleBanner });
  }

  async function startGithubSignIn() {
    if (busy) return;
    busy = true;
    paint();
    try {
      const clientId = cleanClientId(card.querySelector('#onboard-client-id')?.value || '');
      const relay = cleanRelayUrl(card.querySelector('#onboard-relay')?.value || '');
      if (!clientId) throw new Error('Add the client id first.');
      if (!relay) throw new Error('Add the relay URL first.');
      await saveGithubConfig(db, { clientId, relay });
      const clientInput = doc.getElementById('github-client-id');
      const relayInput = doc.getElementById('github-relay');
      if (clientInput) clientInput.value = clientId;
      if (relayInput) relayInput.value = relay;
      const startBody = await relayPost(fetchImpl, relay, 'code', deviceCodeRequest(clientId), [clientId]);
      const start = readDeviceStart(startBody);
      await savePendingFlow(db, pendingFlow(start, now()));
      const device = card.querySelector('#onboard-device');
      const codeButton = card.querySelector('#onboard-user-code');
      const signState = card.querySelector('#onboard-signin-state');
      if (device) device.hidden = false;
      if (codeButton) codeButton.textContent = start.userCode;
      if (signState) signState.textContent = 'Enter this code on GitHub.';
      deviceSignIn = createDeviceSignIn({
        loadPending: () => loadPendingFlow(db),
        savePending: (pending) => savePendingFlow(db, pending),
        clearPending: () => clearPendingFlow(db),
        completeFlow: async (token, flow, seq) => {
          await completeDeviceSignIn(db, {
            token,
            deviceCode: flow.deviceCode,
            seq,
            now: now(),
          });
          try {
            const login = await (await fetchImpl('https://api.github.com/user', {
              headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
            })).json();
            if (login?.login) await saveGithubLogin(db, { token, login: login.login });
          } catch {
            // Login name is optional for continuing.
          }
        },
        claimPoll: (deviceCode) => claimDevicePoll(db, deviceCode, now()),
        releasePoll: (deviceCode) => releaseDevicePoll(db, deviceCode),
        postToken: async (deviceCode) => relayPost(
          fetchImpl,
          relay,
          'token',
          tokenPollRequest(clientId, deviceCode),
          [clientId, deviceCode],
        ),
        sleep,
        now,
        onPending: (pending) => {
          if (codeButton && pending?.userCode) codeButton.textContent = pending.userCode;
        },
        onToken: async () => {
          deviceSignIn = null;
          await dispatch({ type: 'githubSignedIn' });
          if (state.step === STEPS.githubPickRepo) await refreshRepos();
        },
        onFailure: async (message) => {
          await dispatch({ type: 'setError', message: message || 'Sign-in did not finish.' });
        },
      });
      deviceSignIn.start();
      busy = false;
      const startButton = card.querySelector('[data-act="start-github"]');
      if (startButton) startButton.disabled = false;
    } catch (error) {
      busy = false;
      await dispatch({ type: 'setError', message: error.message || 'Could not start GitHub sign-in.' });
    }
  }

  async function refreshRepos() {
    busy = true;
    paint();
    try {
      const settings = await loadGithubSettings(db);
      if (!settings.token) throw new Error('Sign in with GitHub first.');
      repoCache = await listRepositories(fetchImpl, { token: settings.token });
      state = reduceOnboarding(state, { type: 'clearError' });
      await persist();
    } catch (error) {
      await dispatch({ type: 'setError', message: error.message || 'Could not list repositories.' });
    } finally {
      busy = false;
      paint();
    }
  }

  async function connectExistingRepo(fullName) {
    if (busy) return;
    busy = true;
    paint();
    try {
      const settings = await loadGithubSettings(db);
      const repo = cleanRepo(fullName);
      const looked = await lookupRepository(fetchImpl, { repo, token: settings.token });
      const branch = looked.defaultBranch;
      const listed = await githubRequest(fetchImpl, treeUrl(repo, branch), {
        token: settings.token,
        secrets: [settings.token],
      });
      if (!listed.ok) throw new Error(listed.message || 'Could not read that repository.');
      const root = inferNotesRootFromTree(listed.body);
      const local = await listFiles(db);
      const remoteEmpty = isEmptyVaultTree(listed.body, root);
      if (local.length && !remoteEmpty) {
        throw new Error('That repository already has notes. Pick an empty repo, or choose Back up to GitHub for a new one.');
      }
      await saveGithubTarget(db, { repo, branch, root });
      if (local.length && remoteEmpty) {
        const pushFiles = local.map((file) => ({ ...file }));
        for (const file of pushFiles) {
          if (file.kind === 'binary' && !file.data) {
            const bytes = await hooks.readAttachmentBytes?.(file.path);
            if (bytes) file.data = bytes;
          }
        }
        await pushVaultFiles(fetchImpl, {
          token: settings.token,
          repo,
          branch,
          root,
          files: pushFiles,
        });
      }
      const loaded = await collectDownload(fetchImpl, {
        repo,
        branch,
        root,
        token: settings.token,
      }, () => {});
      await hooks.applyDownload?.(loaded, 'replace');
      await setMeta(db, 'seeded', true);
      const files = await listFiles(db);
      const openPath = pickOpenNotePath({ source: SOURCES.github, files });
      await dispatch({ type: 'repoConnected', openPath });
    } catch (error) {
      await dispatch({ type: 'setError', message: error.message || 'Could not connect that repository.' });
    } finally {
      busy = false;
      paint();
    }
  }

  async function createAndPushRepo() {
    if (busy) return;
    busy = true;
    paint();
    try {
      const nameInput = card.querySelector('#onboard-repo-name');
      const name = (nameInput?.value || state.repoName || 'notes').trim();
      state = reduceOnboarding(state, { type: 'setRepoName', name });
      await persist();
      const settings = await loadGithubSettings(db);
      if (!settings.token) throw new Error('Sign in with GitHub first.');
      if (importEntries?.length) await writeImport(importEntries);
      let files = await listFiles(db);
      if (!files.length) {
        await seedWelcomeNote(db, now());
        files = await listFiles(db);
      }
      let created;
      try {
        created = await createRepository(fetchImpl, {
          token: settings.token,
          name,
          privateRepo: true,
        });
      } catch (error) {
        if (error.code === 'name-taken') {
          throw new Error('That repository name is already taken. Try another name.');
        }
        throw error;
      }
      const pushFiles = files.map((file) => ({ ...file }));
      // Attach image bytes for binary stubs when present in the images store via hooks.
      for (const file of pushFiles) {
        if (file.kind === 'binary' && !file.data) {
          const bytes = await hooks.readAttachmentBytes?.(file.path);
          if (bytes) file.data = bytes;
        }
      }
      await pushVaultFiles(fetchImpl, {
        token: settings.token,
        repo: created.fullName,
        branch: created.defaultBranch,
        root: '',
        files: pushFiles,
      });
      await saveGithubTarget(db, {
        repo: created.fullName,
        branch: created.defaultBranch,
        root: '',
      });
      // Mark pushed notes as clean with remote shas by re-downloading metadata.
      const loaded = await collectDownload(fetchImpl, {
        repo: created.fullName,
        branch: created.defaultBranch,
        root: '',
        token: settings.token,
      });
      await hooks.applyDownload?.(loaded, 'replace');
      await setMeta(db, 'seeded', true);
      const openPath = pickOpenNotePath({
        source: state.source === SOURCES.folder ? SOURCES.folder : SOURCES.nowhere,
        files: await listFiles(db),
        fallback: WELCOME_PATH,
      });
      await dispatch({ type: 'repoCreated', openPath });
    } catch (error) {
      await dispatch({ type: 'setError', message: error.message || 'Could not create that repository.' });
    } finally {
      busy = false;
      paint();
    }
  }

  async function handleImportFiles(fileList, kind) {
    if (busy) return;
    busy = true;
    paint();
    try {
      const entries = kind === 'zip'
        ? await entriesFromZipFile(fileList[0])
        : await entriesFromFileList(fileList);
      if (!entries.length) throw new Error('No notes found in that selection.');
      importEntries = entries;
      const summary = summarizeImportEntries(entries);
      await dispatch({ type: 'importReady', summary });
    } catch (error) {
      await dispatch({ type: 'setError', message: error.message || 'Could not read those files.' });
    } finally {
      busy = false;
      paint();
    }
  }

  card.addEventListener('click', async (event) => {
    const target = event.target.closest('button');
    if (!target || busy && target.dataset.act !== 'cancel-github') return;
    const act = target.dataset.act;
    if (act === 'start') return dispatch({ type: 'start' });
    if (act === 'back') return dispatch({ type: 'back' });
    if (act === 'skip') return dispatch({ type: 'skip' });
    if (act === 'skip-install') return dispatch({ type: 'skipInstall' });
    if (act === 'retry') {
      state = reduceOnboarding(state, { type: 'clearError' });
      await persist();
      if (state.step === STEPS.githubPickRepo) return refreshRepos();
      if (state.step === STEPS.githubCreateRepo) return createAndPushRepo();
      if (state.step === STEPS.githubSignIn) return startGithubSignIn();
      paint();
      return;
    }
    if (target.dataset.source) {
      return dispatch({ type: 'chooseSource', source: target.dataset.source });
    }
    if (target.dataset.dest) {
      return dispatch({ type: 'chooseDestination', destination: target.dataset.dest });
    }
    if (act === 'pick-folder') {
      card.querySelector('#onboard-folder-input')?.click();
      return;
    }
    if (act === 'pick-zip') {
      card.querySelector('#onboard-zip-input')?.click();
      return;
    }
    if (act === 'start-github') return startGithubSignIn();
    if (act === 'check-github') {
      deviceSignIn?.checkNow?.();
      return;
    }
    if (act === 'cancel-github') {
      deviceSignIn?.cancel?.();
      deviceSignIn = null;
      await clearPendingFlow(db);
      paint();
      return;
    }
    if (act === 'open-github') {
      const code = card.querySelector('#onboard-user-code')?.textContent || '';
      try {
        await view.navigator?.clipboard?.writeText?.(code);
      } catch {
        // Copy is best-effort.
      }
      view.open?.(DEVICE_PAGE, '_blank', 'noopener');
      return;
    }
    if (act === 'refresh-repos') return refreshRepos();
    if (target.dataset.repo) return connectExistingRepo(target.dataset.repo);
    if (act === 'create-repo') return createAndPushRepo();
    if (act === 'sample-keep') return dispatch({ type: 'sampleKeepWipe', choice: 'keep' });
    if (act === 'sample-wipe') return dispatch({ type: 'sampleKeepWipe', choice: 'wipe' });
    if (act === 'install-app') {
      if (!deferredPrompt) return;
      busy = true;
      try {
        deferredPrompt.prompt();
        await deferredPrompt.userChoice;
      } catch {
        // Ignore install dismissal.
      } finally {
        deferredPrompt = null;
        busy = false;
        await dispatch({ type: 'installDone' });
      }
    }
  });

  card.addEventListener('change', async (event) => {
    const input = event.target;
    if (input?.id === 'onboard-folder-input' && input.files?.length) {
      await handleImportFiles(input.files, 'folder');
      input.value = '';
    }
    if (input?.id === 'onboard-zip-input' && input.files?.length) {
      await handleImportFiles(input.files, 'zip');
      input.value = '';
    }
  });

  card.addEventListener('input', (event) => {
    if (event.target?.id === 'onboard-repo-search') {
      repoQuery = event.target.value || '';
      paint();
      const search = card.querySelector('#onboard-repo-search');
      if (search) {
        search.focus();
        const end = search.value.length;
        search.setSelectionRange(end, end);
      }
    }
    if (event.target?.id === 'onboard-repo-name') {
      state = reduceOnboarding(state, { type: 'setRepoName', name: event.target.value });
    }
  });

  async function maybeStart() {
    const settings = await loadGithubSettings(db);
    const files = await listFiles(db);
    const seeded = await getMeta(db, 'seeded');
    state = await loadOnboardingState(db, { getMeta });
    if (!shouldShowOnboarding({ files, settings, seeded, onboarding: state })) {
      hide();
      return false;
    }
    if (!state || state.step === STEPS.done) state = emptyOnboardingState();
    await persist();
    paint();
    await runEffect();
    if (state.step === STEPS.githubPickRepo && !repoCache.length) await refreshRepos();
    return true;
  }

  async function openFromSettings() {
    state = startSettingsRerun(await loadOnboardingState(db, { getMeta }));
    if (state.sampleMode || await getMeta(db, SAMPLE_META_KEY)) {
      state = { ...state, sampleMode: true };
    }
    importEntries = null;
    await persist();
    paint();
    show();
  }

  function openBannerSetup() {
    dispatch({ type: 'bannerSetup' });
  }

  return {
    maybeStart,
    openFromSettings,
    openBannerSetup,
    visible: () => !sheet.hidden,
    getState: () => state,
  };
}
