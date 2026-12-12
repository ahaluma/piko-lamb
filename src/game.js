import Phaser from 'phaser';
import { app } from './app.js';
import { Director } from './core/director.js';
import { MapScene } from './scenes/MapScene.js';
import { DoorScene } from './scenes/DoorScene.js';
import { PlanksScene } from './scenes/PlanksScene.js';
import { SeesawScene } from './scenes/SeesawScene.js';
import { FACE, faceDataUrl } from './view/face.js';
import { HudScene } from './scenes/HudScene.js';
import { enterGame, leaveGame, watchScreen } from './services/screen.js';
import { unlockAudio } from './core/sfx.js';
import { speak, stopSpeech } from './core/i18n.js';
import { useLanguage, useUiLanguage, uiLanguage } from './ui/language.js';

let game = null;
let screen = null;
const container = () => document.getElementById('game');

/** The one director of the game: every scene plays its steps through it (see core/director.js). */
export const director = new Director({ onError: (error) => console.warn('[piko]', error) });

/**
 * Starts the game for a profile. Must be called from a tap handler: the tap unlocks
 * sound and speech (browsers block them before) and allows fullscreen.
 */
export function startGame(profile, { guest = false, onExit }) {
  unlockAudio();
  // Piko speaks the child's language; a guest hears the language of the pages.
  useLanguage(!guest && profile?.lang ? profile.lang : uiLanguage());
  speak(profile?.name ? { key: 'piko.helloName', params: { name: profile.name } } : 'piko.hello');
  enterGame();
  app.useProfile(profile, { guest });
  app.onExit = () => {
    stopGame();
    onExit();
    window.dispatchEvent(new Event('piko:exit'));
  };
  document.body.classList.replace('mode-page', 'mode-game');
  container().hidden = false;
  // The child's figure wears their profile picture as its head; a guest is a fox.
  faceDataUrl(guest || !profile ? { type: 'animal', id: 'fox' } : profile.avatar).then(launch);
}

function launch(face) {
  if (game) {
    fit();
    setFace(face).then(() => {
      game.scene.start('Map');
      game.scene.start('Hud');
      screen.fitSoon();
    });
    return;
  }
  game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: 1280,
    height: 720,
    backgroundColor: '#8fd3f4',
    // EXPAND keeps 1280x720 as the minimum and fills wider or taller screens without bars.
    scale: { mode: Phaser.Scale.EXPAND, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 3 },
    // On a slow device time must not run slower than the clock: Phaser stretches time below
    // `min` frames a second, and a wait of half a second then takes many seconds.
    fps: { min: 1 },
    render: { antialias: true },
    scene: [HudScene],
  });
  // The map starts when the face is a texture; the Hud lies on top of it.
  game.events.once('ready', () =>
    setFace(face).then(() => {
      game.scene.add('Door', DoorScene, false);
      game.scene.add('Planks', PlanksScene, false);
      game.scene.add('Seesaw', SeesawScene, false);
      game.scene.add('Map', MapScene, true);
      game.scene.bringToTop('Hud');
    }),
  );
  globalThis.__piko = { game, app, director };
  screen = watchScreen({
    pause: () => {
      director.pause();
      game.pause();
    },
    resume: () => {
      game.resume();
      director.resume();
    },
    fit,
  });
}

/**
 * Sizes the canvas to the screen again. While the pages show, the game is hidden and Phaser
 * measures its box as 0 x 0. Phaser's own resize handler can then take the new size without
 * redrawing, so the canvas stayed 0 x 0 and only the page background showed. So we measure
 * first and then refresh.
 */
function fit() {
  if (!game || container().hidden) return;
  const s = game.scale;
  const changed = s.getParentBounds();
  // EXPAND fills the box in at least one direction; if neither fits, the canvas is stale (0 x 0).
  const stale = Math.round(s.displaySize.width) !== Math.round(s.parentSize.width) && Math.round(s.displaySize.height) !== Math.round(s.parentSize.height);
  if (changed || stale) s.refresh();
}

/** Makes the child's face a texture (a new one for every child). */
function setFace(dataUrl) {
  return new Promise((resolve) => {
    if (game.textures.exists(FACE)) game.textures.remove(FACE);
    if (!dataUrl) return resolve();
    game.textures.once(`addtexture-${FACE}`, resolve);
    game.textures.addBase64(FACE, dataUrl);
  });
}

function stopGame() {
  director.clear();
  stopSpeech();
  useUiLanguage();
  if (game) for (const key of ['Hud', 'Map', 'Door', 'Planks', 'Seesaw']) game.scene.stop(key);
  container().hidden = true;
  document.body.classList.replace('mode-game', 'mode-page');
  leaveGame();
}
