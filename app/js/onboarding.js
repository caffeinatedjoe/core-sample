// First-run onboarding: trigger rules and a small explicit state machine.
// No DOM. Side effects (sign-in, import, repo create) live in callers.

export const ONBOARDING_META_KEY = 'onboarding';

export const STEPS = Object.freeze({
  welcome: 'welcome',
  source: 'source',
  destination: 'destination',
  githubSignIn: 'githubSignIn',
  githubPickRepo: 'githubPickRepo',
  githubCreateRepo: 'githubCreateRepo',
  importPick: 'importPick',
  sampleKeepWipe: 'sampleKeepWipe',
  install: 'install',
  done: 'done',
});

export const SOURCES = Object.freeze({
  nowhere: 'nowhere',
  github: 'github',
  folder: 'folder',
  looking: 'looking',
});

export const DESTINATIONS = Object.freeze({
  local: 'local',
  github: 'github',
});

const ACTIVE_STEPS = new Set(Object.values(STEPS).filter((step) => step !== STEPS.done));

export function emptyOnboardingState() {
  return {
    step: STEPS.welcome,
    source: null,
    destination: null,
    sampleMode: false,
    sampleBanner: false,
    fromSettings: false,
    openPath: null,
    repoName: 'notes',
    importSummary: null,
    error: null,
    effect: null,
  };
}

export function normalizeOnboardingState(raw) {
  const base = emptyOnboardingState();
  if (!raw || typeof raw !== 'object') return base;
  const step = ACTIVE_STEPS.has(raw.step) || raw.step === STEPS.done ? raw.step : STEPS.welcome;
  const source = Object.values(SOURCES).includes(raw.source) ? raw.source : null;
  const destination = Object.values(DESTINATIONS).includes(raw.destination) ? raw.destination : null;
  return {
    ...base,
    step,
    source,
    destination,
    sampleMode: raw.sampleMode === true,
    sampleBanner: raw.sampleBanner === true,
    fromSettings: raw.fromSettings === true,
    openPath: typeof raw.openPath === 'string' && raw.openPath ? raw.openPath : null,
    repoName: typeof raw.repoName === 'string' && raw.repoName.trim() ? raw.repoName.trim() : 'notes',
    importSummary: raw.importSummary && typeof raw.importSummary === 'object' ? raw.importSummary : null,
    error: typeof raw.error === 'string' && raw.error ? raw.error : null,
    effect: typeof raw.effect === 'string' && raw.effect ? raw.effect : null,
  };
}

export function hasLocalNotes(files) {
  return (files || []).some((file) => {
    if (!file || typeof file.path !== 'string') return false;
    if (file.trashedAt) return false;
    return true;
  });
}

export function hasGithubConnection(settings) {
  const token = settings && typeof settings.token === 'string' ? settings.token.trim() : '';
  return Boolean(token);
}

// Show onboarding only for a brand-new device: no notes, no GitHub token,
// and either mid-flow (saved state) or never finished. Existing users have
// seeded === true from earlier launches and must never see it.
export function shouldShowOnboarding({
  files = [],
  settings = {},
  seeded = false,
  onboarding = null,
} = {}) {
  const state = normalizeOnboardingState(onboarding);
  if (state.step === STEPS.done) return false;
  if (ACTIVE_STEPS.has(state.step) && state.step !== STEPS.welcome) return true;
  if (state.fromSettings && state.step !== STEPS.done) return true;
  if (seeded === true) return false;
  if (hasLocalNotes(files)) return false;
  if (hasGithubConnection(settings)) return false;
  return true;
}

export function startSettingsRerun(state = emptyOnboardingState()) {
  return {
    ...normalizeOnboardingState(state),
    step: STEPS.source,
    fromSettings: true,
    error: null,
    effect: null,
    // Keep sampleMode so the keep/wipe question can appear when relevant.
  };
}

function clearTransient(state) {
  return { ...state, error: null, effect: null };
}

export function reduceOnboarding(state, action) {
  const current = normalizeOnboardingState(state);
  const type = action && action.type;
  if (!type) return current;

  if (type === 'setError') {
    return { ...current, error: String(action.message || 'Something went wrong.'), effect: null };
  }
  if (type === 'clearError') {
    return { ...current, error: null };
  }
  if (type === 'setEffect') {
    return { ...current, effect: action.effect || null, error: null };
  }
  if (type === 'clearEffect') {
    return { ...current, effect: null };
  }
  if (type === 'setRepoName') {
    const name = String(action.name || '').trim() || 'notes';
    return { ...current, repoName: name };
  }
  if (type === 'setImportSummary') {
    return { ...current, importSummary: action.summary || null };
  }
  if (type === 'setOpenPath') {
    return { ...current, openPath: action.path || null };
  }
  if (type === 'go') {
    const step = action.step;
    if (!ACTIVE_STEPS.has(step) && step !== STEPS.done) return current;
    return { ...clearTransient(current), step };
  }
  if (type === 'back') {
    return goBack(current);
  }
  if (type === 'skip') {
    return {
      ...clearTransient(current),
      step: STEPS.done,
      effect: 'skipLocal',
      openPath: 'Welcome.md',
      sampleMode: false,
      sampleBanner: false,
    };
  }
  if (type === 'start') {
    return { ...clearTransient(current), step: STEPS.source };
  }
  if (type === 'chooseSource') {
    return chooseSource(current, action.source);
  }
  if (type === 'chooseDestination') {
    return chooseDestination(current, action.destination);
  }
  if (type === 'githubSignedIn') {
    if (current.source === SOURCES.github) {
      return { ...clearTransient(current), step: STEPS.githubPickRepo };
    }
    if (current.destination === DESTINATIONS.github) {
      return { ...clearTransient(current), step: STEPS.githubCreateRepo };
    }
    return current;
  }
  if (type === 'repoConnected') {
    return afterVaultReady(current, { openPath: action.openPath || null });
  }
  if (type === 'repoCreated') {
    return afterVaultReady(current, { openPath: action.openPath || 'Welcome.md' });
  }
  if (type === 'importReady') {
    return {
      ...clearTransient(current),
      step: STEPS.destination,
      importSummary: action.summary || current.importSummary,
    };
  }
  if (type === 'sampleLoaded') {
    return {
      ...clearTransient(current),
      step: STEPS.install,
      sampleMode: true,
      sampleBanner: true,
      openPath: action.openPath || 'Tour.md',
      effect: 'maybeInstall',
    };
  }
  if (type === 'sampleKeepWipe') {
    if (action.choice === 'wipe') {
      return {
        ...clearTransient(current),
        step: STEPS.source,
        sampleMode: false,
        sampleBanner: false,
        openPath: null,
        importSummary: null,
        source: null,
        destination: null,
        effect: 'wipeSample',
      };
    }
    return {
      ...clearTransient(current),
      step: STEPS.source,
      sampleMode: true,
      sampleBanner: false,
      effect: null,
    };
  }
  if (type === 'bannerSetup') {
    if (current.sampleMode) {
      return { ...clearTransient(current), step: STEPS.sampleKeepWipe, fromSettings: false };
    }
    return startSettingsRerun(current);
  }
  if (type === 'localReady') {
    return afterVaultReady(current, { openPath: action.openPath || 'Welcome.md' });
  }
  if (type === 'installDone') {
    return {
      ...clearTransient(current),
      step: STEPS.done,
      effect: 'finish',
    };
  }
  if (type === 'skipInstall') {
    return {
      ...clearTransient(current),
      step: STEPS.done,
      effect: 'finish',
    };
  }
  return current;
}

function chooseSource(state, source) {
  if (!Object.values(SOURCES).includes(source)) return state;
  const next = { ...clearTransient(state), source, destination: null };
  if (source === SOURCES.nowhere) {
    return { ...next, step: STEPS.destination };
  }
  if (source === SOURCES.github) {
    return { ...next, step: STEPS.githubSignIn, effect: 'ensureGithubSignIn' };
  }
  if (source === SOURCES.folder) {
    return { ...next, step: STEPS.importPick };
  }
  if (source === SOURCES.looking) {
    return { ...next, step: STEPS.install, effect: 'loadSample', sampleMode: true, sampleBanner: true };
  }
  return state;
}

function chooseDestination(state, destination) {
  if (!Object.values(DESTINATIONS).includes(destination)) return state;
  const next = { ...clearTransient(state), destination };
  if (destination === DESTINATIONS.local) {
    return { ...next, step: STEPS.install, effect: 'ensureLocalVault' };
  }
  if (destination === DESTINATIONS.github) {
    return { ...next, step: STEPS.githubSignIn, effect: 'ensureGithubSignIn' };
  }
  return state;
}

function afterVaultReady(state, { openPath }) {
  return {
    ...clearTransient(state),
    step: STEPS.install,
    openPath: openPath || state.openPath,
    effect: 'maybeInstall',
  };
}

function goBack(state) {
  const step = state.step;
  if (step === STEPS.source) {
    if (state.fromSettings) {
      return { ...clearTransient(state), step: STEPS.done, effect: 'cancelSettings' };
    }
    return { ...clearTransient(state), step: STEPS.welcome, source: null, destination: null };
  }
  if (step === STEPS.destination) {
    if (state.source === SOURCES.folder) {
      return { ...clearTransient(state), step: STEPS.importPick };
    }
    return { ...clearTransient(state), step: STEPS.source, destination: null };
  }
  if (step === STEPS.githubSignIn) {
    if (state.source === SOURCES.github) {
      return { ...clearTransient(state), step: STEPS.source, source: null };
    }
    return { ...clearTransient(state), step: STEPS.destination, destination: null };
  }
  if (step === STEPS.githubPickRepo) {
    return { ...clearTransient(state), step: STEPS.githubSignIn };
  }
  if (step === STEPS.githubCreateRepo) {
    return { ...clearTransient(state), step: STEPS.githubSignIn };
  }
  if (step === STEPS.importPick) {
    return { ...clearTransient(state), step: STEPS.source, source: null, importSummary: null };
  }
  if (step === STEPS.sampleKeepWipe) {
    return { ...clearTransient(state), step: STEPS.done, effect: 'cancelSettings' };
  }
  if (step === STEPS.install) {
    if (state.sampleMode && state.source === SOURCES.looking) {
      return { ...clearTransient(state), step: STEPS.source, source: null, sampleMode: false, sampleBanner: false, effect: 'wipeSample' };
    }
    if (state.destination === DESTINATIONS.github) {
      return { ...clearTransient(state), step: STEPS.githubCreateRepo };
    }
    if (state.destination === DESTINATIONS.local) {
      return { ...clearTransient(state), step: STEPS.destination };
    }
    if (state.source === SOURCES.github) {
      return { ...clearTransient(state), step: STEPS.githubPickRepo };
    }
    return { ...clearTransient(state), step: STEPS.source };
  }
  if (step === STEPS.welcome) {
    return state;
  }
  return state;
}

export async function loadOnboardingState(db, { getMeta }) {
  const raw = await getMeta(db, ONBOARDING_META_KEY);
  return normalizeOnboardingState(raw);
}

export async function saveOnboardingState(db, state, { setMeta }) {
  await setMeta(db, ONBOARDING_META_KEY, normalizeOnboardingState(state));
}

export function pickOpenNotePath({ source, files, fallback = 'Welcome.md' } = {}) {
  const notes = (files || []).filter((file) => file && file.kind === 'markdown' && !file.trashedAt);
  if (!notes.length) return fallback;
  if (source === SOURCES.looking) {
    const tour = notes.find((file) => file.path === 'Tour.md' || /tour/i.test(file.path));
    if (tour) return tour.path;
  }
  if (source === SOURCES.nowhere || !source) {
    const welcome = notes.find((file) => file.path === 'Welcome.md');
    if (welcome) return welcome.path;
  }
  return [...notes].sort((a, b) => (b.updatedAt - a.updatedAt) || a.path.localeCompare(b.path))[0].path;
}
