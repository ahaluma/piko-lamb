import { PlaceView } from '../PlaceView.js';
import { ring } from '../../view/draw.js';
import { sfx } from '../../core/sfx.js';

const PLANK_H = 46;

/**
 * Bridge, scene view: a river with the posts and rails of a bridge, but no deck. The deck is the
 * bridge's obstacle: the task is played on it (the planks of a pattern, the seesaw over the river),
 * so the scene shows one problem, and solving it is what makes the bridge walkable. Nobody stands
 * there. Every bridge looks the same; only the task differs. Piko says one short line ("The
 * bridge is broken."), nothing else: the gap shows what to do.
 * Reward: a chime, the rails and the deck bounce once, then both walk over the bridge.
 */
export class BridgeView extends PlaceView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H } = this;
    const river = ctx.land.river ?? { x1: W * 0.6, x2: W * 0.86 };
    this.river = river;
    this.deckY = H * 0.74;
    this.x0 = river.x1 - W * 0.07;
    this.x1 = Math.min(W - 20, river.x2 + W * 0.11);
    this.buildBridge();
  }

  area() {
    // Low props stay clear of the river (it gets wider towards the bottom).
    return { ...super.area(), floorX1: this.river.x1 - 70 };
  }

  pikoSpot() {
    return { x: this.x0 - this.W * 0.06, y: this.H * 0.8 };
  }

  deck() {
    return { x0: this.x0, x1: this.x1, y: this.deckY };
  }

  /** Up onto the mended bridge, across it, and down on the far bank. */
  exitPath() {
    return [
      { x: this.x0 + 20, y: this.deckY - 8 },
      { x: this.x1 - 20, y: this.deckY - 8 },
      this.exitSpot(),
    ];
  }

  buildBridge() {
    const { scene, x0, x1, deckY: y } = this;
    // Drawn below the walkers and the deck, so the child and Piko walk on it.
    const g = (this.frame = scene.add.graphics().setDepth(y - 42));
    g.fillStyle(0x6d4c41, 1);
    for (const x of [x0 - 6, x1 - 6]) g.fillRoundedRect(x, y - PLANK_H / 2 - 50, 12, PLANK_H + 90, 6);
    g.fillRoundedRect(x0 - 6, y - PLANK_H / 2 - 18, x1 - x0 + 12, 12, 6);
    g.fillRoundedRect(x0 - 6, y + PLANK_H / 2 + 6, x1 - x0 + 12, 12, 6);
  }

  /** The empty deck glows, and Piko says only that the bridge is broken. No instructions. */
  async intro() {
    ring(this.scene, (this.x0 + this.x1) / 2, this.deckY, { repeat: 1 }).setScale(2.2);
    await this.sayLine(() => [{ x: (this.x0 + this.x1) / 2, y: this.deckY, r: (this.x1 - this.x0) / 2 }]);
  }

  /** The bridge holds: a chime and one bounce, without words (rule 6). */
  async reward(_task) {
    sfx.chime();
    await this.wait(300);
    this.scene.tweens.add({ targets: this.frame, y: -10, duration: 140, yoyo: true, ease: 'Sine.easeOut' });
    ring(this.scene, (this.x0 + this.x1) / 2, this.deckY, { repeat: 0 }).setScale(2.6);
    await this.wait(900);
  }
}
