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
  } else {
    game.scale.refresh();
    game.scene.start('Mission');
  }
}

function stopGame() {
  stopSpeech();
  useUiLanguage();
  if (game) for (const key of ['Encounter', 'Hud', 'Mission']) game.scene.stop(key);
  container().hidden = true;
  document.body.classList.replace('mode-game', 'mode-page');
  leaveGameScreen();
}
