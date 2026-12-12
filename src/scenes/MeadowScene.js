import Phaser from 'phaser';

/**
 * The empty meadow. It stands in for the map until the map is built (step 2 of the rebuild):
 * sky, sun and hills, nothing to do yet.
 */
export class MeadowScene extends Phaser.Scene {
  constructor() {
    super('Meadow');
  }

  create() {
    this.g = this.add.graphics();
    this.draw();
    this.scale.on('resize', this.draw, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.draw, this));
  }

  draw() {
    const { width: W, height: H } = this.scale;
    const g = this.g;
    g.clear();
    g.fillGradientStyle(0x7ec8f2, 0x7ec8f2, 0xd6f0fb, 0xd6f0fb, 1);
    g.fillRect(0, 0, W, H);
    g.fillStyle(0xfff3b0, 0.55);
    g.fillCircle(W * 0.82, H * 0.2, 86);
    g.fillStyle(0xffd54f, 1);
    g.fillCircle(W * 0.82, H * 0.2, 58);
    for (const [x, y, r, color] of [
      [0.18, 1.02, 0.52, 0xa5d86a],
      [0.78, 1.08, 0.6, 0x93cf5c],
      [0.46, 1.2, 0.72, 0x7fc24a],
    ]) {
      g.fillStyle(color, 1);
      g.fillEllipse(W * x, H * y, W * r * 2, H * r * 1.5, 96);
    }
  }
}
