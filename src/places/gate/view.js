import { PlaceView } from '../PlaceView.js';
import { HungryAnimal } from '../../view/animal.js';
import { sfx } from '../../core/sfx.js';

/**
 * Station, scene view. A node is a black box: inside it stands a collection of obstacles, and
 * the way out is its barrier (the gate), which opens once every obstacle inside is cleared
 * (concept rule 29). So far a station holds one obstacle: a hungry bear that sits on the path in
 * front of the closed barrier. The bear is the task (it shows what it wants, the child puts the
 * fruit straight onto its plate); the barrier is no task of its own, only the node's way out,
 * closed or open.
 *
 * The barrier stands across the path, seen from the side: one post behind the path, one in front
 * of it, so the child and Piko visibly walk *through* it once it is open.
 * Reward: the fed bear gets up and steps off the path, the barrier swings open, and both walk
 * through it and out.
 */
export class GateView extends PlaceView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H } = this;
    this.pathY = H * 0.8;
    this.gateX = W * 0.86;
    this.buildGate();
    this.hungry = new HungryAnimal(scene, W * 0.68, this.pathY, { scale: 0.9 });
  }

  /** The free part, between the child and the bear: the tree grows there, close to the plate. */
  area() {
    const { W, H } = this;
    return { x0: W * 0.3, x1: W * 0.52, y0: H * 0.2, y1: H, floorX1: W * 0.52 };
  }

  /** The child stands back a little: the tree and the bear are both within reach of a drag. */
  pikoSpot() {
    return { x: this.W * 0.16, y: this.pathY };
  }

  animal() {
    return this.hungry;
  }

  /** Along the path, through the opened barrier, between its posts, and out. */
  exitPath() {
    return [{ x: this.gateX, y: this.pathY }, this.exitSpot()];
  }

  /** The fed bear steps off the path, then the barrier swings open. No words from Piko (rule 6). */
  async reward(_task) {
    const a = this.hungry;
    await this.wait(300);
    await this.tween({ targets: a.c, x: a.c.x + 40, y: this.H * 0.6, scale: 0.72, duration: 800, ease: 'Sine.easeInOut', onUpdate: () => a.c.setDepth(a.c.y) });
    sfx.chime();
    await this.tween({ targets: this.bar, angle: -88, duration: 700, ease: 'Back.easeOut' });
    await this.wait(150);
  }

  // ---------- building ----------

  /**
   * The barrier across the path: a back post (behind the path, drawn behind the child) and a
   * front post (in front of the path, drawn in front of the child), the red and white bar between
   * their tops. It turns up around the front post to open.
   */
  buildGate() {
    const { scene, gateX: x, pathY: y } = this;
    const post = (px, py, h, depth) => {
      const g = scene.add.graphics({ x: px, y: py }).setDepth(depth);
      g.fillStyle(0x000000, 0.14);
      g.fillEllipse(0, 4, 54, 16);
      g.fillStyle(0x8d6e63, 1);
      g.fillRoundedRect(-11, -h, 22, h + 4, 8);
      g.fillStyle(0x6d4c41, 1);
      g.fillCircle(0, -h - 4, 16);
      return g;
    };
    const back = { x: x + 60, y: y - 45, h: 175 };
    const front = { x: x - 60, y: y + 45, h: 185 };
    this.posts = [post(back.x, back.y, back.h, y - 50), post(front.x, front.y, front.h, y + 50)];
    // The bar, from the front post's top to the back post's top.
    const from = { x: front.x, y: front.y - front.h + 26 };
    const to = { x: back.x, y: back.y - back.h + 26 };
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    this.bar = scene.add.container(from.x, from.y).setDepth(y + 49).setRotation(Math.atan2(to.y - from.y, to.x - from.x));
    const g = scene.add.graphics();
    g.fillStyle(0xef5350, 1);
    g.fillRoundedRect(0, -12, len + 14, 24, 10);
    g.fillStyle(0xffffff, 1);
    for (let i = 0; i < 3; i++) g.fillRect(24 + i * ((len - 20) / 3), -12, 18, 24);
    this.bar.add(g);
  }
}
