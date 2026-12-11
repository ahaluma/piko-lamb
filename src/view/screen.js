/**
 * Screen modes. The game runs in landscape and fullscreen; the landing page and the
 * parent page are made for portrait.
 *
 * Browsers only allow fullscreen from a tap, so enterGameScreen() is called from tap handlers.
 * Installed app (manifest "display": "fullscreen"): the app is fullscreen from the start, so the
 * game never asks for it and Chrome shows no "swipe to exit fullscreen" notice; it only locks
 * landscape. In a browser tab that notice comes from the browser and can't be turned off.
 * Android (Chrome): fullscreen and orientation lock work.
 * iPhone (Safari): no fullscreen API and no orientation lock; installed to the home screen
 * the page runs without browser bars. Where the orientation can't be locked, a picture asks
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
  // Installed as an app (Android), the pages can be held in portrait; elsewhere this fails and we unlock.
  lock('portrait', () => {
    try {
      globalThis.screen?.orientation?.unlock?.();
    } catch {
      // ignore
    }
  });
}

/** Installed app on Android: keep the landing page in portrait from the start. */
export function preferPortrait() {
  lock('portrait');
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
