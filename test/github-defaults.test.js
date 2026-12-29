import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import {
  DEFAULT_GITHUB_CLIENT_ID,
  DEFAULT_GITHUB_RELAY,
  resolveGithubConfig,
} from '../app/js/github-defaults.js';
import { deleteDatabase, openDatabase } from '../app/js/db.js';
import {
  loadGithubSettings,
  saveGithubConfig,
  saveGithubSession,
} from '../app/js/github-store.js';

test('empty config resolves to the public defaults', () => {
  assert.deepEqual(resolveGithubConfig({}), {
    clientId: DEFAULT_GITHUB_CLIENT_ID,
    relay: DEFAULT_GITHUB_RELAY,
  });
  assert.deepEqual(resolveGithubConfig({ clientId: '  ', relay: '' }), {
    clientId: DEFAULT_GITHUB_CLIENT_ID,
    relay: DEFAULT_GITHUB_RELAY,
  });
});

test('non-empty overrides win over the defaults', () => {
  assert.deepEqual(resolveGithubConfig({
    clientId: 'Iv1.custom',
    relay: 'https://relay.example',
  }), {
    clientId: 'Iv1.custom',
    relay: 'https://relay.example',
  });
  assert.deepEqual(resolveGithubConfig({
    clientId: 'Iv1.custom',
    relay: '',
  }), {
    clientId: 'Iv1.custom',
    relay: DEFAULT_GITHUB_RELAY,
  });
});

test('saved overrides stay in storage and signed-in users keep their token', async () => {
  const name = `github-defaults-${randomUUID()}`;
  const db = await openDatabase(name);
  try {
    await saveGithubConfig(db, { clientId: 'Iv1.saved', relay: 'https://saved.example' });
    await saveGithubSession(db, { token: 'gho_keepme_1234567890', login: 'octocat' });
    const settings = await loadGithubSettings(db);
    assert.equal(settings.clientId, 'Iv1.saved');
    assert.equal(settings.relay, 'https://saved.example');
    assert.equal(settings.token, 'gho_keepme_1234567890');
    assert.deepEqual(resolveGithubConfig(settings), {
      clientId: 'Iv1.saved',
      relay: 'https://saved.example',
    });
  } finally {
    db.close();
    await deleteDatabase(name);
  }
});

test('empty saved config still resolves to defaults at use time', async () => {
  const name = `github-defaults-empty-${randomUUID()}`;
  const db = await openDatabase(name);
  try {
    await saveGithubConfig(db, { clientId: '', relay: '' });
    const settings = await loadGithubSettings(db);
    assert.equal(settings.clientId, '');
    assert.equal(settings.relay, '');
    assert.deepEqual(resolveGithubConfig(settings), {
      clientId: DEFAULT_GITHUB_CLIENT_ID,
      relay: DEFAULT_GITHUB_RELAY,
    });
  } finally {
    db.close();
    await deleteDatabase(name);
  }
});
