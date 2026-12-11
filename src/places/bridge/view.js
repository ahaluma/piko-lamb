import { PlaceView } from '../PlaceView.js';
import { pulse } from '../../view/draw.js';
import { sfx } from '../../core/sfx.js';

const PLANKS = 9;
const HOLES = [3, 4, 5];
const PLANK_H = 46;

/**
 * Bridge, scene view: a river with a wooden bridge whose middle planks are missing, and the
 * beaver on the child's bank. Every bridge looks the same; only the task differs.
 * Reward: the missing planks fly in one after another, then both walk over the bridge.
 */
export class BridgeView extends PlaceView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H } = this;
    const river = ctx.land.river ?? { x1: W * 0.7, x2: W * 0.86 };
    this.river = river;
    this.deckY = H * 0.74;
    this.x0 = river.x1 - 70;
    this.x1 = Math.min(W - 20, river.x2 + 70);
    this.step = (this.x1 - this.x0) / PLANKS;
    this.buildBridge();
    // The beaver waits on the child's bank, at the head of the bridge.
    this.placeHelper(ctx.region.bridgeKeeper, W * 0.6, H * 0.7, { scale: 1.6 });
  }

  area() {
    // Low props stay clear of the river (it gets wider towards the bottom).
    return { ...super.area(), floorX1: this.river.x1 - 70 };
  }

  /** Up onto the mended bridge, across it, and down on the far bank. */
  exitPath() {
    return [
      { x: this.x0 + 20, y: this.deckY - 8 },
      { x: this.x1 - 20, y: this.deckY - 8 },
      this.exitSpot(),
    ];
  }

  plankX(i) {
    return this.x0 + this.step * (i + 0.5);
  }

  buildBridge() {
    const { scene, x0, x1, deckY: y } = this;
    // Drawn below the walkers, so the child and Piko walk on it.
    const depth = y - 40;
    const g = scene.add.graphics().setDepth(depth);
    g.fillStyle(0x000000, 0.15);
    g.fillRect(x0, y + PLANK_H / 2 + 4, x1 - x0, 14);
    g.fillStyle(0x6d4c41, 1);
    for (const x of [x0 - 6, x1 - 6]) g.fillRoundedRect(x, y - PLANK_H / 2 - 50, 12, PLANK_H + 90, 6);
    g.fillRoundedRect(x0 - 6, y - PLANK_H / 2 - 18, x1 - x0 + 12, 12, 6);
    g.fillRoundedRect(x0 - 6, y + PLANK_H / 2 + 6, x1 - x0 + 12, 12, 6);
    this.planks = [];
    for (let i = 0; i < PLANKS; i++) {
      if (HOLES.includes(i)) continue;
      this.planks.push(this.drawPlank(i, depth + 1));
    }
  }

  drawPlank(i, depth) {
    const w = this.step - 6;
    const p = this.scene.add.rectangle(this.plankX(i), this.deckY, w, PLANK_H, 0xa1887f).setStrokeStyle(3, 0x6d4c41).setDepth(depth);
    return p;
  }

  /** Thank-you, then the missing planks fly in from the beaver, one after another. */
  async reward(task) {
    super.reward(task);
    await this.wait(500);
    const from = this.helperObj;
    for (const i of HOLES) {
      const plank = this.drawPlank(i, this.deckY - 39).setPosition(from.x, from.y - 60).setScale(0.4);
      await this.tween({ targets: plank, x: this.plankX(i), y: this.deckY, scale: 1, duration: 380, ease: 'Sine.easeInOut' });
      sfx.pop();
      pulse(this.scene, plank, { scale: 1.2, repeat: 0 });
      this.planks.push(plank);
    }
    // A little wave runs over the whole bridge.
    this.planks
      .sort((a, b) => a.x - b.x)
      .forEach((p, k) => this.scene.time.delayedCall(k * 70, () => this.scene.tweens.add({ targets: p, y: this.deckY - 12, duration: 120, yoyo: true })));
    await this.wait(900);
  }
}
