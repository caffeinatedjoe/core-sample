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

async function reachInstallStep(page) {
  await page.getByRole('button', { name: 'Get started' }).click();
  await page.getByRole('button', { name: 'Nowhere yet' }).click();
  await page.getByRole('button', { name: 'On this device only' }).click();
  await page.waitForFunction(() => {
    const heading = document.getElementById('onboarding-heading')?.textContent || '';
    return heading === 'Add to Home Screen' || heading === 'Install Core Sample' || heading === 'Open in Safari';
  });
}

function measureInstallFit(page) {
  return page.evaluate(() => {
    const sheet = document.getElementById('onboarding-sheet');
    const card = sheet?.querySelector('.sheet-card');
    const body = sheet?.querySelector('.onboard-body');
    const guide = sheet?.querySelector('.a2hs-guide');
    const steps = sheet?.querySelector('.a2hs-steps');
    if (!card || !body) return { ok: false };
    return {
      ok: true,
      bodyScroll: body.scrollHeight > body.clientHeight + 1,
      cardScroll: card.scrollHeight > card.clientHeight + 1,
      hasGuide: Boolean(guide),
      stepCount: steps ? steps.querySelectorAll('.a2hs-step').length : 0,
      guideHidden: guide?.getAttribute('aria-hidden') === 'true',
      static: guide?.classList.contains('is-static') === true,
    };
  });
}

test('webkit install step renders the A2HS guide on iPhone without scrolling', { timeout: 90000 }, async (t) => {
  await withPhone(t, async ({ page, url, errors }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await waitForBootSettled(page);
    await reachInstallStep(page);

    const fit = await measureInstallFit(page);
    assert.equal(fit.ok, true);
    assert.equal(fit.hasGuide, true);
    assert.equal(fit.guideHidden, true);
    assert.ok(fit.stepCount >= 1);
    assert.equal(fit.bodyScroll, false);
    assert.equal(fit.cardScroll, false);
    assert.deepEqual(errors, []);
  });
});

test('webkit install step fits a compact 375x667 viewport', { timeout: 90000 }, async (t) => {
  await withPhone(t, async ({ page, url, errors }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await waitForBootSettled(page);
    await reachInstallStep(page);

    const fit = await measureInstallFit(page);
    assert.equal(fit.bodyScroll, false);
    assert.equal(fit.cardScroll, false);
    assert.deepEqual(errors, []);
  }, { viewport: { width: 375, height: 667 } });
});

test('webkit install step shows the static guide under reduced motion', { timeout: 90000 }, async (t) => {
  await withPhone(t, async ({ page, context, url, errors }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await waitForBootSettled(page);
    await reachInstallStep(page);

    const fit = await measureInstallFit(page);
    assert.equal(fit.static, true);
    assert.equal(fit.hasGuide, true);
    const state = await page.evaluate(() => {
      const steps = [...document.querySelectorAll('.a2hs-step')];
      const glow = document.querySelector('.a2hs-ath-glow');
      const confirm = document.querySelector('.a2hs-sheet-confirm');
      const list = document.querySelector('.a2hs-sheet-list');
      return {
        active: steps.filter((s) => s.classList.contains('is-active')).length,
        total: steps.length,
        sheetUp: document.querySelector('.a2hs-sheet')?.style.transform.includes('0%') ?? false,
        athHighlighted: Boolean(glow && getComputedStyle(glow).opacity !== '0'),
        listVisible: list ? getComputedStyle(list).opacity !== '0' : false,
        confirmHidden: confirm ? getComputedStyle(confirm).opacity === '0' : true,
      };
    });
    assert.equal(state.active, state.total);
    assert.ok(state.total >= 3);
    assert.equal(state.sheetUp, true);
    assert.equal(state.listVisible, true);
    assert.equal(state.confirmHidden, true);
    assert.deepEqual(errors, []);
    void context;
  });
});

test('webkit install guide finger lands on each measured tap target', { timeout: 90000 }, async (t) => {
  await withPhone(t, async ({ page, url, errors }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await waitForBootSettled(page);
    await reachInstallStep(page);
    // A repaint of the install step remounts the guide, and a fresh guide has no
    // measured taps until its double rAF. Read the current guide until it has them.
    const misses = await page.evaluate(async () => {
      let guide = window.__a2hsGuide;
      let taps = guide?.tapCenters?.() || [];
      for (let i = 0; i < 100 && taps.length < 3; i += 1) {
        await new Promise((resolve) => setTimeout(resolve, 50));
        guide = window.__a2hsGuide;
        taps = guide?.tapCenters?.() || [];
      }
      const bad = [];
      for (const tap of taps) {
        const finger = guide.fingerCenterAt(tap.at);
        if (!finger) {
          bad.push({ target: tap.target, reason: 'no-finger' });
          continue;
        }
        const dx = Math.abs(finger.x - tap.x);
        const dy = Math.abs(finger.y - tap.y);
        if (dx > 2 || dy > 2) {
          bad.push({ target: tap.target, dx, dy, finger, expected: { x: tap.x, y: tap.y } });
        }
      }
      return { bad, count: taps.length };
    });
    assert.ok(misses.count >= 3, `expected taps, got ${misses.count}`);
    assert.deepEqual(misses.bad, []);
    assert.deepEqual(errors, []);
  });
});

test('webkit install guide visible chrome is unclipped and the icon grid is centred', { timeout: 90000 }, async (t) => {
  await withPhone(t, async ({ page, url, errors }) => {
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await waitForBootSettled(page);
    await reachInstallStep(page);
    await page.waitForTimeout(120);
    await page.waitForFunction(() => Boolean(window.__a2hsGuide?.plan?.taps?.length));

    const result = await page.evaluate(() => {
      const guide = window.__a2hsGuide;
      const phone = document.querySelector('.a2hs-phone');
      const screen = document.querySelector('.a2hs-screen');
      if (!phone || !screen || !guide?.plan) return { ok: false, reason: 'missing' };

      const phoneRect = phone.getBoundingClientRect();
      const screenRect = screen.getBoundingClientRect();
      const clip = {
        left: Math.max(phoneRect.left, screenRect.left),
        right: Math.min(phoneRect.right, screenRect.right),
        top: Math.max(phoneRect.top, screenRect.top),
        bottom: Math.min(phoneRect.bottom, screenRect.bottom),
      };
      clip.width = clip.right - clip.left;
      clip.height = clip.bottom - clip.top;
      const radius = parseFloat(getComputedStyle(screen).borderRadius) || 0;

      const boxOf = (el) => {
        const b = el.getBoundingClientRect();
        return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height };
      };

      const contains = (rect, rad, box) => {
        const r = Math.max(0, Math.min(rad, rect.width / 2, rect.height / 2));
        const pts = [
          [box.left, box.top], [box.right, box.top],
          [box.left, box.bottom], [box.right, box.bottom],
        ];
        const slop = 1;
        return pts.every(([x, y]) => {
          if (x < rect.left - slop || x > rect.right + slop || y < rect.top - slop || y > rect.bottom + slop) {
            return false;
          }
          const inLeft = x < rect.left + r;
          const inRight = x > rect.right - r;
          const inTop = y < rect.top + r;
          const inBottom = y > rect.bottom + r;
          if ((inLeft || inRight) && (inTop || inBottom)) {
            const cx = inLeft ? rect.left + r : rect.right - r;
            const cy = inTop ? rect.top + r : rect.bottom + r;
            const dx = x - cx;
            const dy = y - cy;
            return (dx * dx + dy * dy) <= (r + slop) * (r + slop);
          }
          return true;
        });
      };

      const clipped = [];
      const check = (el, label) => {
        if (!el) return;
        const box = boxOf(el);
        if (box.width < 2 || box.height < 2) return;
        if (!contains(clip, radius, box)) clipped.push({ label, box, clip, radius });
      };

      guide.scrub(80);
      check(document.querySelector('.a2hs-note-title'), 'note-title');
      check(document.querySelector('.a2hs-note-task'), 'note-task');
      check(document.querySelector('.a2hs-compact-bar'), 'compact-bar');
      check(document.querySelector('.a2hs-home-indicator'), 'home-indicator');
      check(document.querySelector('.a2hs-share-target'), 'share-target');

      for (const tap of guide.tapCenters()) {
        guide.fingerCenterAt(tap.at);
        const el = document.querySelector(`[data-target="${tap.target}"]`);
        check(el, `tap-${tap.target}`);
      }

      const addTap = guide.plan.taps.find((t) => t.target === 'add');
      const duration = guide.plan.duration;
      const addAt = (addTap?.at || 4800) / duration;
      const homeAt = Math.min(0.82, addAt + 0.12);
      guide.scrub(homeAt * duration + 0.14 * duration);

      const icons = [...document.querySelectorAll('.a2hs-home-slot > i')];
      icons.forEach((el, i) => check(el, `grid-icon-${i}`));
      const dock = [...document.querySelectorAll('.a2hs-dock span')];
      dock.forEach((el, i) => check(el, `dock-icon-${i}`));
      check(document.querySelector('.a2hs-home-app img'), 'home-app');

      const firstRow = icons.slice(0, 4).map((el) => el.getBoundingClientRect());
      let gridMargins = null;
      if (firstRow.length === 4) {
        const left = firstRow[0].left - clip.left;
        const right = clip.right - firstRow[3].right;
        gridMargins = { left, right, diff: Math.abs(left - right) };
      }

      return { ok: true, clipped, gridMargins };
    });

    assert.equal(result.ok, true);
    assert.deepEqual(result.clipped, []);
    assert.ok(result.gridMargins, 'expected a 4-column grid');
    assert.ok(result.gridMargins.diff <= 1, `grid side margins ${JSON.stringify(result.gridMargins)}`);
    assert.deepEqual(errors, []);
  });
});
