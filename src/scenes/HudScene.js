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

  /**
   * End of a round: a big round "next" button (an arrow, no text) at the bottom right.
   * A tap starts a new round on a new map.
   */
  showNext(onNext) {
    this.next?.destroy();
    const { width: W, height: H } = this.scale;
    const c = this.add.container(W - 120, H - 110);
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.18);
    g.fillCircle(4, 8, 72);
    g.fillStyle(0x43a047, 1);
    g.fillCircle(0, 0, 72);
    g.lineStyle(6, 0xffffff, 0.9);
    g.strokeCircle(0, 0, 64);
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(-20, -36, -20, 36, 38, 0);
    c.add(g);
    makeHit(c, 80);
    let used = false;
    c.on('pointerdown', () => {
      if (used) return;
      used = true;
      sfx.tap();
      this.tweens.killTweensOf(c);
      this.tweens.add({ targets: c, scale: 0, duration: 250, ease: 'Back.easeIn' });
      onNext();
    });
    c.setScale(0);
    this.tweens.add({ targets: c, scale: 1, duration: 400, ease: 'Back.easeOut', onComplete: () => this.tweens.add({ targets: c, scale: 1.1, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }) });
    this.next = c;
    // Keep it in the corner when the screen turns.
    const place = () => c.active && c.setPosition(this.scale.width - 120, this.scale.height - 110);
    this.scale.on('resize', place);
    this.events.once('shutdown', () => this.scale.off('resize', place));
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
