import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  detectInstallPlatform,
  installCopy,
  isStandaloneDisplay,
  shouldShowInstallStep,
  storageWarning,
} from '../app/js/onboarding-install.js';

test('standalone skips the install step', () => {
  assert.equal(isStandaloneDisplay({
    matchMedia: () => ({ matches: true }),
    navigator: {},
  }), true);
  const platform = detectInstallPlatform('Mozilla/5.0 (iPhone)', { standalone: true });
  assert.equal(platform.kind, 'skip');
  assert.equal(shouldShowInstallStep(platform), false);
});

test('iPhone Safari gets a persistence nudge and share guide', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    { standalone: false },
  );
  assert.equal(platform.kind, 'ios');
  assert.equal(platform.browser, 'safari');
  assert.equal(platform.needsPersistNudge, true);
  assert.equal(platform.guide.id, 'iphone-safari-share');
  assert.equal(platform.guide.pointer.side, 'bottom');
  assert.match(storageWarning(platform), /7 days/);
  assert.equal(installCopy(platform).title, 'Add to Home Screen');
});

test('iPhone Safari Version 26 demos Compact More then Share, without a real pointer', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1',
    { standalone: false },
  );
  assert.equal(platform.guide.id, 'iphone-safari-more');
  assert.equal(platform.guide.captions[0], 'Tap …, then Share');
  assert.equal(platform.guide.captions[1], 'Find Add to Home Screen');
  assert.equal(platform.guide.pointer, null);
  assert.equal(platform.guide.confidence, 'medium');
  assert.match(platform.guide.hint, /Already see Share/);
});

test('iPad Safari points at the top-right Share control', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    { standalone: false },
  );
  assert.equal(platform.iPad, true);
  assert.equal(platform.guide.id, 'ipad-safari');
  assert.equal(platform.guide.pointer.side, 'top');
  assert.equal(platform.guide.pointer.align, 'end');
});

test('Chrome on iPhone points at Share beside the address bar', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0.6099.119 Mobile/15E148 Safari/604.1',
    { standalone: false },
  );
  assert.equal(platform.browser, 'chrome');
  assert.equal(platform.guide.id, 'iphone-chrome');
  assert.equal(platform.guide.confidence, 'high');
});

test('Firefox on iOS is detected via FxiOS and uses the generic guide', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) FxiOS/121.0 Mobile/15E148 Safari/605.1.15',
    { standalone: false },
  );
  assert.equal(platform.browser, 'firefox');
  assert.equal(platform.kind, 'ios');
  assert.equal(platform.guide.id, 'generic-ios');
  assert.equal(platform.guide.pointer, null);
  assert.match(platform.guide.captions[0], /Find the Share button/);
});

test('Edge on iOS is detected via EdgiOS and uses the generic guide', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) EdgiOS/120.0.2210.86 Version/17.0 Mobile/15E148 Safari/604.1',
    { standalone: false },
  );
  assert.equal(platform.browser, 'edge');
  assert.equal(platform.guide.id, 'generic-ios');
  assert.equal(platform.guide.pointer, null);
});

test('Instagram in-app browser asks the user to open Safari', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 302.0.0.0.0',
    { standalone: false },
  );
  assert.equal(platform.kind, 'in-app');
  assert.equal(platform.guide.id, 'in-app');
  assert.match(installCopy(platform).body, /Safari/);
});

test('Android Chrome can use beforeinstallprompt', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    { standalone: false },
  );
  assert.equal(platform.kind, 'android-prompt');
  assert.equal(platform.canBeforeInstallPrompt, true);
  assert.equal(platform.guide.id, 'android-prompt');
  assert.equal(installCopy(platform).action, 'install');
});

test('Firefox on Android gets a menu-based guide', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0',
    { standalone: false },
  );
  assert.equal(platform.kind, 'firefox-android');
  assert.equal(platform.guide.id, 'android-firefox');
  assert.match(platform.guide.captions[0], /menu/i);
});
