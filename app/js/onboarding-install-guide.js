// Animated Add to Home Screen guide. One timeline drives motion and captions.
// Decorative only (aria-hidden). Captions are a real ordered list outside.

const ICON_SRC = 'icons/icon-v41-180.png';
const LOOP_MS = 8200;
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_SPRING = 'cubic-bezier(0.22, 1.15, 0.36, 1)';
const EASE_SOFT = 'cubic-bezier(0.22, 1, 0.36, 1)';
const PRESS_SCALE = 0.85;

function prefersReducedMotion(view = globalThis) {
  try {
    return Boolean(view.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
  } catch {
    return false;
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function shareGlyph() {
  return `<svg class="a2hs-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"
      d="M12 15V4.5M8.2 8 12 4.2 15.8 8M6.5 11.5v6A2 2 0 0 0 8.5 19.5h7a2 2 0 0 0 2-2v-6"/>
  </svg>`;
}

function moreGlyph() {
  return `<svg class="a2hs-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="5.5" cy="12" r="1.6" fill="currentColor"/>
    <circle cx="12" cy="12" r="1.6" fill="currentColor"/>
    <circle cx="18.5" cy="12" r="1.6" fill="currentColor"/>
  </svg>`;
}

function plusHomeGlyph() {
  return `<svg class="a2hs-row-icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="3.5" y="3.5" width="17" height="17" rx="4.5" fill="none" stroke="currentColor" stroke-width="1.75"/>
    <path d="M12 8v8M8 12h8" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
  </svg>`;
}

function menuGlyph() {
  return `<svg class="a2hs-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" d="M5 8h14M5 12h14M5 16h14"/>
  </svg>`;
}

function isTopCrop(variant) {
  return variant === 'iphone-chrome' || variant === 'ipad-safari';
}

function isBottomToolbar(variant) {
  return variant === 'iphone-safari-share' || variant === 'iphone-safari-more'
    || variant === 'android-prompt' || variant === 'android-firefox' || variant === 'android-menu';
}

function chromePage(variant) {
  const topShare = isTopCrop(variant);
  const showMore = variant === 'iphone-safari-more';
  const bottomShare = variant === 'iphone-safari-share';
  const android = variant === 'android-prompt' || variant === 'android-firefox' || variant === 'android-menu';

  // Compact (iOS 26 default): floating address bar sits at the bottom with … on the right.
  const chromeTop = topShare
    ? `<div class="a2hs-chrome a2hs-chrome-top">
        <span class="a2hs-pill"></span>
        <span class="a2hs-tool a2hs-share-target" data-target="share">${shareGlyph()}</span>
      </div>`
    : `<div class="a2hs-chrome a2hs-chrome-top">
        <span class="a2hs-pill"></span>
      </div>`;

  let chromeBottom = '';
  if (showMore) {
    chromeBottom = `<div class="a2hs-chrome a2hs-chrome-bottom a2hs-compact-bar">
      <span class="a2hs-pill"></span>
      <span class="a2hs-tool a2hs-more-target" data-target="more">${moreGlyph()}</span>
    </div>
    <div class="a2hs-home-indicator" aria-hidden="true"></div>`;
  } else if (bottomShare) {
    chromeBottom = `<div class="a2hs-chrome a2hs-chrome-bottom">
      <span class="a2hs-tool muted" aria-hidden="true"></span>
      <span class="a2hs-tool a2hs-share-target" data-target="share">${shareGlyph()}</span>
      <span class="a2hs-tool muted" aria-hidden="true"></span>
    </div>
    <div class="a2hs-home-indicator" aria-hidden="true"></div>`;
  } else if (android) {
    chromeBottom = `<div class="a2hs-chrome a2hs-chrome-bottom">
      <span class="a2hs-tool muted" aria-hidden="true"></span>
      <span class="a2hs-tool a2hs-menu-target" data-target="menu">${menuGlyph()}</span>
    </div>`;
  } else if (topShare) {
    chromeBottom = `<div class="a2hs-home-indicator" aria-hidden="true"></div>`;
  } else {
    chromeBottom = `<div class="a2hs-chrome a2hs-chrome-bottom">
      <span class="a2hs-tool muted"></span>
      <span class="a2hs-tool muted"></span>
      <span class="a2hs-tool muted"></span>
    </div>`;
  }

  return `${chromeTop}
    <div class="a2hs-page">
      <div class="a2hs-note-title"></div>
      <div class="a2hs-note-line"></div>
      <div class="a2hs-note-line short"></div>
      <div class="a2hs-note-check"></div>
      <div class="a2hs-note-line mid"></div>
      <div class="a2hs-note-line"></div>
      <div class="a2hs-note-line short"></div>
      <div class="a2hs-note-check"></div>
      <div class="a2hs-note-line"></div>
    </div>
    ${chromeBottom}
    ${showMore ? `<div class="a2hs-more-menu" data-phase="more-menu" hidden>
      <div class="a2hs-more-menu-row quiet"><span></span></div>
      <div class="a2hs-more-menu-row a2hs-share-menu-target" data-target="share-menu">
        ${shareGlyph()}
        <span>Share</span>
      </div>
      <div class="a2hs-more-menu-row quiet"><span></span></div>
    </div>` : ''}`;
}

function sheetMarkup(variant) {
  if (variant === 'android-prompt') {
    return `<div class="a2hs-sheet a2hs-android-sheet" data-phase="sheet">
      <div class="a2hs-panel a2hs-android-card">
        <img class="a2hs-android-icon" src="${ICON_SRC}" alt="" width="40" height="40" decoding="async">
        <div class="a2hs-android-copy">
          <span class="a2hs-android-name">Core Sample</span>
          <span class="a2hs-android-host">joecoffey.me</span>
        </div>
        <button type="button" class="a2hs-android-install" data-target="add" tabindex="-1">Install</button>
      </div>
    </div>`;
  }
  if (variant === 'android-firefox' || variant === 'android-menu') {
    return `<div class="a2hs-sheet a2hs-menu-sheet" data-phase="sheet">
      <div class="a2hs-panel a2hs-menu-card">
        <div class="a2hs-menu-row quiet"><span></span></div>
        <div class="a2hs-menu-row quiet"><span></span></div>
        <div class="a2hs-menu-row a2hs-ath-row" data-target="ath">
          <span>Add to Home screen</span>
          ${plusHomeGlyph()}
        </div>
        <div class="a2hs-menu-row quiet"><span></span></div>
      </div>
    </div>`;
  }

  // iOS 26 share sheets often hide ATHS behind View More / a longer list.
  // Show both so the tap lands on ATHS whether the visitor scrolled or expanded.
  const needsViewMore = variant === 'iphone-safari-more';
  const sheetRows = needsViewMore
    ? `<div class="a2hs-sheet-row quiet"><span></span><span class="a2hs-sheet-chev"></span></div>
            <div class="a2hs-sheet-row quiet"><span></span><span class="a2hs-sheet-chev"></span></div>
            <div class="a2hs-sheet-row a2hs-view-more" data-target="view-more">
              <span>View More</span>
              <span class="a2hs-sheet-chev"></span>
            </div>
            <div class="a2hs-sheet-row a2hs-ath-row" data-target="ath">
              <span>Add to Home Screen</span>
              ${plusHomeGlyph()}
            </div>`
    : `<div class="a2hs-sheet-row quiet"><span></span><span class="a2hs-sheet-chev"></span></div>
            <div class="a2hs-sheet-row a2hs-ath-row" data-target="ath">
              <span>Add to Home Screen</span>
              ${plusHomeGlyph()}
            </div>
            <div class="a2hs-sheet-row quiet"><span></span><span class="a2hs-sheet-chev"></span></div>`;

  return `<div class="a2hs-sheet" data-phase="sheet">
    <div class="a2hs-panel">
      <div class="a2hs-sheet-handle"></div>
      <div class="a2hs-sheet-stage">
        <div class="a2hs-sheet-list" data-phase="sheet-list">
          <div class="a2hs-sheet-apphead">
            <img src="${ICON_SRC}" alt="" width="28" height="28" decoding="async">
            <div>
              <div class="a2hs-sheet-appname">Core Sample</div>
              <div class="a2hs-sheet-domain">joecoffey.me</div>
            </div>
          </div>
          <div class="a2hs-sheet-group">
            ${sheetRows}
          </div>
        </div>
        <div class="a2hs-sheet-confirm" data-phase="sheet-confirm">
          <div class="a2hs-confirm-bar">
            <span class="a2hs-confirm-title">Add to Home Screen</span>
            <button type="button" class="a2hs-confirm-add" data-target="add" tabindex="-1">Add</button>
          </div>
          <div class="a2hs-confirm-body">
            <img class="a2hs-confirm-icon" src="${ICON_SRC}" alt="" width="44" height="44" decoding="async">
            <div class="a2hs-confirm-name">Core Sample</div>
          </div>
        </div>
      </div>
    </div>
  </div>`;
}

function homeMarkup() {
  // Keep the landed icon on the lower grid row so a bottom-cropped phone still shows it.
  return `<div class="a2hs-home" data-phase="home">
    <div class="a2hs-home-grid">
      <span class="a2hs-home-slot"><i></i></span>
      <span class="a2hs-home-slot"><i></i></span>
      <span class="a2hs-home-slot"><i></i></span>
      <span class="a2hs-home-slot"><i></i></span>
      <span class="a2hs-home-slot"><i></i></span>
      <span class="a2hs-home-slot empty">
        <span class="a2hs-home-app" data-target="home-icon">
          <img src="${ICON_SRC}" alt="" width="40" height="40" decoding="async">
          <em>Core Sample</em>
        </span>
      </span>
      <span class="a2hs-home-slot"><i></i></span>
      <span class="a2hs-home-slot"><i></i></span>
    </div>
    <div class="a2hs-dock">
      <span></span><span></span><span></span><span></span>
    </div>
  </div>`;
}

function realPointerMarkup(pointer) {
  if (!pointer || pointer.omit) return '';
  const side = pointer.side === 'top' ? 'top' : 'bottom';
  const align = pointer.align === 'end' ? 'end' : pointer.align === 'start' ? 'start' : 'center';
  return `<div class="a2hs-real-pointer a2hs-real-${side} a2hs-real-${align}" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="18" height="18" focusable="false">
      <path fill="currentColor" d="M12 4.5 18.5 13h-4v6.5h-5V13h-4z"/>
    </svg>
  </div>`;
}

function phoneChrome(variant) {
  const crop = isTopCrop(variant) ? 'top' : 'bottom';
  if (variant === 'in-app') {
    return `<div class="a2hs-phone a2hs-crop-${crop}" data-variant="${escapeHtml(variant)}">
      <div class="a2hs-bezel">
        <div class="a2hs-screen">
          <div class="a2hs-page a2hs-page-alone">
            <div class="a2hs-note-title"></div>
            <div class="a2hs-note-line"></div>
            <div class="a2hs-note-line short"></div>
          </div>
          <div class="a2hs-inapp-banner">Open in Safari</div>
        </div>
      </div>
    </div>`;
  }
  if (variant === 'generic' || variant === 'generic-ios') {
    return `<div class="a2hs-phone a2hs-crop-${crop}" data-variant="${escapeHtml(variant)}">
      <div class="a2hs-bezel">
        <div class="a2hs-screen">
          ${chromePage('generic')}
          <div class="a2hs-generic-hint">Share</div>
        </div>
      </div>
    </div>`;
  }
  return `<div class="a2hs-phone a2hs-crop-${crop}" data-variant="${escapeHtml(variant)}">
    <div class="a2hs-bezel">
      <div class="a2hs-screen">
        <div class="a2hs-safari" data-phase="safari">${chromePage(variant)}</div>
        <div class="a2hs-dim" data-phase="dim"></div>
        ${sheetMarkup(variant)}
        ${homeMarkup()}
        <span class="a2hs-finger" data-phase="finger"><span class="a2hs-dot"></span></span>
      </div>
    </div>
  </div>`;
}

export function captionListHtml(captions, { activeIndex = 0, hint = '', allActive = false } = {}) {
  const items = (captions || []).map((text, index) => {
    const active = allActive || index === activeIndex ? ' is-active' : '';
    return `<li class="a2hs-step${active}">${escapeHtml(text)}</li>`;
  }).join('');
  const hintHtml = hint
    ? `<p class="a2hs-hint">${escapeHtml(hint)}</p>`
    : '';
  return `<div class="a2hs-copy">
    <ol class="a2hs-steps">${items}</ol>
    ${hintHtml}
  </div>`;
}

export function installGuideMarkup(guide, { reduced = false } = {}) {
  const variant = guide?.id || 'generic';
  const captions = guide?.captions || [];
  const hint = guide?.hint || '';
  const showPointer = guide?.confidence === 'high' && guide?.pointer;
  const staticClass = reduced ? ' is-static' : '';
  const crop = isTopCrop(variant) ? 'top' : 'bottom';
  return `<div class="a2hs-install-stack">
    <div class="a2hs-guide${staticClass} a2hs-crop-${crop}" data-variant="${escapeHtml(variant)}" aria-hidden="true">
      ${phoneChrome(variant)}
    </div>
    ${captionListHtml(captions, { activeIndex: reduced ? -1 : 0, hint, allActive: reduced })}
  </div>
  ${showPointer ? realPointerMarkup(guide.pointer) : ''}`;
}

/** Offset from stage center to target center, in CSS pixels. */
export function measureTargetOffset(stage, target) {
  if (!stage || !target || typeof stage.getBoundingClientRect !== 'function') {
    return { x: 0, y: 0 };
  }
  const s = stage.getBoundingClientRect();
  const t = target.getBoundingClientRect();
  return {
    x: (t.left + t.width / 2) - (s.left + s.width / 2),
    y: (t.top + t.height / 2) - (s.top + s.height / 2),
  };
}

export function tapSchedule(variant) {
  if (variant === 'iphone-safari-more') {
    return [
      { at: 900, target: 'more', caption: 0 },
      { at: 2100, target: 'share-menu', caption: 0 },
      { at: 3600, target: 'view-more', caption: 1 },
      { at: 4600, target: 'ath', caption: 1 },
      { at: 5800, target: 'add', caption: 2 },
    ];
  }
  if (variant === 'android-prompt') {
    return [
      { at: 1400, target: 'add', caption: 0 },
    ];
  }
  if (variant === 'android-firefox' || variant === 'android-menu') {
    return [
      { at: 1200, target: 'menu', caption: 0 },
      { at: 3000, target: 'ath', caption: 1 },
    ];
  }
  // Classic share (and top-share variants).
  return [
    { at: 1100, target: 'share', caption: 0 },
    { at: 3200, target: 'ath', caption: 1 },
    { at: 4800, target: 'add', caption: 2 },
  ];
}

function setCaptionActive(root, index) {
  const items = root.querySelectorAll('.a2hs-step');
  items.forEach((item, i) => {
    item.classList.toggle('is-active', i === index);
  });
}

function clearAnims(anims) {
  while (anims.length) {
    const anim = anims.pop();
    try { anim.cancel(); } catch { /* ignore */ }
  }
}

function normalizeKeyframeOffsets(keyframes) {
  let prev = -1;
  return keyframes.map((frame) => {
    let offset = frame.offset;
    if (typeof offset !== 'number' || Number.isNaN(offset)) offset = prev < 0 ? 0 : Math.min(1, prev + 0.001);
    offset = Math.max(0, Math.min(1, offset));
    if (offset <= prev) offset = Math.min(1, prev + 0.001);
    prev = offset;
    return { ...frame, offset };
  });
}

function animate(el, keyframes, options, bag) {
  if (!el || typeof el.animate !== 'function') return null;
  try {
    const anim = el.animate(normalizeKeyframeOffsets(keyframes), {
      ...options,
      easing: options.easing || 'linear',
      iterations: options.iterations ?? 1e9,
    });
    bag.push(anim);
    return anim;
  } catch {
    return null;
  }
}

function resolveTarget(root, name) {
  if (name === 'share') return root.querySelector('[data-target="share"]');
  if (name === 'share-menu') return root.querySelector('[data-target="share-menu"]');
  if (name === 'more') return root.querySelector('[data-target="more"]');
  if (name === 'menu') return root.querySelector('[data-target="menu"]');
  if (name === 'view-more') return root.querySelector('[data-target="view-more"]');
  if (name === 'ath') return root.querySelector('[data-target="ath"]');
  if (name === 'add') return root.querySelector('[data-target="add"]');
  return null;
}

/** Pose overlay chrome so getBoundingClientRect matches the beat being tapped. */
function poseForMeasure(root, targetName) {
  const sheet = root.querySelector('.a2hs-sheet');
  const list = root.querySelector('.a2hs-sheet-list');
  const confirm = root.querySelector('.a2hs-sheet-confirm');
  const moreMenu = root.querySelector('.a2hs-more-menu');
  const restore = [];

  const setTemp = (el, props) => {
    if (!el) return;
    const prev = {};
    for (const [key, value] of Object.entries(props)) {
      prev[key] = el.style[key];
      el.style[key] = value;
    }
    restore.push(() => {
      for (const [key, value] of Object.entries(prev)) el.style[key] = value;
    });
  };

  if (targetName === 'share-menu' || targetName === 'more') {
    if (moreMenu) moreMenu.hidden = false;
    setTemp(moreMenu, { opacity: '1', transform: 'none' });
  }
  if (targetName === 'view-more' || targetName === 'ath' || targetName === 'add' || targetName === 'menu') {
    setTemp(sheet, { transform: 'translateY(0%)' });
  }
  if (targetName === 'add') {
    setTemp(list, { opacity: '0', transform: 'translateX(-30%)' });
    setTemp(confirm, { opacity: '1', transform: 'translateX(0%)' });
  } else if (targetName === 'view-more' || targetName === 'ath') {
    setTemp(list, { opacity: '1', transform: 'translateX(0%)' });
    setTemp(confirm, { opacity: '0', transform: 'translateX(40%)' });
  }

  return () => {
    while (restore.length) restore.pop()();
  };
}

/** Measure each tap with overlays posed; returns taps annotated with {offset}. */
export function measureTapTargets(stage, root, taps) {
  return (taps || []).map((tap) => {
    const undo = poseForMeasure(root, tap.target);
    const el = resolveTarget(root, tap.target);
    void stage?.getBoundingClientRect?.();
    if (el) void el.getBoundingClientRect();
    const offset = measureTargetOffset(stage, el);
    undo();
    return { ...tap, offset };
  });
}

function buildFingerKeyframes(measuredTaps, duration) {
  const frames = [{ opacity: 0, transform: 'translate(0px, 0px)', offset: 0 }];
  let last = 0;
  for (const tap of measuredTaps) {
    const x = tap.offset?.x || 0;
    const y = tap.offset?.y || 0;
    const arrive = Math.max(0, (tap.at - 350) / duration);
    const press = tap.at / duration;
    const release = Math.min(1, (tap.at + 180) / duration);
    const fade = Math.min(1, (tap.at + 420) / duration);
    if (arrive > last) {
      frames.push({ opacity: 0, transform: `translate(${x}px, ${y}px)`, offset: arrive, easing: EASE_OUT });
    }
    const prePress = Math.max(last + 0.001, press - 0.01);
    frames.push({ opacity: 1, transform: `translate(${x}px, ${y}px)`, offset: prePress });
    frames.push({ opacity: 1, transform: `translate(${x}px, ${y}px)`, offset: press });
    frames.push({ opacity: 1, transform: `translate(${x}px, ${y}px)`, offset: release, easing: EASE_SOFT });
    frames.push({ opacity: 0, transform: `translate(${x}px, ${y}px)`, offset: fade });
    last = fade;
  }
  frames.push({ opacity: 0, transform: 'translate(0px, 0px)', offset: 1 });
  return normalizeKeyframeOffsets(frames);
}

function buildDotPressKeyframes(taps, duration) {
  const frames = [{ transform: 'scale(1)', offset: 0 }];
  for (const tap of taps) {
    const press = tap.at / duration;
    const mid = Math.min(1, (tap.at + 90) / duration);
    const up = Math.min(1, (tap.at + 180) / duration);
    frames.push({ transform: 'scale(1)', offset: Math.max(0, press - 0.001), easing: EASE_OUT });
    frames.push({ transform: `scale(${PRESS_SCALE})`, offset: mid, easing: EASE_OUT });
    frames.push({ transform: 'scale(1)', offset: up });
  }
  frames.push({ transform: 'scale(1)', offset: 1 });
  let prev = -1;
  return frames.map((frame) => {
    let offset = frame.offset;
    if (offset <= prev) offset = Math.min(1, prev + 0.001);
    prev = offset;
    return { ...frame, offset };
  });
}

function timelineFor(variant, stage, root) {
  const schedule = tapSchedule(variant);
  const taps = measureTapTargets(stage, root, schedule);
  const duration = variant === 'android-prompt' ? 5600
    : (variant === 'android-firefox' || variant === 'android-menu') ? 6400
      : LOOP_MS;
  const moreFirst = variant === 'iphone-safari-more';
  const sheetRiseAt = moreFirst ? 0.28 : 0.22;
  const athAt = (taps.find((t) => t.target === 'ath')?.at || 3200) / duration;
  const addAt = (taps.find((t) => t.target === 'add')?.at || 4800) / duration;
  // Confirm replaces the sheet list right after ATHS; Add is tapped on that confirm.
  const confirmAt = Math.min(addAt - 0.08, athAt + 0.05);
  const homeAt = Math.min(0.82, addAt + 0.12);

  return {
    duration,
    taps,
    captions: taps.reduce((marks, tap) => {
      if (!marks.length || marks[marks.length - 1].index !== tap.caption) {
        marks.push({ at: tap.at - 200, index: tap.caption });
      }
      return marks;
    }, [{ at: 0, index: 0 }]),
    build(bag) {
      const finger = root.querySelector('.a2hs-finger');
      const dot = root.querySelector('.a2hs-dot');
      const sheet = root.querySelector('.a2hs-sheet');
      const list = root.querySelector('.a2hs-sheet-list');
      const confirm = root.querySelector('.a2hs-sheet-confirm');
      const ath = root.querySelector('.a2hs-ath-row');
      const add = root.querySelector('.a2hs-confirm-add, .a2hs-android-install');
      const share = root.querySelector('.a2hs-share-target');
      const more = root.querySelector('.a2hs-more-target');
      const moreMenu = root.querySelector('.a2hs-more-menu');
      const home = root.querySelector('.a2hs-home');
      const homeApp = root.querySelector('.a2hs-home-app');
      const safari = root.querySelector('.a2hs-safari');
      const dim = root.querySelector('.a2hs-dim');

      if (moreMenu) moreMenu.hidden = false;

      animate(finger, buildFingerKeyframes(taps, duration), { duration, fill: 'both' }, bag);
      animate(dot, buildDotPressKeyframes(taps, duration), { duration, fill: 'both' }, bag);

      if (moreMenu && moreFirst) {
        animate(moreMenu, [
          { opacity: 0, transform: 'scale(0.92)', offset: 0 },
          { opacity: 0, transform: 'scale(0.92)', offset: 0.12, easing: EASE_SPRING },
          { opacity: 1, transform: 'scale(1)', offset: 0.16 },
          { opacity: 1, transform: 'scale(1)', offset: sheetRiseAt - 0.02, easing: EASE_SOFT },
          { opacity: 0, transform: 'scale(0.96)', offset: sheetRiseAt + 0.04 },
          { opacity: 0, offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }

      if (dim) {
        animate(dim, [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: sheetRiseAt, easing: EASE_SOFT },
          { opacity: 0.32, offset: sheetRiseAt + 0.06 },
          { opacity: 0.32, offset: homeAt - 0.04, easing: EASE_SOFT },
          { opacity: 0, offset: homeAt + 0.04 },
          { opacity: 0, offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }

      if (sheet) {
        animate(sheet, [
          { transform: 'translateY(108%)', offset: 0 },
          { transform: 'translateY(108%)', offset: sheetRiseAt, easing: EASE_SPRING },
          { transform: 'translateY(0%)', offset: sheetRiseAt + 0.08 },
          { transform: 'translateY(0%)', offset: homeAt - 0.06, easing: EASE_OUT },
          { transform: 'translateY(108%)', offset: homeAt + 0.02 },
          { transform: 'translateY(108%)', offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }

      if (list && confirm) {
        animate(list, [
          { transform: 'translateX(0%)', opacity: 1, offset: 0 },
          { transform: 'translateX(0%)', opacity: 1, offset: confirmAt, easing: EASE_SOFT },
          { transform: 'translateX(-30%)', opacity: 0, offset: confirmAt + 0.045 },
          { transform: 'translateX(-30%)', opacity: 0, offset: 1 },
        ], { duration, fill: 'both' }, bag);
        animate(confirm, [
          { transform: 'translateX(40%)', opacity: 0, offset: 0 },
          { transform: 'translateX(40%)', opacity: 0, offset: confirmAt, easing: EASE_SOFT },
          { transform: 'translateX(0%)', opacity: 1, offset: confirmAt + 0.045 },
          { transform: 'translateX(0%)', opacity: 1, offset: homeAt - 0.05, easing: EASE_SOFT },
          { transform: 'translateX(0%)', opacity: 0, offset: homeAt },
          { opacity: 0, offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }

      if (ath) {
        animate(ath, [
          { backgroundColor: 'rgba(138, 83, 64, 0)', offset: 0 },
          { backgroundColor: 'rgba(138, 83, 64, 0)', offset: athAt - 0.01, easing: 'ease-out' },
          { backgroundColor: 'rgba(138, 83, 64, 0.16)', offset: athAt + 0.02 },
          { backgroundColor: 'rgba(138, 83, 64, 0.16)', offset: confirmAt + 0.02, easing: 'ease-out' },
          { backgroundColor: 'rgba(138, 83, 64, 0)', offset: confirmAt + 0.05 },
        ], { duration, fill: 'both' }, bag);
      }

      if (more) {
        animate(more, [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1)', offset: 0.1, easing: EASE_OUT },
          { transform: 'scale(0.9)', offset: 0.12, easing: EASE_OUT },
          { transform: 'scale(1)', offset: 0.15 },
          { transform: 'scale(1)', offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }
      if (share && !moreFirst) {
        animate(share, [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1)', offset: taps[0].at / duration - 0.01, easing: EASE_OUT },
          { transform: 'scale(0.9)', offset: taps[0].at / duration + 0.01, easing: EASE_OUT },
          { transform: 'scale(1)', offset: taps[0].at / duration + 0.04 },
          { transform: 'scale(1)', offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }
      if (add) {
        animate(add, [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1)', offset: addAt - 0.005, easing: EASE_OUT },
          { transform: 'scale(0.92)', offset: addAt + 0.015, easing: EASE_OUT },
          { transform: 'scale(1)', offset: addAt + 0.04 },
          { transform: 'scale(1)', offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }

      if (safari) {
        animate(safari, [
          { opacity: 1, transform: 'scale(1)', offset: 0 },
          { opacity: 1, transform: 'scale(1)', offset: homeAt - 0.02, easing: EASE_SOFT },
          { opacity: 0, transform: 'scale(0.98)', offset: homeAt + 0.04 },
          { opacity: 0, transform: 'scale(0.98)', offset: 0.94, easing: EASE_SOFT },
          { opacity: 1, transform: 'scale(1)', offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }
      if (home) {
        animate(home, [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: homeAt, easing: EASE_SOFT },
          { opacity: 1, offset: homeAt + 0.05 },
          { opacity: 1, offset: 0.94, easing: EASE_SOFT },
          { opacity: 0, offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }
      if (homeApp) {
        animate(homeApp, [
          { opacity: 0, transform: 'scale(1.25)', offset: 0 },
          { opacity: 0, transform: 'scale(1.25)', offset: homeAt + 0.03, easing: EASE_SPRING },
          { opacity: 1, transform: 'scale(1.06)', offset: homeAt + 0.09, easing: EASE_OUT },
          { opacity: 1, transform: 'scale(1)', offset: homeAt + 0.13 },
          { opacity: 1, transform: 'scale(1)', offset: 0.94, easing: EASE_SOFT },
          { opacity: 0, transform: 'scale(1)', offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }

      void isBottomToolbar;
    },
  };
}

function mountRealPointer(doc, guide) {
  if (!guide?.pointer || guide.confidence !== 'high') return null;
  const existing = doc.querySelector('.a2hs-real-pointer');
  if (existing) existing.remove();
  const wrap = doc.createElement('div');
  wrap.innerHTML = realPointerMarkup(guide.pointer);
  const node = wrap.firstElementChild;
  if (!node) return null;
  doc.body.appendChild(node);
  return node;
}

export function mountInstallGuide(root, guide, options = {}) {
  if (!root) return { destroy() {}, pause() {}, resume() {}, scrub() {}, tapCenters() { return []; } };
  const view = options.view || root.ownerDocument?.defaultView || globalThis;
  const doc = root.ownerDocument || document;
  const reduced = options.reduced ?? prefersReducedMotion(view);
  const variant = guide?.id || 'generic';
  const anims = [];
  let raf = 0;
  let running = false;
  let destroyed = false;
  let visibilityHandler = null;
  let observer = null;
  let plan = null;
  let pointerNode = null;

  const guideRoot = root.querySelector('.a2hs-guide') || root;
  const stage = guideRoot.querySelector('.a2hs-screen');
  const stepsRoot = root;

  function stopClock() {
    if (raf) {
      view.cancelAnimationFrame?.(raf);
      raf = 0;
    }
    clearAnims(anims);
    running = false;
  }

  function captionAt(ms) {
    if (!plan) return 0;
    let index = 0;
    for (const mark of plan.captions) {
      if (ms >= mark.at) index = mark.index;
    }
    return index;
  }

  function tick() {
    if (!running || destroyed) return;
    const lead = anims[0];
    const ms = lead ? (lead.currentTime || 0) % plan.duration : 0;
    setCaptionActive(stepsRoot, captionAt(ms));
    raf = view.requestAnimationFrame(tick);
  }

  function startClock() {
    if (destroyed || reduced || running) return;
    if (variant === 'in-app' || variant === 'generic' || variant === 'generic-ios' || variant === 'skip') {
      setCaptionActive(stepsRoot, 0);
      return;
    }
    if (!stage) return;
    // Force layout so measured centers are real.
    void stage.getBoundingClientRect();
    plan = timelineFor(variant, stage, guideRoot);
    running = true;
    plan.build(anims);
    raf = view.requestAnimationFrame(tick);
  }

  function pause() {
    if (!running) return;
    for (const anim of anims) {
      try { anim.pause(); } catch { /* ignore */ }
    }
    if (raf) {
      view.cancelAnimationFrame?.(raf);
      raf = 0;
    }
  }

  function resume() {
    if (destroyed || reduced) return;
    if (!running) {
      startClock();
      return;
    }
    for (const anim of anims) {
      try { anim.play(); } catch { /* ignore */ }
    }
    if (!raf) raf = view.requestAnimationFrame(tick);
  }

  function scrub(ms) {
    for (const anim of anims) {
      try {
        anim.pause();
        anim.currentTime = ms;
      } catch { /* ignore */ }
    }
    setCaptionActive(stepsRoot, captionAt(ms));
  }

  function tapCenters() {
    if (!stage || !plan) return [];
    const stageRect = stage.getBoundingClientRect();
    return plan.taps.map((tap) => {
      const offset = tap.offset || { x: 0, y: 0 };
      return {
        target: tap.target,
        at: tap.at,
        x: stageRect.left + stageRect.width / 2 + offset.x,
        y: stageRect.top + stageRect.height / 2 + offset.y,
        offset,
      };
    });
  }

  function fingerCenterAt(ms) {
    scrub(ms);
    const finger = guideRoot.querySelector('.a2hs-dot');
    if (!finger) return null;
    const rect = finger.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  function onVisibility() {
    if (view.document?.hidden) pause();
    else if (isOnScreen()) resume();
  }

  function isOnScreen() {
    if (!guideRoot.getBoundingClientRect) return true;
    const rect = guideRoot.getBoundingClientRect();
    const vh = view.innerHeight || 0;
    return rect.bottom > 0 && rect.top < vh;
  }

  function destroy() {
    destroyed = true;
    stopClock();
    if (pointerNode) {
      pointerNode.remove();
      pointerNode = null;
    }
    if (visibilityHandler) {
      view.document?.removeEventListener?.('visibilitychange', visibilityHandler);
      visibilityHandler = null;
    }
    if (observer) {
      try { observer.disconnect(); } catch { /* ignore */ }
      observer = null;
    }
  }

  if (reduced) {
    guideRoot.classList.add('is-static');
    const sheet = guideRoot.querySelector('.a2hs-sheet');
    const list = guideRoot.querySelector('.a2hs-sheet-list');
    const confirm = guideRoot.querySelector('.a2hs-sheet-confirm');
    const home = guideRoot.querySelector('.a2hs-home');
    const dim = guideRoot.querySelector('.a2hs-dim');
    const safari = guideRoot.querySelector('.a2hs-safari');
    const ath = guideRoot.querySelector('.a2hs-ath-row');
    if (sheet) sheet.style.transform = 'translateY(0%)';
    if (list) {
      list.style.opacity = '1';
      list.style.transform = 'translateX(0%)';
    }
    if (confirm) {
      confirm.style.opacity = '0';
      confirm.style.transform = 'translateX(40%)';
    }
    if (ath) ath.style.backgroundColor = 'rgba(138, 83, 64, 0.14)';
    if (home) home.style.opacity = '0';
    if (dim) dim.style.opacity = '0.28';
    if (safari) safari.style.opacity = '1';
    stepsRoot.querySelectorAll('.a2hs-step').forEach((item) => item.classList.add('is-active'));
  } else {
    pointerNode = mountRealPointer(doc, guide);
    // Double-rAF so layout settles before measuring tap targets.
    view.requestAnimationFrame?.(() => {
      view.requestAnimationFrame?.(() => {
        if (!destroyed) startClock();
      });
    });
    visibilityHandler = onVisibility;
    view.document?.addEventListener?.('visibilitychange', visibilityHandler);
    if (typeof view.IntersectionObserver === 'function') {
      observer = new view.IntersectionObserver((entries) => {
        const entry = entries[0];
        if (!entry) return;
        if (entry.isIntersecting && entry.intersectionRatio > 0.2) resume();
        else pause();
      }, { threshold: [0, 0.2, 0.5] });
      observer.observe(guideRoot);
    }
  }

  return {
    destroy,
    pause,
    resume,
    scrub,
    tapCenters,
    fingerCenterAt,
    get plan() { return plan; },
  };
}

export function prefersInstallGuideReducedMotion(view = globalThis) {
  return prefersReducedMotion(view);
}
