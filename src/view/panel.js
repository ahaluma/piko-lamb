import { pulse, wiggle } from './draw.js';

const SCREEN_Y = -235;
const INPUT_Y = -128;
const OUTPUT_Y = -40;

/**
 * A machine with a screen and a slot, like a real ticket machine: the screen shows what it wants
 * (dots, a digit with dots), and the child puts things into the slot one by one. It explains the
 * task by itself, with pictures, so no character has to ask (rule 1).
 *
 * The gate's ticket machine is one (it prints the ticket from its lower slot). A task that needs a
 * machine where the place has none puts up its own.
 *
 * A task draws its picture into `screen` (local coordinates, about 212 x 160 around 0, 0) and
 * decides what happens to the things put into the slot (inputPoint()).
 */
export class Panel {
  constructor(scene, x, y, { scale = 1 } = {}) {
    this.scene = scene;
    this.scale = scale;
    this.c = scene.add.container(x, y).setDepth(y).setScale(scale);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(0, 4, 200, 26);
    g.fillStyle(0x1e88e5, 1);
    g.fillRoundedRect(-122, -335, 244, 335, 24);
    g.fillStyle(0x1565c0, 1);
    g.fillRoundedRect(-122, -24, 244, 24, { tl: 0, tr: 0, bl: 24, br: 24 });
    // The screen.
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(-106, SCREEN_Y - 80, 212, 160, 18);
    // The hole things go into: big, dark and deep, with a bright yellow frame and arrows that
    // point into it, so it is plain where the apples go.
    g.fillStyle(0xffd54f, 1);
    g.fillRoundedRect(-80, INPUT_Y - 38, 160, 76, 26);
    g.fillStyle(0x0a1f44, 1);
    g.fillRoundedRect(-62, INPUT_Y - 22, 124, 44, 20);
    g.fillStyle(0x000000, 1);
    g.fillRoundedRect(-52, INPUT_Y - 12, 104, 28, 14);
    g.fillStyle(0xffffff, 0.95);
    g.fillTriangle(-116, INPUT_Y - 14, -116, INPUT_Y + 14, -90, INPUT_Y);
    g.fillTriangle(116, INPUT_Y - 14, 116, INPUT_Y + 14, 90, INPUT_Y);
    // The slot the ticket comes out of.
    g.fillRoundedRect(-52, OUTPUT_Y - 8, 104, 16, 8);
    this.c.add(g);
    this.screen = scene.add.container(0, SCREEN_Y);
    this.c.add(this.screen);
    this.mouth = scene.add.rectangle(0, INPUT_Y, 124, 44, 0xfff176, 0).setOrigin(0.5);
    this.c.add(this.mouth);
  }

  get x() {
    return this.c.x;
  }

  get y() {
    return this.c.y;
  }

  /** The slot glows: this is where things go in. */
  invite() {
    this.mouth.setFillStyle(0xfff176, 0.9);
    this.scene.tweens.add({ targets: this.mouth, alpha: { from: 1, to: 0.2 }, duration: 350, yoyo: true, repeat: 3, onComplete: () => this.mouth.setFillStyle(0xfff176, 0).setAlpha(1) });
  }

  /** Something went into the slot. */
  swallow() {
    pulse(this.scene, this.c, { scale: this.scale * 1.04, repeat: 0 });
  }

  /** Not right yet: the machine shakes a little. Visible, not punished. */
  shake() {
    wiggle(this.scene, this.c, { angle: 3, repeat: 3 });
  }

  /** Screen positions, for lighting things up (rule 26) and for things that go in or come out. */
  screenPoint() {
    return { x: this.c.x, y: this.c.y + SCREEN_Y * this.scale, r: 90 * this.scale };
  }

  inputPoint() {
    return { x: this.c.x, y: this.c.y + INPUT_Y * this.scale, r: 60 * this.scale };
  }

  slotPoint() {
    return { x: this.c.x, y: this.c.y + OUTPUT_Y * this.scale };
  }
}
