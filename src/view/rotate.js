import { enterGameScreen } from './screen.js';
import { stopSpeech } from '../core/i18n.js';

/**
 * The "turn the phone" picture (index.html, #rotate) shows when the game runs on a phone held
 * upright, for example after coming back to the app: leaving the app ends fullscreen and its
 * landscape lock. While the picture shows, the game waits (no moving, no speaking). A tap on the
 * picture asks for fullscreen and landscape again; that also helps phones with auto-rotate off,
 * where turning the phone by hand changes nothing.
 */
const UPRIGHT = '(orientation: portrait) and (max-width: 1024px)';

export function watchOrientation(getGame) {
  const overlay = document.getElementById('rotate');
  const mq = globalThis.matchMedia?.(UPRIGHT);
  if (!overlay || !mq) return;
  let paused = false;
  const update = () => {
    const game = getGame();
    // The installed app turns itself to landscape and never shows the picture (body.app).
    const blocked = mq.matches && document.body.classList.contains('mode-game') && !document.body.classList.contains('app') && document.visibilityState === 'visible';
    if (blocked && !paused && game) {
      paused = true;
      stopSpeech();
      game.pause();
    } else if (!blocked && paused) {
      paused = false;
      game?.resume();
    }
  };
  mq.addEventListener?.('change', update);
  document.addEventListener('visibilitychange', update);
  new MutationObserver(update).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  overlay.addEventListener('pointerup', () => enterGameScreen());
  update();
}

