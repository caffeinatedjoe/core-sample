// Install-step helpers: standalone detection, platform hints, persist().

const IN_APP_RE = /Instagram|FBAN|FBAV|FB_IAB|Line\/|Twitter|LinkedInApp|Snapchat|Pinterest|MicroMessenger|GSA\//i;

export function isStandaloneDisplay(globalObj = globalThis) {
  try {
    if (globalObj.matchMedia && globalObj.matchMedia('(display-mode: standalone)').matches) return true;
  } catch {
    // ignore
  }
  const nav = globalObj.navigator;
  return Boolean(nav && nav.standalone === true);
}

function safariVersion(ua) {
  const match = String(ua || '').match(/\bVersion\/(\d+)(?:\.(\d+))?/i);
  if (!match) return null;
  return { major: Number(match[1]), minor: Number(match[2] || 0) };
}

function classifyBrowser(ua) {
  const text = String(ua || '');
  const fxIOS = /FxiOS/i.test(text);
  const edgIOS = /EdgiOS/i.test(text);
  const firefox = fxIOS || (/Firefox/i.test(text) && !/Seamonkey/i.test(text));
  const edge = edgIOS || /Edg\//i.test(text);
  const samsung = /SamsungBrowser/i.test(text);
  const chrome = (/Chrome|CriOS|Chromium/i.test(text) && !edge && !samsung && !fxIOS);
  const safari = /Safari/i.test(text)
    && !/Chrome|CriOS|Chromium|Edg\/|EdgiOS|FxiOS|Firefox/i.test(text);
  const inApp = IN_APP_RE.test(text);

  let browser = 'other';
  if (inApp) browser = 'in-app';
  else if (firefox) browser = 'firefox';
  else if (edge) browser = 'edge';
  else if (samsung) browser = 'samsung';
  else if (chrome) browser = 'chrome';
  else if (safari) browser = 'safari';

  return { browser, firefox, edge, samsung, chrome, safari, inApp, fxIOS, edgIOS };
}

export function detectInstallPlatform(ua = '', { standalone = false } = {}) {
  const text = String(ua || '');
  const iPhone = /iPhone/i.test(text);
  const iPad = /iPad/i.test(text)
    || (/Macintosh/i.test(text) && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1);
  const iPod = /iPod/i.test(text);
  const iOS = iPhone || iPad || iPod;
  const android = /Android/i.test(text);
  const classed = classifyBrowser(text);
  const version = classed.safari ? safariVersion(text) : null;

  let kind = 'skip';
  if (standalone) kind = 'skip';
  else if (classed.inApp && iOS) kind = 'in-app';
  else if (iOS) kind = 'ios';
  else if (android && (classed.chrome || classed.edge || classed.samsung)) kind = 'android-prompt';
  else if (android && classed.firefox) kind = 'firefox-android';
  else if (android) kind = 'android-manual';
  else kind = 'desktop';

  const guide = resolveGuideVariant({
    kind,
    browser: classed.browser,
    iOS,
    iPhone,
    iPad,
    android,
    version,
  });

  return {
    kind,
    browser: classed.browser,
    iOS,
    iPhone,
    iPad,
    android,
    safariVersion: version,
    guide,
    needsPersistNudge: iOS && !standalone && kind !== 'in-app',
    canBeforeInstallPrompt: kind === 'android-prompt',
  };
}

function resolveGuideVariant({ kind, browser, iOS, iPhone, iPad, android, version }) {
  if (kind === 'skip') {
    return { id: 'skip', confidence: 'high', pointer: null, captions: [] };
  }
  if (kind === 'in-app') {
    return {
      id: 'in-app',
      confidence: 'high',
      pointer: null,
      captions: ['Open in Safari'],
    };
  }
  if (kind === 'android-prompt') {
    return {
      id: 'android-prompt',
      confidence: 'high',
      pointer: null,
      captions: ['Tap Install'],
    };
  }
  if (kind === 'firefox-android' || kind === 'android-manual') {
    return {
      id: kind === 'firefox-android' ? 'android-firefox' : 'android-menu',
      confidence: 'high',
      pointer: null,
      captions: ['Open the browser menu', 'Choose Install or Add to Home screen'],
    };
  }
  if (kind === 'desktop') {
    return {
      id: 'generic',
      confidence: 'low',
      pointer: null,
      captions: ['Find Install app in the browser menu'],
    };
  }
  if (iOS && browser === 'safari' && iPad) {
    return {
      id: 'ipad-safari',
      confidence: 'high',
      pointer: { side: 'top', align: 'end' },
      captions: ['Tap Share', 'Choose Add to Home Screen', 'Tap Add'],
    };
  }
  if (iOS && browser === 'safari' && (iPhone || !iPad)) {
    // iOS 26+ Safari defaults to Compact: Share lives under …, and layout
    // (Compact / Bottom / Top) is not detectable, so omit the real-screen pointer.
    const compactLikely = version && version.major >= 26;
    if (compactLikely) {
      return {
        id: 'iphone-safari-more',
        confidence: 'medium',
        pointer: null,
        captions: ['Tap …, then Share', 'Find Add to Home Screen', 'Tap Add'],
        hint: 'Already see Share? Tap it directly.',
      };
    }
    return {
      id: 'iphone-safari-share',
      confidence: 'high',
      pointer: { side: 'bottom', align: 'center' },
      captions: ['Tap Share', 'Choose Add to Home Screen', 'Tap Add'],
    };
  }
  if (iOS && browser === 'chrome') {
    return {
      id: 'iphone-chrome',
      confidence: 'high',
      pointer: { side: 'top', align: 'end' },
      captions: ['Tap Share', 'Choose Add to Home Screen', 'Tap Add'],
    };
  }
  // Firefox and Edge on iOS: sources disagree on the exact control, so stay generic.
  if (iOS && (browser === 'firefox' || browser === 'edge' || browser === 'other')) {
    return {
      id: 'generic-ios',
      confidence: 'low',
      pointer: null,
      captions: ['Find the Share button', 'Choose Add to Home Screen', 'Tap Add'],
    };
  }
  return {
    id: 'generic',
    confidence: 'low',
    pointer: null,
    captions: ['Find the Share button', 'Choose Add to Home Screen', 'Tap Add'],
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
  if (platform.kind === 'in-app') {
    return {
      title: 'Open in Safari',
      body: 'This in-app browser cannot add Core Sample to your Home Screen. Open this page in Safari, then come back here.',
      action: null,
      stronger: true,
    };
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
    return {
      title: 'Add to Home Screen',
      body: '',
      action: null,
      stronger: platform.needsPersistNudge,
    };
  }
  if (platform.kind === 'firefox-android') {
    return {
      title: 'Install Core Sample',
      body: '',
      action: null,
      stronger: false,
    };
  }
  if (platform.kind === 'android-manual') {
    return {
      title: 'Install Core Sample',
      body: '',
      action: null,
      stronger: false,
    };
  }
  return {
    title: 'Install Core Sample',
    body: '',
    action: null,
    stronger: false,
  };
}

export function storageWarning(platform) {
  if (!platform?.needsPersistNudge) return '';
  return 'Safari can clear site data after about 7 days without a visit. A Home Screen app keeps your notes.';
}
