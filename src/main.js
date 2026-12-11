import './ui/style.css';
import { setLanguage } from './core/i18n.js';
import { languages, defaultLanguage } from './data/lang/index.js';
import { registerAllTaskTypes } from './tasks/index.js';
import { renderLanding } from './ui/landing.js';
import { renderParents, lockParents } from './ui/parents.js';
import { preferPortrait } from './view/screen.js';
import './ui/install.js';

setLanguage(languages[defaultLanguage]);
registerAllTaskTypes();

/** Two pages, chosen by the address: '#eltern' is the parent page, anything else the landing page. */
function route() {
  if (document.body.classList.contains('mode-game')) return;
  if (location.hash === '#eltern') renderParents();
  else {
    lockParents();
    renderLanding();
  }
}
window.addEventListener('hashchange', route);
route();
preferPortrait();

// Offline: network first, cache as fallback (see public/sw.js). Skipped in dev and where not allowed.
try {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) registerServiceWorker();
} catch {
  // Not allowed here (for example in a sandboxed frame): the game still works online.
}

/**
 * Updates: the worker file itself is never taken from the HTTP cache, the app looks for a new
 * version whenever it comes back to the foreground, and when a new version takes over it
 * reloads, but only on the landing or parent page, never in the middle of a game.
 */
function registerServiceWorker() {
  const hadController = !!navigator.serviceWorker.controller;
  navigator.serviceWorker
    .register('./sw.js', { updateViaCache: 'none' })
    .then((reg) => {
      document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') reg.update().catch(() => {});
      });
    })
    .catch(() => {});
  let pending = false;
  const reloadWhenSafe = () => {
    if (document.body.classList.contains('mode-game')) {
      pending = true;
      return;
    }
    location.reload();
  };
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (hadController) reloadWhenSafe();
  });
  window.addEventListener('hashchange', () => pending && reloadWhenSafe());
  window.addEventListener('piko:exit', () => pending && reloadWhenSafe());
}
