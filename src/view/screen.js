/**
 * The game always runs in landscape and fullscreen.
 * Browsers only allow fullscreen from a tap, so this is called from tap handlers.
 * Orientation lock works on Android once fullscreen is active. Where it can't be
 * locked (iPhone), a "turn your device" picture covers the game in portrait (see index.html).
 */
export function ensureFullscreen(scene) {
  const scale = scene.scale;
  try {
    if (!scale.isFullscreen && document.fullscreenEnabled !== false) {
      scale.startFullscreen();
    }
  } catch {
    // not allowed here
  }
  lockLandscape();
}

export function lockLandscape() {
  try {
    const p = globalThis.screen?.orientation?.lock?.('landscape');
    p?.catch?.(() => {});
  } catch {
    // not supported
  }
}
