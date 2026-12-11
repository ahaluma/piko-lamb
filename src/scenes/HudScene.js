import Phaser from 'phaser';
import { drawHouseIcon, makeHit } from '../view/draw.js';
import { sfx } from '../core/sfx.js';
import { app } from '../app.js';

/** On top of the map and the scenes: the only control the child has is the Home button. It also counts play time. */
export class HudScene extends Phaser.Scene {
  constructor() {
    super('Hud');
  }

  create() {
    this.played = 0;
    this.events.once('shutdown', () => this.flushPlaytime());
    const home = drawHouseIcon(this, 72, 72, 96);
    makeHit(home, 60);
    home.on('pointerdown', () => {
      sfx.tap();
      this.scene.get('Mission').goHome();
    });
  }

  update(_time, delta) {
    // Time only counts while the game is visible.
    if (document.hidden) return;
    this.played += delta;
    if (this.played >= 5000) this.flushPlaytime();
  }

  flushPlaytime() {
    if (this.played > 0) app.addPlaySeconds(this.played / 1000);
    this.played = 0;
  }
}
