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
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
} catch {
  // Not allowed here (for example in a sandboxed frame): the game still works online.
}
