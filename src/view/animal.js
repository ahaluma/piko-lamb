import { speak } from '../core/i18n.js';
import { highlight } from './highlight.js';
import { pulse, wiggle, heart } from './draw.js';

const BUBBLE_Y = -440;
const BELLY_Y = -120;
const VOICE = { pitch: 0.75, rate: 0.85 }; // deeper and slower than Piko, so the child hears who speaks

/**
 * A hungry animal (a bear) that sits in the way: an obstacle that is the task (concept rule 29).
 * It is no helper and explains nothing: it says what it wants ("I'm hungry. Bring me five
 * apples, and I'll let you through."), shows it in a thought bubble, and the child puts things
 * straight onto the plate in front of it. Once the child stops, it matches what lies on the plate
 * to its bubble, one by one: exactly right, it eats and says thank you; otherwise it shakes its
 * head and says what it wants and whether that is too many or too few.
 *
 * A task draws the wanted things into `bubble` (local coordinates, about 212 x 160 around 0, 0),
 * and its plate around plate().
 */
export class HungryAnimal {
  constructor(scene, x, y, { scale = 1 } = {}) {
    this.scene = scene;
    this.scale = scale;
    this.c = scene.add.container(x, y).setDepth(y).setScale(scale);
    this.body = scene.add.container(0, 0);
    this.c.add(this.body);
    this.draw();
    this.buildBubble();
  }

  get x() {
    return this.c.x;
  }

  get y() {
    return this.c.y;
  }

  draw() {
    const { scene } = this;
    const fur = 0x8d6e63;
    const dark = 0x5d4037;
    const light = 0xd7ccc8;
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(0, 4, 200, 30);
    // legs, body, belly
    g.fillStyle(dark, 1);
    g.fillRoundedRect(-62, -60, 44, 64, 20);
    g.fillRoundedRect(18, -60, 44, 64, 20);
    g.fillStyle(fur, 1);
    g.fillEllipse(0, BELLY_Y, 180, 200);
    g.fillStyle(light, 1);
    g.fillEllipse(0, BELLY_Y + 12, 110, 130);
    // arms
    g.fillStyle(dark, 1);
    g.fillEllipse(-86, BELLY_Y - 10, 40, 90);
    g.fillEllipse(86, BELLY_Y - 10, 40, 90);
    // head with ears
    g.fillStyle(fur, 1);
    g.fillCircle(-56, -292, 26);
    g.fillCircle(56, -292, 26);
    g.fillStyle(light, 1);
    g.fillCircle(-56, -292, 13);
    g.fillCircle(56, -292, 13);
    g.fillStyle(fur, 1);
    g.fillCircle(0, -245, 70);
    // eyes, snout, nose
    g.fillStyle(0xffffff, 1);
    g.fillCircle(-24, -262, 10);
    g.fillCircle(24, -262, 10);
    g.fillStyle(0x000000, 1);
    g.fillCircle(-22, -260, 5);
    g.fillCircle(26, -260, 5);
    g.fillStyle(light, 1);
    g.fillEllipse(0, -222, 66, 48);
    g.fillStyle(0x3e2723, 1);
    g.fillEllipse(0, -236, 24, 15);
    this.body.add(g);
    // The mouth: a little open, it opens wide to eat.
    this.mouth = scene.add.ellipse(0, -210, 26, 12, 0x3e2723);
    this.body.add(this.mouth);
  }

  /** A thought bubble over the head, with little circles down to it. */
  buildBubble() {
    const { scene } = this;
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.08);
    g.fillRoundedRect(-112, BUBBLE_Y - 78, 230, 170, 40);
    g.fillStyle(0xffffff, 1);
    g.lineStyle(4, 0xd7ccc8, 1);
    g.fillRoundedRect(-116, BUBBLE_Y - 84, 232, 168, 40);
    g.strokeRoundedRect(-116, BUBBLE_Y - 84, 232, 168, 40);
    g.fillCircle(-84, BUBBLE_Y + 104, 14);
    g.strokeCircle(-84, BUBBLE_Y + 104, 14);
    g.fillCircle(-98, BUBBLE_Y + 130, 8);
    g.strokeCircle(-98, BUBBLE_Y + 130, 8);
    this.c.add(g);
    this.bubbleBg = g;
    this.bubble = scene.add.container(0, BUBBLE_Y);
    this.c.add(this.bubble);
  }

  /**
   * The animal says a line, in its own deeper voice. What the line talks about glows while it is
   * said (rule 26). Returns a promise that ends with the line.
   */
  say(key, { point } = {}) {
    this.talk();
    return new Promise((resolve) => speak(key, { ...VOICE, onEnd: resolve, onStart: point ? () => highlight(this.scene, point) : undefined }));
  }

  /** The mouth moves while it talks. */
  talk() {
    this.scene.tweens.add({ targets: this.mouth, scaleY: 2.2, duration: 160, yoyo: true, repeat: 3 });
  }

  /**
   * The animal is about to look at its plate: little thought dots appear one after another next
   * to its head, over `ms`. So the child sees that something is coming, and the wait is never
   * silent (concept rule 30). stopPondering() takes them away.
   */
  ponder(ms) {
    this.stopPondering();
    const { scene } = this;
    this.ponderDots = [0, 1, 2].map((i) => {
      const d = scene.add.circle(84 + i * 24, -330 - i * 22, 8 + i * 2, 0x8d6e63).setScale(0);
      this.c.add(d);
      scene.tweens.add({ targets: d, scale: 1, duration: 220, delay: (ms / 3) * i, ease: 'Back.easeOut' });
      return d;
    });
  }

  stopPondering() {
    for (const d of this.ponderDots ?? []) {
      this.scene.tweens.killTweensOf(d);
      d.destroy();
    }
    this.ponderDots = [];
  }

  /** Not the right amount: it shakes its head. Visible, not punished. */
  refuse() {
    wiggle(this.scene, this.body, { angle: 6, repeat: 3 });
  }

  /** Eats one thing: the mouth opens wide and closes. */
  bite() {
    this.scene.tweens.add({ targets: this.mouth, scaleX: 1.6, scaleY: 3, duration: 120, yoyo: true });
    pulse(this.scene, this.body, { scale: 1.03, repeat: 0 });
  }

  /** Full and happy: it hops, and hearts fly up. */
  happy() {
    const { scene } = this;
    scene.tweens.add({ targets: this.body, y: -26, duration: 170, yoyo: true, repeat: 1 });
    for (let i = 0; i < 3; i++) {
      const h = heart(scene, this.x + (i - 1) * 50, this.y - 330 * this.scale).setDepth(9400);
      scene.tweens.add({ targets: h, y: h.y - 90, alpha: 0, duration: 1100, delay: i * 150, onComplete: () => h.destroy() });
    }
  }

  /** The bubble goes away once it has what it wanted. */
  hideBubble() {
    this.scene.tweens.add({ targets: [this.bubble, this.bubbleBg], alpha: 0, duration: 400 });
  }

  /** Screen positions, for lighting things up (rule 26) and for handing things over. */
  bubblePoint() {
    return { x: this.c.x, y: this.c.y + BUBBLE_Y * this.scale, r: 100 * this.scale };
  }

  mouthPoint() {
    return { x: this.c.x, y: this.c.y - 210 * this.scale, r: 40 * this.scale };
  }

  /** Where its plate lies: in front of it, on the ground. The task draws the plate, centred on x, no lower than y. */
  plate() {
    return { x: this.c.x, y: this.c.y + 40 * this.scale };
  }

  /** The animal itself, as a drop target: what is dropped on it lands on its plate. */
  bodyPoint() {
    return { x: this.c.x, y: this.c.y + BELLY_Y * this.scale, r: 120 * this.scale };
  }
}
