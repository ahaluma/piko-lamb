/**
 * Screen modes. The game runs in landscape and fullscreen. In a browser tab the landing page
 * and the parent page are portrait; the installed app is landscape everywhere.
 *
 * Browsers only allow fullscreen from a tap, so enterGameScreen() is called from tap handlers.
 * Installed app (manifest "display": "fullscreen"): the app is fullscreen from the start, so the
 * game never asks for it and Chrome shows no "swipe to exit fullscreen" notice; it only locks
 * landscape. In a browser tab that notice comes from the browser and can't be turned off.
 * Android (Chrome): fullscreen and orientation lock work.
 * iPhone (Safari): no fullscreen API and no orientation lock; installed to the home screen
 * the page runs without browser bars. The installed app is landscape everywhere (manifest), so
 * on Android the "turn the phone" picture only shows in a browser tab; iPhone can't lock it. Where the orientation can't be locked, a picture asks
 * to turn the device (see index.html).
 */
export function enterGameScreen() {
  const el = document.documentElement;
  // Installed as an app, the page already runs fullscreen (manifest "display": "fullscreen").
  // Asking for fullscreen again would only bring up the browser's "swipe to exit" notice.
  if (isAppFullscreen()) {
    lock('landscape');
    return;
  }
  try {
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => lock('landscape'))
        .catch(() => {});
    } else if (!document.fullscreenElement && el.webkitRequestFullscreen) {
      el.webkitRequestFullscreen();
    } else {
      lock('landscape');
    }
  } catch {
    // not allowed here
  }
}

export function leaveGameScreen() {
  try {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  } catch {
    // ignore
  }
  // The installed app stays in landscape everywhere (manifest "orientation": "landscape"), so the
  // phone never has to be turned between the pages and the game. In a browser tab we unlock.
  if (isInstalledApp()) lock('landscape');
  else {
    try {
      globalThis.screen?.orientation?.unlock?.();
    } catch {
      // ignore
    }
  }
}

/**
 * Installed app: landscape from the start and again whenever the app comes back to the
 * foreground, so the "turn the phone" picture never has to show.
 */
export function keepAppLandscape() {
  // In a browser tab: once the game is fullscreen, hold it in landscape.
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement && document.body.classList.contains('mode-game')) lock('landscape');
  });
  if (!isInstalledApp()) return;
  // The installed app never shows the turn picture (style.css, body.app); it turns itself.
  document.body.classList.add('app');
  lock('landscape');
  const again = () => lock('landscape');
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && again());
  globalThis.addEventListener('resize', again);
  globalThis.screen?.orientation?.addEventListener?.('change', again);
}

/** How the page runs, for the technical notes: 'fullscreen', 'standalone' (app) or 'browser'. */
export function displayMode() {
  const mm = (q) => !!globalThis.matchMedia?.(q).matches;
  if (mm('(display-mode: fullscreen)')) return 'fullscreen';
  if (mm('(display-mode: standalone)') || globalThis.navigator?.standalone === true) return 'standalone';
  return 'browser';
}

/** True when the page runs as the installed app (not in a browser tab). */
export function isInstalledApp() {
  try {
    const mm = (q) => !!globalThis.matchMedia?.(q).matches;
    return mm('(display-mode: fullscreen)') || mm('(display-mode: standalone)') || globalThis.navigator?.standalone === true;
  } catch {
    return false;
  }
}

/** For Phaser scenes: called on taps, brings fullscreen back if the child left it. */
export function ensureFullscreen() {
  if (!document.fullscreenElement && !isAppFullscreen()) enterGameScreen();
}

/** True when the installed app runs fullscreen by itself (no browser bars, no system bars). */
export function isAppFullscreen() {
  try {
    return !!globalThis.matchMedia?.('(display-mode: fullscreen)').matches;
  } catch {
    return false;
  }
}

function lock(orientation, onFail = () => {}) {
  try {
    const p = globalThis.screen?.orientation?.lock?.(orientation);
    if (p?.catch) p.catch(onFail);
    else onFail();
  } catch {
    onFail();
  }
}
