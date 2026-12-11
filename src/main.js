import Phaser from 'phaser';
import { app } from './app.js';
import { setLanguage } from './core/i18n.js';
import { languages, defaultLanguage } from './data/lang/index.js';
import { registerAllTaskTypes } from './tasks/index.js';
import { StartScene } from './scenes/StartScene.js';
import { MissionScene } from './scenes/MissionScene.js';
import { HudScene } from './scenes/HudScene.js';
import { EncounterScene } from './scenes/EncounterScene.js';

setLanguage(languages[defaultLanguage]);
registerAllTaskTypes();
app.init();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#9ccc65',
  // EXPAND keeps 1280x720 as the minimum and fills wider or taller screens without black bars.
  scale: { mode: Phaser.Scale.EXPAND, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 3 },
  render: { antialias: true },
  scene: [StartScene, MissionScene, EncounterScene, HudScene],
});

// Handy for debugging in the browser console.
globalThis.__piko = { game, app };

// Offline: network first, cache as fallback (see public/sw.js). Skipped in dev and where not allowed.
try {
  if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
} catch {
  // Not allowed here (for example in a sandboxed frame): the game still works online.
}
