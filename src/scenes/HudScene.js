import Phaser from 'phaser';
import { drawHouseIcon, makeHit } from '../view/draw.js';
import { sfx } from '../core/sfx.js';

/** On top of the mission: the only control the child has is the Home button. */
export class HudScene extends Phaser.Scene {
  constructor() {
    super('Hud');
  }

  create() {
    const home = drawHouseIcon(this, 72, 72, 96);
    makeHit(home, 60);
    home.on('pointerdown', () => {
      sfx.tap();
      this.scene.get('Mission').goHome();
    });
  }
}
