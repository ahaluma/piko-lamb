import { ring } from './draw.js';

/**
 * The helper's pointer: a big pointing hand that comes out of the helper, points at what the
 * helper is talking about ("here", "over there", "these"), one target after another, and goes
 * back. It moves while the line is spoken (rule 26).
 *
 * Targets are { x, y, r }: the centre of the thing in screen coordinates and its half size. The
 * finger points up at its lower edge, or down at its upper edge when there is no room below.
 * A function is called at the moment of pointing, so moved objects are found.
 */
const TRAVEL_MS = 380;
const HOLD_MS = 900;

export class Pointer {
  constructor(scene, helper, { offsetY = -90 } = {}) {
    this.scene = scene;
    this.helper = helper;
    this.offsetY = offsetY;
    this.hand = drawPointingHand(scene).setVisible(false);
    this.busy = null;
  }

  /** Points at the targets one after another. */
  show(targets) {
    const H = this.scene.scale.height;
    const list = (typeof targets === 'function' ? targets() : targets ?? []).filter(Boolean).map((t) => {
      const r = t.r ?? 0;
      const below = t.y + r + 90 < H;
      return { x: t.x, y: below ? t.y + r + 4 : t.y - r - 4, angle: below ? 0 : 180 };
    });
    if (!list.length || !this.helper?.active) return;
    const { scene, hand, helper } = this;
    this.chain?.stop();
    const home = { x: helper.x, y: helper.y + this.offsetY };
    hand.setPosition(home.x, home.y).setScale(0.4).setAlpha(0).setAngle(0).setVisible(true);
    // The helper leans towards the first target.
    scene.tweens.add({ targets: helper, angle: list[0].x >= helper.x ? 6 : -6, duration: 200, yoyo: true, hold: list.length * HOLD_MS });
    const steps = [{ targets: hand, alpha: 1, scale: 1.3, duration: 200 }];
    for (const t of list) {
      const back = t.angle ? -14 : 14; // a little poke, away from the thing and back
      steps.push({ targets: hand, x: t.x, y: t.y, angle: t.angle, duration: TRAVEL_MS, ease: 'Sine.easeInOut', onComplete: () => ring(scene, t.x, t.y, { repeat: 0 }) });
      steps.push({ targets: hand, y: t.y + back, duration: 180, yoyo: true, repeat: 1 });
      steps.push({ targets: hand, y: t.y, duration: HOLD_MS - 720 });
    }
    steps.push({ targets: hand, x: home.x, y: home.y, alpha: 0, scale: 0.4, duration: TRAVEL_MS, onComplete: () => hand.setVisible(false) });
    this.chain = scene.tweens.chain({ targets: hand, tweens: steps });
  }

  destroy() {
    this.hand.destroy();
  }
}

/** A hand with the index finger up; the fingertip is at (0, 0). */
function drawPointingHand(scene) {
  const c = scene.add.container(0, 0).setDepth(9400);
  const g = scene.add.graphics();
  g.lineStyle(4, 0x5d4037, 1);
  g.fillStyle(0xffe0b2, 1);
  g.fillRoundedRect(-9, 0, 18, 44, 9); // finger
  g.strokeRoundedRect(-9, 0, 18, 44, 9);
  g.fillRoundedRect(-14, 30, 44, 46, 16); // palm
  g.strokeRoundedRect(-14, 30, 44, 46, 16);
  g.fillRoundedRect(-9, 24, 18, 22, 8); // finger again, over the palm edge
  c.add(g);
  return c;
}
