// Animated Add to Home Screen guide. One timeline drives motion and captions.
// Decorative only (aria-hidden). Captions are a real ordered list outside.

const ICON_SRC = 'icons/icon-v41-180.png';
const LOOP_MS = 7800;
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';
const EASE_SPRING = 'cubic-bezier(0.22, 1.2, 0.36, 1)';
const EASE_SOFT = 'cubic-bezier(0.22, 1, 0.36, 1)';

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
    <path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"
      d="M12 14V4M8.5 7.5 12 4l3.5 3.5M7 11v7.5A1.5 1.5 0 0 0 8.5 20h7a1.5 1.5 0 0 0 1.5-1.5V11"/>
  </svg>`;
}

function moreGlyph() {
  return `<svg class="a2hs-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="6" cy="12" r="1.5" fill="currentColor"/>
    <circle cx="12" cy="12" r="1.5" fill="currentColor"/>
    <circle cx="18" cy="12" r="1.5" fill="currentColor"/>
  </svg>`;
}

function plusHomeGlyph() {
  return `<svg class="a2hs-row-icon" viewBox="0 0 24 24" aria-hidden="true">
    <rect x="4" y="4" width="16" height="16" rx="4" fill="none" stroke="currentColor" stroke-width="1.6"/>
    <path d="M12 8v8M8 12h8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>
  </svg>`;
}

function menuGlyph() {
  return `<svg class="a2hs-glyph" viewBox="0 0 24 24" aria-hidden="true">
    <path fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" d="M6 8h12M6 12h12M6 16h12"/>
  </svg>`;
}

function chromePage(variant) {
  const topShare = variant === 'iphone-chrome' || variant === 'ipad-safari';
  const showMore = variant === 'iphone-safari-more';
  const bottomShare = variant === 'iphone-safari-share' || showMore;
  const android = variant === 'android-prompt' || variant === 'android-firefox' || variant === 'android-menu';

  const chromeTop = topShare
    ? `<div class="a2hs-chrome a2hs-chrome-top">
        <span class="a2hs-pill"></span>
        <span class="a2hs-tool a2hs-share-target" data-target="share">${shareGlyph()}</span>
      </div>`
    : `<div class="a2hs-chrome a2hs-chrome-top">
        <span class="a2hs-pill"></span>
      </div>`;

  let chromeBottom = '';
  if (bottomShare) {
    chromeBottom = `<div class="a2hs-chrome a2hs-chrome-bottom">
      <span class="a2hs-tool muted"></span>
      <span class="a2hs-tool a2hs-share-target" data-target="share">${shareGlyph()}</span>
      ${showMore
        ? `<span class="a2hs-tool a2hs-more-target" data-target="more">${moreGlyph()}</span>`
        : '<span class="a2hs-tool muted"></span>'}
    </div>`;
  } else if (android) {
    chromeBottom = `<div class="a2hs-chrome a2hs-chrome-bottom">
      <span class="a2hs-tool muted"></span>
      <span class="a2hs-tool a2hs-menu-target" data-target="menu">${menuGlyph()}</span>
    </div>`;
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
    </div>
    ${chromeBottom}`;
}

function sheetMarkup(variant) {
  if (variant === 'android-prompt') {
    return `<div class="a2hs-sheet a2hs-android-sheet" data-phase="sheet">
      <div class="a2hs-panel a2hs-android-card">
        <img class="a2hs-android-icon" src="${ICON_SRC}" alt="" width="36" height="36" decoding="async">
        <div class="a2hs-android-copy">
          <span class="a2hs-android-name">Core Sample</span>
          <span class="a2hs-android-host">joecoffey.me</span>
        </div>
        <button type="button" class="a2hs-android-install" tabindex="-1">Install</button>
      </div>
    </div>`;
  }
  if (variant === 'android-firefox' || variant === 'android-menu') {
    return `<div class="a2hs-sheet a2hs-menu-sheet" data-phase="sheet">
      <div class="a2hs-panel a2hs-menu-card">
        <div class="a2hs-menu-row quiet"><span></span></div>
        <div class="a2hs-menu-row quiet"><span></span></div>
        <div class="a2hs-menu-row a2hs-ath-row" data-target="ath">
          ${plusHomeGlyph()}
          <span>Add to Home screen</span>
        </div>
        <div class="a2hs-menu-row quiet"><span></span></div>
      </div>
    </div>`;
  }
  return `<div class="a2hs-sheet" data-phase="sheet">
    <div class="a2hs-panel">
      <div class="a2hs-sheet-handle"></div>
      <div class="a2hs-sheet-apps"><span></span><span></span><span></span><span></span></div>
      <div class="a2hs-sheet-rows">
        <div class="a2hs-sheet-row quiet"><span></span></div>
        <div class="a2hs-sheet-row a2hs-ath-row" data-target="ath">
          ${plusHomeGlyph()}
          <span>Add to Home Screen</span>
        </div>
        <div class="a2hs-sheet-row quiet"><span></span></div>
      </div>
    </div>
  </div>
  <div class="a2hs-confirm" data-phase="confirm">
    <div class="a2hs-confirm-card">
      <img class="a2hs-confirm-icon" src="${ICON_SRC}" alt="" width="40" height="40" decoding="async">
      <div class="a2hs-confirm-title">Core Sample</div>
      <button type="button" class="a2hs-confirm-add" data-target="add" tabindex="-1">Add</button>
    </div>
  </div>`;
}

function homeMarkup() {
  return `<div class="a2hs-home" data-phase="home">
    <div class="a2hs-home-grid">
      <span class="a2hs-home-slot"></span>
      <span class="a2hs-home-slot"></span>
      <span class="a2hs-home-slot"></span>
      <span class="a2hs-home-slot"></span>
      <span class="a2hs-home-slot empty">
        <span class="a2hs-home-app">
          <img src="${ICON_SRC}" alt="" width="34" height="34" decoding="async">
          <em>Core Sample</em>
        </span>
      </span>
      <span class="a2hs-home-slot"></span>
      <span class="a2hs-home-slot"></span>
      <span class="a2hs-home-slot"></span>
    </div>
  </div>`;
}

function pointerMarkup(pointer) {
  if (!pointer) return '';
  const side = pointer.side === 'top' ? 'top' : 'bottom';
  const align = pointer.align === 'end' ? 'end' : pointer.align === 'start' ? 'start' : 'center';
  return `<div class="a2hs-edge-pointer a2hs-edge-${side} a2hs-edge-${align}" aria-hidden="true">
    <svg viewBox="0 0 24 24" width="16" height="16" focusable="false">
      <path fill="currentColor" d="M12 4.5 18 12h-4v7.5h-4V12H6z"/>
    </svg>
  </div>`;
}

function phoneChrome(variant) {
  if (variant === 'in-app') {
    return `<div class="a2hs-phone" data-variant="${escapeHtml(variant)}">
      <div class="a2hs-screen">
        <div class="a2hs-page a2hs-page-alone">
          <div class="a2hs-note-title"></div>
          <div class="a2hs-note-line"></div>
          <div class="a2hs-note-line short"></div>
        </div>
        <div class="a2hs-inapp-banner">Open in Safari</div>
      </div>
    </div>`;
  }
  if (variant === 'generic' || variant === 'generic-ios') {
    return `<div class="a2hs-phone" data-variant="${escapeHtml(variant)}">
      <div class="a2hs-screen">
        ${chromePage('generic')}
        <div class="a2hs-generic-hint">Share</div>
      </div>
    </div>`;
  }
  return `<div class="a2hs-phone" data-variant="${escapeHtml(variant)}">
    <div class="a2hs-screen">
      <div class="a2hs-safari" data-phase="safari">${chromePage(variant)}</div>
      <div class="a2hs-dim" data-phase="dim"></div>
      ${sheetMarkup(variant)}
      ${homeMarkup()}
      <span class="a2hs-finger" data-phase="finger"><span class="a2hs-dot"></span></span>
    </div>
  </div>`;
}

export function captionListHtml(captions, activeIndex = 0) {
  const items = (captions || []).map((text, index) => {
    const active = index === activeIndex ? ' is-active' : '';
    return `<li class="a2hs-step${active}">${escapeHtml(text)}</li>`;
  }).join('');
  return `<ol class="a2hs-steps">${items}</ol>`;
}

export function installGuideMarkup(guide, { reduced = false } = {}) {
  const variant = guide?.id || 'generic';
  const captions = guide?.captions || [];
  const pointer = guide?.confidence === 'high' || guide?.confidence === 'medium'
    ? guide.pointer
    : null;
  const staticClass = reduced ? ' is-static' : '';
  return `<div class="a2hs-guide${staticClass}" data-variant="${escapeHtml(variant)}" aria-hidden="true">
    ${phoneChrome(variant)}
    ${pointer ? pointerMarkup(pointer) : ''}
  </div>
  ${captionListHtml(captions, reduced ? -1 : 0)}`;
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

function animate(el, keyframes, options, bag) {
  if (!el || typeof el.animate !== 'function') return null;
  // Linear iteration timing keeps offset marks honest. Put curves on keyframes.
  // A large finite iteration count: Infinity becomes null in some WebKit builds.
  const anim = el.animate(keyframes, {
    ...options,
    easing: 'linear',
    iterations: 1e9,
  });
  bag.push(anim);
  return anim;
}

function timelineFor(variant) {
  if (variant === 'android-prompt') {
    return {
      duration: 5600,
      captions: [{ at: 0, index: 0 }],
      build(root, bag, duration) {
        const finger = root.querySelector('.a2hs-finger');
        const dot = root.querySelector('.a2hs-dot');
        const sheet = root.querySelector('.a2hs-sheet');
        const install = root.querySelector('.a2hs-android-install');
        const safari = root.querySelector('.a2hs-safari');
        const home = root.querySelector('.a2hs-home');
        const homeApp = root.querySelector('.a2hs-home-app');
        const dim = root.querySelector('.a2hs-dim');

        animate(dim, [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.2 },
          { opacity: 0.28, offset: 0.34 },
          { opacity: 0.28, offset: 0.7 },
          { opacity: 0, offset: 0.8 },
          { opacity: 0, offset: 1 },
        ], { duration, easing: EASE_SOFT, fill: 'both' }, bag);

        animate(sheet, [
          { transform: 'translateY(110%)', offset: 0 },
          { transform: 'translateY(110%)', offset: 0.18 },
          { transform: 'translateY(0%)', offset: 0.36 },
          { transform: 'translateY(0%)', offset: 0.7 },
          { transform: 'translateY(110%)', offset: 0.82 },
          { transform: 'translateY(110%)', offset: 1 },
        ], { duration, easing: EASE_SPRING, fill: 'both' }, bag);

        animate(finger, [
          { opacity: 0, transform: 'translate(0%, 0%)', offset: 0 },
          { opacity: 1, transform: 'translate(0%, 0%)', offset: 0.1 },
          { opacity: 1, transform: 'translate(28%, 36%)', offset: 0.22 },
          { opacity: 1, transform: 'translate(28%, 36%)', offset: 0.3 },
          { opacity: 1, transform: 'translate(18%, 18%)', offset: 0.48 },
          { opacity: 1, transform: 'translate(18%, 18%)', offset: 0.58 },
          { opacity: 0, transform: 'translate(18%, 18%)', offset: 0.68 },
          { opacity: 0, offset: 1 },
        ], { duration, easing: EASE_OUT, fill: 'both' }, bag);

        animate(dot, [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1)', offset: 0.22 },
          { transform: 'scale(0.7)', offset: 0.26 },
          { transform: 'scale(1)', offset: 0.3 },
          { transform: 'scale(1)', offset: 0.5 },
          { transform: 'scale(0.7)', offset: 0.54 },
          { transform: 'scale(1)', offset: 0.58 },
          { transform: 'scale(1)', offset: 1 },
        ], { duration, easing: EASE_OUT, fill: 'both' }, bag);

        if (install) {
          animate(install, [
            { transform: 'scale(1)', offset: 0 },
            { transform: 'scale(1)', offset: 0.5 },
            { transform: 'scale(0.94)', offset: 0.54 },
            { transform: 'scale(1)', offset: 0.6 },
            { transform: 'scale(1)', offset: 1 },
          ], { duration, easing: EASE_OUT, fill: 'both' }, bag);
        }

        animate(safari, [
          { opacity: 1, transform: 'scale(1)', offset: 0 },
          { opacity: 1, transform: 'scale(1)', offset: 0.7 },
          { opacity: 0, transform: 'scale(0.97)', offset: 0.8 },
          { opacity: 0, transform: 'scale(0.97)', offset: 0.92 },
          { opacity: 1, transform: 'scale(1)', offset: 1 },
        ], { duration, easing: EASE_SOFT, fill: 'both' }, bag);

        animate(home, [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.72 },
          { opacity: 1, offset: 0.8 },
          { opacity: 1, offset: 0.92 },
          { opacity: 0, offset: 1 },
        ], { duration, easing: EASE_SOFT, fill: 'both' }, bag);

        animate(homeApp, [
          { opacity: 0, transform: 'scale(0.45)', offset: 0 },
          { opacity: 0, transform: 'scale(0.45)', offset: 0.76 },
          { opacity: 1, transform: 'scale(1.06)', offset: 0.84 },
          { opacity: 1, transform: 'scale(1)', offset: 0.88 },
          { opacity: 1, transform: 'scale(1)', offset: 0.92 },
          { opacity: 0, transform: 'scale(1)', offset: 1 },
        ], { duration, easing: EASE_SPRING, fill: 'both' }, bag);
      },
    };
  }

  if (variant === 'android-firefox' || variant === 'android-menu') {
    return {
      duration: 6400,
      captions: [
        { at: 0, index: 0 },
        { at: 2400, index: 1 },
      ],
      build(root, bag, duration) {
        const finger = root.querySelector('.a2hs-finger');
        const dot = root.querySelector('.a2hs-dot');
        const sheet = root.querySelector('.a2hs-sheet');
        const row = root.querySelector('.a2hs-ath-row');
        const home = root.querySelector('.a2hs-home');
        const homeApp = root.querySelector('.a2hs-home-app');
        const safari = root.querySelector('.a2hs-safari');
        const dim = root.querySelector('.a2hs-dim');

        animate(dim, [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.2 },
          { opacity: 0.28, offset: 0.34 },
          { opacity: 0.28, offset: 0.72 },
          { opacity: 0, offset: 0.82 },
          { opacity: 0, offset: 1 },
        ], { duration, easing: EASE_SOFT, fill: 'both' }, bag);

        animate(sheet, [
          { transform: 'translateY(0%) scale(0.96)', opacity: 0, offset: 0 },
          { transform: 'translateY(0%) scale(0.96)', opacity: 0, offset: 0.2 },
          { transform: 'translateY(0%) scale(1)', opacity: 1, offset: 0.34 },
          { transform: 'translateY(0%) scale(1)', opacity: 1, offset: 0.72 },
          { transform: 'translateY(0%) scale(0.96)', opacity: 0, offset: 0.82 },
          { opacity: 0, offset: 1 },
        ], { duration, easing: EASE_SPRING, fill: 'both' }, bag);

        animate(finger, [
          { opacity: 0, transform: 'translate(0%, 0%)', offset: 0 },
          { opacity: 1, transform: 'translate(30%, 38%)', offset: 0.14 },
          { opacity: 1, transform: 'translate(30%, 38%)', offset: 0.22 },
          { opacity: 1, transform: 'translate(4%, 4%)', offset: 0.4 },
          { opacity: 1, transform: 'translate(4%, 4%)', offset: 0.52 },
          { opacity: 0, transform: 'translate(4%, 4%)', offset: 0.62 },
          { opacity: 0, offset: 1 },
        ], { duration, easing: EASE_OUT, fill: 'both' }, bag);

        animate(dot, [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1)', offset: 0.14 },
          { transform: 'scale(0.7)', offset: 0.18 },
          { transform: 'scale(1)', offset: 0.22 },
          { transform: 'scale(1)', offset: 0.42 },
          { transform: 'scale(0.7)', offset: 0.46 },
          { transform: 'scale(1)', offset: 0.5 },
          { transform: 'scale(1)', offset: 1 },
        ], { duration, easing: EASE_OUT, fill: 'both' }, bag);

        if (row) {
          animate(row, [
            { offset: 0, backgroundColor: 'rgba(138, 83, 64, 0)' },
            { offset: 0.44, backgroundColor: 'rgba(138, 83, 64, 0)' },
            { offset: 0.48, backgroundColor: 'rgba(138, 83, 64, 0.16)' },
            { offset: 0.62, backgroundColor: 'rgba(138, 83, 64, 0.16)' },
            { offset: 0.7, backgroundColor: 'rgba(138, 83, 64, 0)' },
          ], { duration, fill: 'both' }, bag);
        }

        animate(safari, [
          { opacity: 1, offset: 0 },
          { opacity: 1, offset: 0.7 },
          { opacity: 0, offset: 0.8 },
          { opacity: 0, offset: 0.92 },
          { opacity: 1, offset: 1 },
        ], { duration, easing: EASE_SOFT, fill: 'both' }, bag);

        animate(home, [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.72 },
          { opacity: 1, offset: 0.8 },
          { opacity: 1, offset: 0.92 },
          { opacity: 0, offset: 1 },
        ], { duration, easing: EASE_SOFT, fill: 'both' }, bag);

        animate(homeApp, [
          { opacity: 0, transform: 'scale(0.45)', offset: 0 },
          { opacity: 0, transform: 'scale(0.45)', offset: 0.76 },
          { opacity: 1, transform: 'scale(1.06)', offset: 0.84 },
          { opacity: 1, transform: 'scale(1)', offset: 0.9 },
          { opacity: 0, transform: 'scale(1)', offset: 1 },
        ], { duration, easing: EASE_SPRING, fill: 'both' }, bag);
      },
    };
  }

  const moreFirst = variant === 'iphone-safari-more';
  const topShare = variant === 'iphone-chrome' || variant === 'ipad-safari';
  const shareXY = topShare ? 'translate(34%, -36%)' : 'translate(0%, 40%)';
  const moreXY = 'translate(34%, 40%)';

  return {
    duration: LOOP_MS,
    captions: moreFirst
      ? [
          { at: 0, index: 0 },
          { at: 2800, index: 1 },
          { at: 4400, index: 2 },
        ]
      : [
          { at: 0, index: 0 },
          { at: 2400, index: 1 },
          { at: 4200, index: 2 },
        ],
    build(root, bag, duration) {
      const finger = root.querySelector('.a2hs-finger');
      const dot = root.querySelector('.a2hs-dot');
      const sheet = root.querySelector('.a2hs-sheet');
      const confirm = root.querySelector('.a2hs-confirm');
      const ath = root.querySelector('.a2hs-ath-row');
      const add = root.querySelector('.a2hs-confirm-add');
      const share = root.querySelector('.a2hs-share-target');
      const more = root.querySelector('.a2hs-more-target');
      const home = root.querySelector('.a2hs-home');
      const homeApp = root.querySelector('.a2hs-home-app');
      const safari = root.querySelector('.a2hs-safari');
      const dim = root.querySelector('.a2hs-dim');
      const pointer = root.querySelector('.a2hs-edge-pointer')
        || root.parentElement?.querySelector?.('.a2hs-edge-pointer');

      const sheetRise = moreFirst ? 0.3 : 0.24;
      const athAt = moreFirst ? 0.46 : 0.42;
      const confirmAt = moreFirst ? 0.56 : 0.52;
      const homeAt = 0.76;

      animate(dim, [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: sheetRise, easing: EASE_SOFT },
        { opacity: 0.3, offset: sheetRise + 0.08 },
        { opacity: 0.3, offset: homeAt - 0.04, easing: EASE_SOFT },
        { opacity: 0, offset: homeAt + 0.04 },
        { opacity: 0, offset: 1 },
      ], { duration, fill: 'both' }, bag);

      animate(sheet, [
        { transform: 'translateY(108%)', offset: 0 },
        { transform: 'translateY(108%)', offset: sheetRise, easing: EASE_SPRING },
        { transform: 'translateY(0%)', offset: sheetRise + 0.1 },
        { transform: 'translateY(0%)', offset: confirmAt + 0.04, easing: EASE_OUT },
        { transform: 'translateY(108%)', offset: confirmAt + 0.14 },
        { transform: 'translateY(108%)', offset: 1 },
      ], { duration, fill: 'both' }, bag);

      if (confirm) {
        animate(confirm, [
          { opacity: 0, transform: 'scale(0.92)', offset: 0 },
          { opacity: 0, transform: 'scale(0.92)', offset: confirmAt, easing: EASE_SPRING },
          { opacity: 1, transform: 'scale(1)', offset: confirmAt + 0.06 },
          { opacity: 1, transform: 'scale(1)', offset: homeAt - 0.04, easing: EASE_SOFT },
          { opacity: 0, transform: 'scale(0.96)', offset: homeAt + 0.02 },
          { opacity: 0, offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }

      const fingerFrames = moreFirst
        ? [
            { opacity: 0, transform: 'translate(0%, 0%)', offset: 0, easing: EASE_OUT },
            { opacity: 1, transform: 'translate(0%, 0%)', offset: 0.06, easing: EASE_OUT },
            { opacity: 1, transform: moreXY, offset: 0.14 },
            { opacity: 1, transform: moreXY, offset: 0.22, easing: EASE_OUT },
            { opacity: 1, transform: shareXY, offset: 0.3 },
            { opacity: 1, transform: shareXY, offset: 0.38, easing: EASE_OUT },
            { opacity: 1, transform: 'translate(0%, 10%)', offset: athAt },
            { opacity: 1, transform: 'translate(0%, 10%)', offset: athAt + 0.08, easing: EASE_OUT },
            { opacity: 1, transform: 'translate(22%, -6%)', offset: confirmAt + 0.04 },
            { opacity: 1, transform: 'translate(22%, -6%)', offset: confirmAt + 0.12, easing: EASE_SOFT },
            { opacity: 0, transform: 'translate(22%, -6%)', offset: homeAt - 0.06 },
            { opacity: 0, offset: 1 },
          ]
        : [
            { opacity: 0, transform: 'translate(0%, 0%)', offset: 0, easing: EASE_OUT },
            { opacity: 1, transform: 'translate(0%, 0%)', offset: 0.06, easing: EASE_OUT },
            { opacity: 1, transform: shareXY, offset: 0.16 },
            { opacity: 1, transform: shareXY, offset: 0.26, easing: EASE_OUT },
            { opacity: 1, transform: 'translate(0%, 10%)', offset: athAt },
            { opacity: 1, transform: 'translate(0%, 10%)', offset: athAt + 0.08, easing: EASE_OUT },
            { opacity: 1, transform: 'translate(22%, -6%)', offset: confirmAt + 0.04 },
            { opacity: 1, transform: 'translate(22%, -6%)', offset: confirmAt + 0.12, easing: EASE_SOFT },
            { opacity: 0, transform: 'translate(22%, -6%)', offset: homeAt - 0.06 },
            { opacity: 0, offset: 1 },
          ];
      animate(finger, fingerFrames, { duration, fill: 'both' }, bag);

      animate(dot, [
        { transform: 'scale(1)', offset: 0 },
        { transform: 'scale(1)', offset: moreFirst ? 0.14 : 0.16, easing: EASE_OUT },
        { transform: 'scale(0.68)', offset: moreFirst ? 0.17 : 0.19, easing: EASE_OUT },
        { transform: 'scale(1)', offset: moreFirst ? 0.21 : 0.23 },
        ...(moreFirst
          ? [
              { transform: 'scale(1)', offset: 0.3, easing: EASE_OUT },
              { transform: 'scale(0.68)', offset: 0.33, easing: EASE_OUT },
              { transform: 'scale(1)', offset: 0.37 },
            ]
          : [{ transform: 'scale(1)', offset: athAt - 0.01 }]),
        { transform: 'scale(1)', offset: athAt, easing: EASE_OUT },
        { transform: 'scale(0.68)', offset: athAt + 0.03, easing: EASE_OUT },
        { transform: 'scale(1)', offset: athAt + 0.06 },
        { transform: 'scale(1)', offset: confirmAt + 0.06, easing: EASE_OUT },
        { transform: 'scale(0.68)', offset: confirmAt + 0.09, easing: EASE_OUT },
        { transform: 'scale(1)', offset: confirmAt + 0.12 },
        { transform: 'scale(1)', offset: 1 },
      ], { duration, fill: 'both' }, bag);

      if (more && moreFirst) {
        animate(more, [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1)', offset: 0.15, easing: EASE_OUT },
          { transform: 'scale(0.88)', offset: 0.18, easing: EASE_OUT },
          { transform: 'scale(1)', offset: 0.22 },
          { transform: 'scale(1)', offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }
      if (share) {
        animate(share, [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1)', offset: moreFirst ? 0.31 : 0.17, easing: EASE_OUT },
          { transform: 'scale(0.88)', offset: moreFirst ? 0.34 : 0.2, easing: EASE_OUT },
          { transform: 'scale(1)', offset: moreFirst ? 0.38 : 0.24 },
          { transform: 'scale(1)', offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }
      if (ath) {
        animate(ath, [
          { backgroundColor: 'rgba(138, 83, 64, 0)', offset: 0 },
          { backgroundColor: 'rgba(138, 83, 64, 0)', offset: athAt, easing: 'ease-out' },
          { backgroundColor: 'rgba(138, 83, 64, 0.16)', offset: athAt + 0.03 },
          { backgroundColor: 'rgba(138, 83, 64, 0.16)', offset: athAt + 0.1, easing: 'ease-out' },
          { backgroundColor: 'rgba(138, 83, 64, 0)', offset: athAt + 0.14 },
        ], { duration, fill: 'both' }, bag);
      }
      if (add) {
        animate(add, [
          { transform: 'scale(1)', offset: 0 },
          { transform: 'scale(1)', offset: confirmAt + 0.06, easing: EASE_OUT },
          { transform: 'scale(0.92)', offset: confirmAt + 0.09, easing: EASE_OUT },
          { transform: 'scale(1)', offset: confirmAt + 0.13 },
          { transform: 'scale(1)', offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }

      animate(safari, [
        { opacity: 1, transform: 'scale(1)', offset: 0 },
        { opacity: 1, transform: 'scale(1)', offset: homeAt - 0.02, easing: EASE_SOFT },
        { opacity: 0, transform: 'scale(0.97)', offset: homeAt + 0.05 },
        { opacity: 0, transform: 'scale(0.97)', offset: 0.94, easing: EASE_SOFT },
        { opacity: 1, transform: 'scale(1)', offset: 1 },
      ], { duration, fill: 'both' }, bag);

      animate(home, [
        { opacity: 0, offset: 0 },
        { opacity: 0, offset: homeAt, easing: EASE_SOFT },
        { opacity: 1, offset: homeAt + 0.06 },
        { opacity: 1, offset: 0.94, easing: EASE_SOFT },
        { opacity: 0, offset: 1 },
      ], { duration, fill: 'both' }, bag);

      animate(homeApp, [
        { opacity: 0, transform: 'scale(0.4)', offset: 0 },
        { opacity: 0, transform: 'scale(0.4)', offset: homeAt + 0.04, easing: EASE_SPRING },
        { opacity: 1, transform: 'scale(1.08)', offset: homeAt + 0.1, easing: EASE_OUT },
        { opacity: 1, transform: 'scale(1)', offset: homeAt + 0.14 },
        { opacity: 1, transform: 'scale(1)', offset: 0.94, easing: EASE_SOFT },
        { opacity: 0, transform: 'scale(1)', offset: 1 },
      ], { duration, fill: 'both' }, bag);

      if (pointer) {
        animate(pointer, [
          { opacity: 0.85, offset: 0 },
          { opacity: 0.85, offset: sheetRise - 0.02, easing: EASE_SOFT },
          { opacity: 0, offset: sheetRise + 0.06 },
          { opacity: 0, offset: 0.94, easing: EASE_SOFT },
          { opacity: 0.85, offset: 1 },
        ], { duration, fill: 'both' }, bag);
      }
    },
  };
}

export function mountInstallGuide(root, guide, options = {}) {
  if (!root) return { destroy() {}, pause() {}, resume() {}, scrub() {} };
  const view = options.view || root.ownerDocument?.defaultView || globalThis;
  const reduced = options.reduced ?? prefersReducedMotion(view);
  const variant = guide?.id || 'generic';
  const anims = [];
  let raf = 0;
  let running = false;
  let destroyed = false;
  let visibilityHandler = null;
  let observer = null;
  let plan = null;

  const guideRoot = root.querySelector('.a2hs-guide') || root;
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
    plan = timelineFor(variant);
    running = true;
    plan.build(guideRoot, anims, plan.duration);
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

  function onVisibility() {
    if (view.document?.hidden) pause();
    else if (isOnScreen()) resume();
  }

  function isOnScreen() {
    const node = guideRoot;
    if (!node || typeof node.getBoundingClientRect !== 'function') return true;
    const rect = node.getBoundingClientRect();
    const vh = view.innerHeight || 0;
    return rect.bottom > 0 && rect.top < vh;
  }

  function destroy() {
    destroyed = true;
    stopClock();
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
    const confirm = guideRoot.querySelector('.a2hs-confirm');
    const home = guideRoot.querySelector('.a2hs-home');
    const dim = guideRoot.querySelector('.a2hs-dim');
    const safari = guideRoot.querySelector('.a2hs-safari');
    if (sheet) sheet.style.transform = 'translateY(0%)';
    if (confirm) {
      confirm.style.opacity = '1';
      confirm.style.transform = 'scale(1)';
    }
    if (home) home.style.opacity = '0';
    if (dim) dim.style.opacity = '0.28';
    if (safari) safari.style.opacity = '1';
    const items = stepsRoot.querySelectorAll('.a2hs-step');
    items.forEach((item) => item.classList.add('is-active'));
  } else {
    startClock();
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

  return { destroy, pause, resume, scrub };
}

export function prefersInstallGuideReducedMotion(view = globalThis) {
  return prefersReducedMotion(view);
}
