// Install-step helpers: standalone detection, platform hints, persist().

export function isStandaloneDisplay(globalObj = globalThis) {
  try {
    if (globalObj.matchMedia && globalObj.matchMedia('(display-mode: standalone)').matches) return true;
  } catch {
    // ignore
  }
  const nav = globalObj.navigator;
  return Boolean(nav && nav.standalone === true);
}

export function detectInstallPlatform(ua = '', { standalone = false } = {}) {
  const text = String(ua || '');
  const iOS = /iPhone|iPad|iPod/i.test(text) || ( /Macintosh/i.test(text) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(text);
  const firefox = /Firefox/i.test(text);
  const edge = /Edg\//i.test(text);
  const samsung = /SamsungBrowser/i.test(text);
  const chrome = /Chrome|CriOS|Chromium/i.test(text) && !edge && !samsung;
  const safari = /Safari/i.test(text) && !/Chrome|CriOS|Chromium|Edg\/|Firefox/i.test(text);

  let browser = 'other';
  if (firefox) browser = 'firefox';
  else if (edge) browser = 'edge';
  else if (samsung) browser = 'samsung';
  else if (chrome) browser = 'chrome';
  else if (safari) browser = 'safari';

  let kind = 'skip';
  if (standalone) kind = 'skip';
  else if (iOS) kind = 'ios';
  else if (android && (chrome || edge || samsung)) kind = 'android-prompt';
  else if (android && firefox) kind = 'firefox-android';
  else if (android) kind = 'android-manual';
  else kind = 'desktop';

  return {
    kind,
    browser,
    iOS,
    android,
    needsPersistNudge: iOS && !standalone,
    canBeforeInstallPrompt: kind === 'android-prompt',
  };
}

export function shouldShowInstallStep(platform) {
  return platform && platform.kind && platform.kind !== 'skip';
}

export async function requestPersistentStorage(storage = globalThis.navigator?.storage) {
  if (!storage || typeof storage.persist !== 'function') {
    return { supported: false, granted: false };
  }
  try {
    const granted = await storage.persist();
    return { supported: true, granted: Boolean(granted) };
  } catch {
    return { supported: true, granted: false };
  }
}

export function installCopy(platform) {
  if (!platform || platform.kind === 'skip') {
    return { title: 'You are set', body: '', action: null, stronger: false };
  }
  if (platform.kind === 'android-prompt') {
    return {
      title: 'Install Core Sample',
      body: 'Add it to your home screen for a full-screen app and quicker return.',
      action: 'install',
      stronger: false,
    };
  }
  if (platform.kind === 'ios') {
    const browserHint = platform.browser === 'safari'
      ? 'Tap Share, then Add to Home Screen.'
      : 'Tap Share (or the menu), then Add to Home Screen.';
    return {
      title: 'Add to Home Screen',
      body: platform.needsPersistNudge
        ? `${browserHint} Safari can clear site data after about 7 days without a visit. A Home Screen app keeps your notes.`
        : browserHint,
      action: null,
      stronger: platform.needsPersistNudge,
    };
  }
  if (platform.kind === 'firefox-android') {
    return {
      title: 'Install Core Sample',
      body: 'Open the Firefox menu, then Install or Add to Home screen.',
      action: null,
      stronger: false,
    };
  }
  if (platform.kind === 'android-manual') {
    return {
      title: 'Install Core Sample',
      body: 'Use your browser menu to Install app or Add to Home screen.',
      action: null,
      stronger: false,
    };
  }
  return {
    title: 'Install Core Sample',
    body: 'Your browser may offer Install app in its menu. You can also keep using it in this tab.',
    action: null,
    stronger: false,
  };
}
