import { PlaceView } from '../PlaceView.js';
import { HungryAnimal } from '../../view/animal.js';
import { sfx } from '../../core/sfx.js';

/**
 * Station, scene view: a narrow pass between two big rocks, and a hungry bear sits right in it.
 * The bear is the obstacle (rule 29: the obstacle is the task): the way is blocked by it, its
 * thought bubble shows what it wants, a plate lies in front of it, and once it has eaten exactly
 * that, it gets up and leaves the pass. There is no gate and nothing to carry: what the child
 * gives goes straight onto the bear's plate.
 *
 * The id stays `gate` (the station place), so rounds saved before still load.
 * Reward: the full bear gets up and trots away behind the rocks; then both walk through the pass.
 */
export class GateView extends PlaceView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H } = this;
    this.passX = W * 0.8;
    this.buildRocks();
    this.hungry = new HungryAnimal(scene, this.passX, H * 0.8, { scale: 0.9 });
  }

  /** The free part, between the child and the bear: the tree grows there, close to the plate. */
  area() {
    const { W, H } = this;
    return { x0: W * 0.36, x1: W * 0.6, y0: H * 0.2, y1: H, floorX1: W * 0.6 };
  }

  /** The child stands back a little: the tree and the bear are both within reach of a drag. */
  pikoSpot() {
    return { x: this.W * 0.2, y: this.H * 0.8 };
  }

  animal() {
    return this.hungry;
  }

  /** Through the pass, where the bear sat, and out. */
  exitPath() {
    return [{ x: this.passX, y: this.H * 0.8 }, this.exitSpot()];
  }

  /** Full and happy, the bear gets up and trots off behind the rocks. No words from Piko (rule 6). */
  async reward(_task) {
    const a = this.hungry;
    await this.wait(300);
    sfx.chime();
    await this.tween({ targets: a.c, y: a.c.y - 30, duration: 300, ease: 'Sine.easeOut' });
    await this.tween({ targets: a.c, x: this.W + 260, y: this.H * 0.6, scale: 0.6, duration: 1300, ease: 'Sine.easeIn', onUpdate: () => a.c.setDepth(this.rockDepth - 1) });
    a.c.setVisible(false);
    await this.wait(150);
  }

  // ---------- building ----------

  /** Two big rocks on either side of the pass; the bear sits between them. */
  buildRocks() {
    const { scene, W, H } = this;
    const rock = (x, y, w, h, flip) => {
      const g = scene.add.graphics({ x, y });
      g.fillStyle(0x000000, 0.14);
      g.fillEllipse(0, 6, w * 1.05, 34);
      g.fillStyle(0x8a8f98, 1);
      g.fillRoundedRect(-w / 2, -h, w, h, { tl: w * 0.45, tr: w * 0.3, bl: 18, br: 18 });
      g.fillStyle(0xa3a8b1, 1);
      g.fillRoundedRect(-w / 2 + (flip ? w * 0.35 : 14), -h + 18, w * 0.5, h * 0.45, w * 0.22);
      g.fillStyle(0x6f747d, 1);
      g.fillRoundedRect(-w / 2 + (flip ? 14 : w * 0.55), -h * 0.45, w * 0.3, h * 0.35, 20);
      return g;
    };
    this.rockDepth = H * 0.62;
    // Behind the bear (it sits in front of them, in the gap).
    this.rocks = [rock(this.passX - W * 0.15, H * 0.62, 190, 300, false), rock(this.passX + W * 0.15, H * 0.62, 210, 330, true)];
    for (const r of this.rocks) r.setDepth(this.rockDepth);
  }
}
