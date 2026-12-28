import 'fake-indexeddb/auto';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  cleanRepoName,
  createRepository,
  filterRepositories,
  inferNotesRootFromTree,
  isEmptyVaultTree,
  listRepositories,
  pushVaultFiles,
} from '../app/js/github-api.js';
import { makeFile } from '../app/js/notes.js';
import { createFakeGithub, FAKE_TOKEN } from './helpers/fake-github.js';

test('cleanRepoName accepts simple names', () => {
  assert.equal(cleanRepoName('notes'), 'notes');
  assert.throws(() => cleanRepoName('has space'), /letters/);
});

test('inferNotesRootFromTree finds a nested Obsidian vault', () => {
  assert.equal(inferNotesRootFromTree({
    tree: [
      { path: 'docs/.obsidian/app.json', type: 'blob' },
      { path: 'docs/Welcome.md', type: 'blob' },
    ],
  }), 'docs');
  assert.equal(inferNotesRootFromTree({
    tree: [
      { path: '.obsidian/app.json', type: 'blob' },
      { path: 'Welcome.md', type: 'blob' },
    ],
  }), '');
});

test('filterRepositories searches name and description', () => {
  const repos = [
    { fullName: 'octocat/notes', description: 'daily' },
    { fullName: 'octocat/work', description: 'office vault' },
  ];
  assert.deepEqual(filterRepositories(repos, 'note').map((item) => item.fullName), ['octocat/notes']);
  assert.deepEqual(filterRepositories(repos, 'vault').map((item) => item.fullName), ['octocat/work']);
});

test('lists and creates repositories on the fake GitHub API', async () => {
  const box = await createFakeGithub({
    files: { 'Welcome.md': '# W\n' },
    extraRepos: [{ fullName: 'octocat/archive', files: { 'README.md': '# a\n' } }],
  });
  const listed = await listRepositories(box.fetchImpl, { token: FAKE_TOKEN });
  assert.ok(listed.some((item) => item.fullName === 'owner/sample-vault'));
  assert.ok(listed.some((item) => item.fullName === 'octocat/archive'));

  const created = await createRepository(box.fetchImpl, {
    token: FAKE_TOKEN,
    name: 'notes',
    privateRepo: true,
  });
  assert.equal(created.fullName, 'octocat/notes');
  assert.equal(created.private, true);

  await assert.rejects(
    () => createRepository(box.fetchImpl, { token: FAKE_TOKEN, name: 'notes' }),
    (error) => error.code === 'name-taken',
  );
});

test('pushVaultFiles uploads notes into a new private repo', async () => {
  const box = await createFakeGithub({ files: { 'README.md': '# seed\n' }, repo: 'octocat/empty' });
  // Replace the default fixture-style repo with an auto-inited empty notes repo.
  const created = await createRepository(box.fetchImpl, { token: FAKE_TOKEN, name: 'fresh-notes' });
  const files = [
    makeFile('Welcome.md', '# Welcome\n'),
    makeFile('Daily/Today.md', '# Today\n'),
  ];
  const result = await pushVaultFiles(box.fetchImpl, {
    token: FAKE_TOKEN,
    repo: created.fullName,
    branch: created.defaultBranch,
    root: '',
    files,
  });
  assert.equal(result.unchanged, false);
  assert.equal(result.written.length, 2);
  const again = await pushVaultFiles(box.fetchImpl, {
    token: FAKE_TOKEN,
    repo: created.fullName,
    branch: created.defaultBranch,
    root: '',
    files,
  });
  assert.equal(again.unchanged, true);
  const entry = box.repos.get(created.fullName);
  assert.equal(entry.git.textAt('Welcome.md'), '# Welcome\n');
  assert.equal(entry.git.textAt('Daily/Today.md'), '# Today\n');
});

test('isEmptyVaultTree treats readme-only repos as empty enough to fill', () => {
  assert.equal(isEmptyVaultTree({
    tree: [{ path: 'README.md', type: 'blob', sha: 'a' }],
  }), true);
  assert.equal(isEmptyVaultTree({
    tree: [
      { path: 'README.md', type: 'blob', sha: 'a' },
      { path: 'Welcome.md', type: 'blob', sha: 'b' },
    ],
  }), false);
  assert.equal(isEmptyVaultTree({
    tree: [{ path: 'image.png', type: 'blob', sha: 'b', size: 10 }],
  }), false);
  assert.equal(isEmptyVaultTree({ tree: [] }), true);
});
