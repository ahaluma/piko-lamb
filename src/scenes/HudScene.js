import Phaser from 'phaser';
import { sfx } from '../core/sfx.js';
import { app } from '../app.js';
import { ensureFullscreen } from '../services/screen.js';
import { nextButton } from '../view/paint.js';

const HOME = { x: 76, y: 76, r: 46, hit: 62 };

/** On top of everything: the Home button, the only control outside the game world. It also counts play time. */
export class HudScene extends Phaser.Scene {
  constructor() {
    super({ key: 'Hud', active: true }); // runs from the start, on top of whatever scene shows
  }

  create() {
    this.played = 0;
    this.next = null;
    this.events.once('shutdown', () => this.flushPlaytime());
    const g = this.add.graphics();
    g.fillStyle(0x000000, 0.16);
    g.fillCircle(HOME.x + 3, HOME.y + 6, HOME.r);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(HOME.x, HOME.y, HOME.r);
    // A little house: roof and walls with a door.
    g.fillStyle(0xef6c57, 1);
    g.fillTriangle(HOME.x - 28, HOME.y - 4, HOME.x, HOME.y - 30, HOME.x + 28, HOME.y - 4);
    g.fillStyle(0x4e8fd9, 1);
    g.fillRoundedRect(HOME.x - 20, HOME.y - 6, 40, 30, 5);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(HOME.x - 6, HOME.y + 6, 12, 18, 3);
    const zone = this.add.zone(HOME.x, HOME.y, HOME.hit * 2, HOME.hit * 2).setInteractive({ useHandCursor: true });
    zone.once('pointerdown', () => {
      sfx.tap();
      app.onExit();
    });
    // Any other tap brings fullscreen back if the child left it.
    this.input.on('pointerdown', () => ensureFullscreen());
  }

  /** End of a round: a big round "next" button (an arrow, no text) at the bottom right. */
  showNext(onNext) {
    this.next?.destroy();
    const place = () => [this.scale.width - 120, this.scale.height - 110];
    const c = nextButton(this, ...place()).setScale(0);
    const zone = this.add.zone(0, 0, 180, 180).setInteractive({ useHandCursor: true });
    c.add(zone);
    zone.once('pointerdown', () => {
      sfx.tap();
      c.destroy();
      this.next = null;
      onNext();
    });
    this.tweens.add({ targets: c, scale: 1, duration: 400, ease: 'Back.easeOut', onComplete: () => c.active && this.tweens.add({ targets: c, scale: 1.1, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }) });
    this.next = c;
    const move = () => c.active && c.setPosition(...place());
    this.scale.on('resize', move);
    c.once('destroy', () => this.scale.off('resize', move));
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
