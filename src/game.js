import Phaser from 'phaser';
import { app } from './app.js';
import { MissionScene } from './scenes/MissionScene.js';
import { EncounterScene } from './scenes/EncounterScene.js';
import { HudScene } from './scenes/HudScene.js';
import { enterGameScreen, leaveGameScreen } from './view/screen.js';
import { watchOrientation } from './view/rotate.js';
import { unlockAudio } from './core/sfx.js';
import { speak, stopSpeech } from './core/i18n.js';
import { useLanguage, useUiLanguage, uiLanguage } from './ui/language.js';
import { heroFaceDataUrl, heroColor } from './view/hero.js';

let game = null;
const container = () => document.getElementById('game');

/**
 * Starts the game for a profile. Must be called from a tap handler: the tap unlocks
 * sound and speech (browsers block them before) and allows fullscreen.
 */
export function startGame(profile, { guest = false, onExit }) {
  unlockAudio();
  // Piko speaks the child's language; a guest hears the language of the pages.
  useLanguage(!guest && profile?.lang ? profile.lang : uiLanguage());
  speak(profile?.name ? { key: 'piko.helloName', params: { name: profile.name } } : 'piko.hello');
  enterGameScreen();
  app.useProfile(profile, { guest });
  app.onExit = () => {
    stopGame();
    onExit();
    window.dispatchEvent(new Event('piko:exit'));
  };
  document.body.classList.replace('mode-page', 'mode-game');
  container().hidden = false;
  // The child's own character wears their profile picture as its head; a guest is a fox.
  const avatar = guest || !profile ? { type: 'animal', id: 'fox' } : profile.avatar;
  app.hero = { color: heroColor(avatar), face: null, fresh: true };
  heroFaceDataUrl(avatar).then((face) => {
    app.hero.face = face;
    launch();
  });
}

function launch() {
  if (!game) {
    game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game',
      width: 1280,
      height: 720,
      backgroundColor: '#9ccc65',
      // EXPAND keeps 1280x720 as the minimum and fills wider or taller screens without bars.
      scale: { mode: Phaser.Scale.EXPAND, autoCenter: Phaser.Scale.CENTER_BOTH },
      input: { activePointers: 3 },
      render: { antialias: true },
      scene: [MissionScene, EncounterScene, HudScene],
    });
    globalThis.__piko = { game, app };
    watchOrientation(() => game);
    for (const ev of ['resize', 'orientationchange', 'fullscreenchange']) {
      (ev === 'fullscreenchange' ? document : globalThis).addEventListener(ev, () => fitSoon());
    }
  } else {
    fitGame();
    game.scene.start('Mission');
    fitSoon();
  }
}

/**
 * Sizes the canvas to the screen again. While the pages show, the game is hidden and Phaser
 * measures its box as 0 x 0. Phaser's own resize handler can then take the new size without
 * redrawing, so the canvas stayed 0 x 0 and only the green page background showed. So we
 * measure first and then refresh, and do it again a little later, after fullscreen and the
 * turn to landscape have settled.
 */
function fitGame() {
  if (!game || container().hidden) return;
  const s = game.scale;
  const changed = s.getParentBounds();
  // EXPAND fills the box in at least one direction; if neither fits, the canvas is stale (0 x 0).
  const stale = Math.round(s.displaySize.width) !== Math.round(s.parentSize.width) && Math.round(s.displaySize.height) !== Math.round(s.parentSize.height);
  if (changed || stale) s.refresh();
}

function fitSoon() {
  requestAnimationFrame(fitGame);
  setTimeout(fitGame, 300);
  setTimeout(fitGame, 1000);
}

function stopGame() {
  stopSpeech();
  useUiLanguage();
  if (game) for (const key of ['Encounter', 'Hud', 'Mission']) game.scene.stop(key);
  container().hidden = true;
  document.body.classList.replace('mode-game', 'mode-page');
  leaveGameScreen();
}
