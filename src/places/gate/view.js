import { PlaceView } from '../PlaceView.js';
import { HungryAnimal } from '../../view/animal.js';
import { sfx } from '../../core/sfx.js';

/**
 * Gate, scene view: a hungry animal stands in front of the closed gate (the child meets them in
 * that order, left to right). The animal is the gate's need, its fixture ('animal'): it wants
 * something to eat and opens the gate once it has exactly that. It is not a helper: it says what
 * it wants and how it feels, never how to get it.
 * Reward: the animal steps aside, the gate opens, and both walk through.
 */
export class GateView extends PlaceView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H } = this;
    this.hungry = new HungryAnimal(scene, W * 0.64, H * 0.84);
    this.gatePos = { x: W * 0.86, y: H * 0.8 };
    this.buildGate();
  }

  area() {
    return { ...super.area(), floorX1: this.hungry.x - 140 };
  }

  animal() {
    return this.hungry;
  }

  /** Through the opened gate and out. */
  exitPath() {
    return [{ x: this.gatePos.x, y: this.H * 0.8 }, this.exitSpot()];
  }

  /** Full and happy, the animal steps back from the way, and the gate swings open. No words from Piko (rule 6). */
  async reward(_task) {
    const a = this.hungry;
    await this.wait(400);
    await this.tween({ targets: a.c, y: this.H * 0.66, scale: 0.8, duration: 700, ease: 'Sine.easeInOut', onUpdate: () => a.c.setDepth(a.c.y) });
    sfx.chime();
    await this.tween({ targets: this.bar, angle: -80, duration: 700, ease: 'Back.easeOut' });
    await this.wait(200);
  }

  // ---------- building ----------

  buildGate() {
    const { scene, gatePos: p } = this;
    this.gate = scene.add.container(p.x, p.y).setDepth(p.y - 5);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.12);
    g.fillEllipse(0, 6, 200, 26);
    g.fillStyle(0x8d6e63, 1);
    g.fillRoundedRect(-92, -190, 22, 194, 8);
    g.fillRoundedRect(70, -190, 22, 194, 8);
    g.fillStyle(0x6d4c41, 1);
    g.fillCircle(-81, -194, 17);
    g.fillCircle(81, -194, 17);
    this.bar = scene.add.graphics({ x: -81, y: -120 });
    this.bar.fillStyle(0xef5350, 1);
    this.bar.fillRoundedRect(0, -14, 168, 28, 12);
    this.bar.fillStyle(0xffffff, 1);
    for (let i = 0; i < 3; i++) this.bar.fillRect(28 + i * 46, -14, 20, 28);
    this.gate.add([g, this.bar]);
  }
}
