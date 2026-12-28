import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { deleteDatabase, getMeta, listFiles, openDatabase, putFile, setMeta } from '../app/js/db.js';
import { loadSession, makeFile, seedWelcomeNote, WELCOME_PATH } from '../app/js/notes.js';
import {
  DESTINATIONS,
  emptyOnboardingState,
  hasGithubConnection,
  hasLocalNotes,
  loadOnboardingState,
  ONBOARDING_META_KEY,
  pickOpenNotePath,
  reduceOnboarding,
  saveOnboardingState,
  shouldShowOnboarding,
  SOURCES,
  startSettingsRerun,
  STEPS,
} from '../app/js/onboarding.js';

test('trigger: fresh profile with no notes and no GitHub shows onboarding', () => {
  assert.equal(shouldShowOnboarding({ files: [], settings: {}, seeded: false }), true);
});

test('trigger: existing seeded profile never shows onboarding', () => {
  assert.equal(shouldShowOnboarding({
    files: [],
    settings: {},
    seeded: true,
  }), false);
});

test('trigger: any local note skips onboarding', () => {
  assert.equal(shouldShowOnboarding({
    files: [makeFile('A.md', '# A')],
    settings: {},
    seeded: false,
  }), false);
  assert.equal(hasLocalNotes([makeFile('A.md', '# A')]), true);
  assert.equal(hasLocalNotes([{ path: 'Gone.md', trashedAt: 1 }]), false);
});

test('trigger: a GitHub token skips onboarding', () => {
  assert.equal(hasGithubConnection({ token: 'tok' }), true);
  assert.equal(shouldShowOnboarding({
    files: [],
    settings: { token: 'tok' },
    seeded: false,
  }), false);
});

test('trigger: mid-flow saved state resumes even if seeded later', () => {
  assert.equal(shouldShowOnboarding({
    files: [],
    settings: {},
    seeded: true,
    onboarding: { step: STEPS.source },
  }), true);
});

test('state machine: welcome -> source -> nowhere -> local -> install -> done', () => {
  let state = emptyOnboardingState();
  state = reduceOnboarding(state, { type: 'start' });
  assert.equal(state.step, STEPS.source);
  state = reduceOnboarding(state, { type: 'chooseSource', source: SOURCES.nowhere });
  assert.equal(state.step, STEPS.destination);
  state = reduceOnboarding(state, { type: 'chooseDestination', destination: DESTINATIONS.local });
  assert.equal(state.step, STEPS.install);
  assert.equal(state.effect, 'ensureLocalVault');
  state = reduceOnboarding(state, { type: 'localReady', openPath: WELCOME_PATH });
  assert.equal(state.step, STEPS.install);
  assert.equal(state.effect, 'maybeInstall');
  state = reduceOnboarding(state, { type: 'skipInstall' });
  assert.equal(state.step, STEPS.done);
  assert.equal(state.effect, 'finish');
});

test('state machine: github source goes sign-in then pick repo', () => {
  let state = reduceOnboarding(emptyOnboardingState(), { type: 'start' });
  state = reduceOnboarding(state, { type: 'chooseSource', source: SOURCES.github });
  assert.equal(state.step, STEPS.githubSignIn);
  assert.equal(state.effect, 'ensureGithubSignIn');
  state = reduceOnboarding(state, { type: 'githubSignedIn' });
  assert.equal(state.step, STEPS.githubPickRepo);
  state = reduceOnboarding(state, { type: 'repoConnected', openPath: 'Daily.md' });
  assert.equal(state.openPath, 'Daily.md');
  assert.equal(state.step, STEPS.install);
});

test('state machine: folder import then back up to GitHub', () => {
  let state = reduceOnboarding(emptyOnboardingState(), { type: 'start' });
  state = reduceOnboarding(state, { type: 'chooseSource', source: SOURCES.folder });
  assert.equal(state.step, STEPS.importPick);
  state = reduceOnboarding(state, {
    type: 'importReady',
    summary: { notes: 2, images: 1 },
  });
  assert.equal(state.step, STEPS.destination);
  assert.equal(state.importSummary.notes, 2);
  state = reduceOnboarding(state, { type: 'chooseDestination', destination: DESTINATIONS.github });
  assert.equal(state.step, STEPS.githubSignIn);
  state = reduceOnboarding(state, { type: 'githubSignedIn' });
  assert.equal(state.step, STEPS.githubCreateRepo);
  state = reduceOnboarding(state, { type: 'repoCreated', openPath: 'Inbox.md' });
  assert.equal(state.step, STEPS.install);
});

test('state machine: skip creates a local finish effect', () => {
  const state = reduceOnboarding(emptyOnboardingState(), { type: 'skip' });
  assert.equal(state.step, STEPS.done);
  assert.equal(state.effect, 'skipLocal');
  assert.equal(state.openPath, 'Welcome.md');
});

test('state machine: back from destination returns to source', () => {
  let state = reduceOnboarding(emptyOnboardingState(), { type: 'start' });
  state = reduceOnboarding(state, { type: 'chooseSource', source: SOURCES.nowhere });
  state = reduceOnboarding(state, { type: 'back' });
  assert.equal(state.step, STEPS.source);
  assert.equal(state.destination, null);
});

test('state machine: settings rerun starts at source', () => {
  const state = startSettingsRerun();
  assert.equal(state.step, STEPS.source);
  assert.equal(state.fromSettings, true);
});

test('state machine: sample banner asks keep or wipe then returns to source', () => {
  let state = reduceOnboarding(emptyOnboardingState(), { type: 'start' });
  state = reduceOnboarding(state, { type: 'chooseSource', source: SOURCES.looking });
  assert.equal(state.effect, 'loadSample');
  assert.equal(state.sampleBanner, true);
  state = reduceOnboarding(state, { type: 'sampleLoaded', openPath: 'Tour.md' });
  state = reduceOnboarding(state, { type: 'bannerSetup' });
  assert.equal(state.step, STEPS.sampleKeepWipe);
  state = reduceOnboarding(state, { type: 'sampleKeepWipe', choice: 'wipe' });
  assert.equal(state.step, STEPS.source);
  assert.equal(state.effect, 'wipeSample');
  assert.equal(state.sampleMode, false);
});

test('pickOpenNotePath prefers recent for imports and Welcome for new vaults', () => {
  const files = [
    makeFile('Welcome.md', '# W', 1),
    makeFile('Older.md', '# O', 2),
    makeFile('Newer.md', '# N', 9),
  ];
  files[2].updatedAt = 99;
  assert.equal(pickOpenNotePath({ source: SOURCES.nowhere, files }), 'Welcome.md');
  assert.equal(pickOpenNotePath({ source: SOURCES.folder, files }), 'Newer.md');
  assert.equal(pickOpenNotePath({ source: SOURCES.looking, files: [makeFile('Tour.md', '# T')] }), 'Tour.md');
});

test('onboarding state persists across reload', async () => {
  const name = `onboarding-${randomUUID()}`;
  const db = await openDatabase(name);
  let state = reduceOnboarding(emptyOnboardingState(), { type: 'start' });
  state = reduceOnboarding(state, { type: 'chooseSource', source: SOURCES.nowhere });
  await saveOnboardingState(db, state, { setMeta });
  db.close();
  const again = await openDatabase(name);
  const loaded = await loadOnboardingState(again, { getMeta });
  assert.equal(loaded.step, STEPS.destination);
  assert.equal(loaded.source, SOURCES.nowhere);
  assert.equal(await getMeta(again, ONBOARDING_META_KEY) !== null, true);
  again.close();
  await deleteDatabase(name);
});

test('loadSession can skip Welcome so a fresh profile stays empty for onboarding', async () => {
  const name = `onboarding-seed-${randomUUID()}`;
  const db = await openDatabase(name);
  const session = await loadSession(db, { seedWelcome: false });
  assert.equal(session.notes.length, 0);
  assert.equal((await listFiles(db)).length, 0);
  assert.equal(await getMeta(db, 'seeded'), undefined);
  const welcome = await seedWelcomeNote(db);
  assert.equal(welcome.path, WELCOME_PATH);
  assert.equal((await listFiles(db)).length, 1);
  db.close();
  await deleteDatabase(name);
});

test('loadSession still seeds Welcome by default', async () => {
  const name = `onboarding-default-${randomUUID()}`;
  const db = await openDatabase(name);
  const session = await loadSession(db);
  assert.equal(session.current.path, WELCOME_PATH);
  db.close();
  await deleteDatabase(name);
});
