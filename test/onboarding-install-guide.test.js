import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  measureTargetOffset,
  tapSchedule,
  captionListHtml,
  installGuideMarkup,
} from '../app/js/onboarding-install-guide.js';

function rect(left, top, width, height) {
  return {
    left, top, width, height, right: left + width, bottom: top + height,
    x: left, y: top, toJSON() { return this; },
  };
}

test('measureTargetOffset uses target center relative to stage center', () => {
  const stage = { getBoundingClientRect: () => rect(100, 200, 200, 400) };
  const target = { getBoundingClientRect: () => rect(180, 360, 40, 40) };
  // Stage center 200,400; target center 200,380 → offset (0, -20)
  assert.deepEqual(measureTargetOffset(stage, target), { x: 0, y: -20 });
});

test('measureTargetOffset returns zeros when nodes are missing', () => {
  assert.deepEqual(measureTargetOffset(null, null), { x: 0, y: 0 });
});

test('iphone-safari-more tap schedule hits More, Share, View More, ATHS, Add', () => {
  const taps = tapSchedule('iphone-safari-more');
  assert.deepEqual(taps.map((t) => t.target), ['more', 'share-menu', 'view-more', 'ath', 'add']);
  assert.equal(taps[0].caption, 0);
  assert.equal(taps[2].caption, 1);
  assert.equal(taps[4].caption, 2);
});

test('classic share tap schedule is Share, ATHS, Add', () => {
  assert.deepEqual(tapSchedule('iphone-safari-share').map((t) => t.target), ['share', 'ath', 'add']);
});

test('caption list marks every step active when allActive', () => {
  const html = captionListHtml(['One', 'Two', 'Three'], { allActive: true, hint: 'Already see Share? Tap it directly.' });
  assert.equal((html.match(/is-active/g) || []).length, 3);
  assert.match(html, /Already see Share/);
});

test('install guide markup crops bottom for Compact More and omits in-phone arrow', () => {
  const html = installGuideMarkup({
    id: 'iphone-safari-more',
    captions: ['Tap …, then Share', 'Find Add to Home Screen', 'Tap Add'],
    hint: 'Already see Share? Tap it directly.',
    pointer: null,
    confidence: 'medium',
  });
  assert.match(html, /a2hs-crop-bottom/);
  assert.match(html, /a2hs-frame/);
  assert.match(html, /data-target="more"/);
  assert.match(html, /data-target="view-more"/);
  assert.match(html, /View More/);
  assert.match(html, /a2hs-note-task/);
  assert.equal(html.includes('a2hs-real-pointer'), false);
  assert.equal(html.includes('a2hs-edge-pointer'), false);
});

test('install guide copy includes the storage note on the same left edge', () => {
  const html = captionListHtml(['Tap Share'], {
    hint: 'Already see Share? Tap it directly.',
    storageNote: 'Safari can clear site data after about 7 days without a visit.',
  });
  assert.match(html, /a2hs-copy/);
  assert.match(html, /Already see Share/);
  assert.match(html, /onboard-storage-warn/);
  assert.match(html, /Safari can clear site data/);
});

test('reduced-motion markup activates every caption', () => {
  const html = installGuideMarkup({
    id: 'iphone-safari-share',
    captions: ['Tap Share', 'Choose Add to Home Screen', 'Tap Add'],
    pointer: { side: 'bottom', align: 'center' },
    confidence: 'high',
  }, { reduced: true });
  assert.match(html, /is-static/);
  assert.equal((html.match(/is-active/g) || []).length, 3);
});
