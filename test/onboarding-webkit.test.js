import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  note,
  openApp,
  seed,
  waitForBootSettled,
  waitForEditor,
  withPhone,
  BUILD,
} from './helpers/webkit-app.js';

test('webkit fresh profile shows first-run onboarding', { timeout: 90000 }, async (t) => {
  await withPhone(t, async ({ page, url, errors }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await waitForBootSettled(page);

    const state = await page.evaluate(() => {
      const sheet = document.getElementById('onboarding-sheet');
      return {
        open: Boolean(sheet && !sheet.hidden),
        heading: document.getElementById('onboarding-heading')?.textContent || '',
        editable: document.querySelector('#source .cm-content')?.getAttribute('contenteditable') === 'true',
      };
    });
    assert.equal(state.open, true);
    assert.equal(state.heading, 'Core Sample');
    assert.equal(state.editable, false);
    assert.deepEqual(errors, []);
  });
});

test('webkit profile with notes skips onboarding', { timeout: 90000 }, async (t) => {
  await withPhone(t, async ({ page, url, errors }) => {
    await openApp(page, url, [note('Daily.md', '# Daily\n')], 'Daily.md');

    const state = await page.evaluate(() => {
      const sheet = document.getElementById('onboarding-sheet');
      return {
        open: Boolean(sheet && !sheet.hidden),
        title: document.getElementById('note-title')?.textContent || '',
        editable: document.querySelector('#source .cm-content')?.getAttribute('contenteditable') === 'true',
      };
    });
    assert.equal(state.open, false);
    assert.match(state.title, /Daily/);
    assert.equal(state.editable, true);
    assert.deepEqual(errors, []);
  });
});

test('webkit seeded Welcome after first-run boot leaves onboarding closed', { timeout: 90000 }, async (t) => {
  await withPhone(t, async ({ page, url, errors }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await waitForBootSettled(page);
    await seed(page, [note('Welcome.md', '# Welcome\n')], 'Welcome.md');
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction((build) => document.getElementById('build-version')?.textContent === build, BUILD);
    await waitForEditor(page);

    const open = await page.evaluate(() => {
      const sheet = document.getElementById('onboarding-sheet');
      return Boolean(sheet && !sheet.hidden);
    });
    assert.equal(open, false);
    assert.deepEqual(errors, []);
  });
});
