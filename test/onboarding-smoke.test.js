import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { deleteDatabase, getMeta, listFiles, openDatabase, putFile, setMeta } from '../app/js/db.js';
import { makeFile } from '../app/js/notes.js';
import {
  emptyOnboardingState,
  loadOnboardingState,
  saveOnboardingState,
  shouldShowOnboarding,
  STEPS,
} from '../app/js/onboarding.js';
import { saveGithubSession } from '../app/js/github-store.js';

test('fresh profile shows onboarding; profile with notes does not', async () => {
  const freshName = `onboard-smoke-fresh-${randomUUID()}`;
  const fresh = await openDatabase(freshName);
  const files = await listFiles(fresh);
  const seeded = await getMeta(fresh, 'seeded');
  assert.equal(shouldShowOnboarding({
    files,
    settings: {},
    seeded,
    onboarding: await loadOnboardingState(fresh, { getMeta }),
  }), true);
  fresh.close();
  await deleteDatabase(freshName);

  const usedName = `onboard-smoke-used-${randomUUID()}`;
  const used = await openDatabase(usedName);
  await putFile(used, makeFile('Daily.md', '# Daily\n'));
  await setMeta(used, 'seeded', true);
  assert.equal(shouldShowOnboarding({
    files: await listFiles(used),
    settings: {},
    seeded: true,
    onboarding: emptyOnboardingState(),
  }), false);
  used.close();
  await deleteDatabase(usedName);
});

test('profile with a GitHub token does not show onboarding', async () => {
  const name = `onboard-smoke-token-${randomUUID()}`;
  const db = await openDatabase(name);
  await saveGithubSession(db, { token: 'tok-smoke', login: 'octocat' });
  assert.equal(shouldShowOnboarding({
    files: await listFiles(db),
    settings: { token: 'tok-smoke' },
    seeded: false,
    onboarding: emptyOnboardingState(),
  }), false);
  db.close();
  await deleteDatabase(name);
});

test('mid-flow onboarding state resumes after reload', async () => {
  const name = `onboard-smoke-resume-${randomUUID()}`;
  const db = await openDatabase(name);
  await saveOnboardingState(db, { ...emptyOnboardingState(), step: STEPS.destination, source: 'nowhere' }, { setMeta });
  const loaded = await loadOnboardingState(db, { getMeta });
  assert.equal(shouldShowOnboarding({
    files: [],
    settings: {},
    seeded: true,
    onboarding: loaded,
  }), true);
  assert.equal(loaded.step, STEPS.destination);
  db.close();
  await deleteDatabase(name);
});
