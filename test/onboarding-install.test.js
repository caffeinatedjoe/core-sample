import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  detectInstallPlatform,
  installCopy,
  isStandaloneDisplay,
  shouldShowInstallStep,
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

test('iPhone Safari gets a persistence nudge', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    { standalone: false },
  );
  assert.equal(platform.kind, 'ios');
  assert.equal(platform.needsPersistNudge, true);
  const copy = installCopy(platform);
  assert.match(copy.body, /7 days/);
  assert.equal(copy.stronger, true);
});

test('Android Chrome can use beforeinstallprompt', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36',
    { standalone: false },
  );
  assert.equal(platform.kind, 'android-prompt');
  assert.equal(platform.canBeforeInstallPrompt, true);
  assert.equal(installCopy(platform).action, 'install');
});

test('Firefox on Android gets manual instructions', () => {
  const platform = detectInstallPlatform(
    'Mozilla/5.0 (Android 14; Mobile; rv:121.0) Gecko/121.0 Firefox/121.0',
    { standalone: false },
  );
  assert.equal(platform.kind, 'firefox-android');
  assert.match(installCopy(platform).body, /Firefox menu/);
});
