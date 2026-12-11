import { speak } from '../core/i18n.js';
import { placeLine } from '../core/places.js';
import { drawGuard, makeHit, wiggle, heart } from '../view/draw.js';
import { Pointer } from '../view/pointer.js';

/**
 * Base class for the scene view of a place template (src/core/places.js): the structure (a gate,
 * a bridge), the helper who asks, the reward and the way out. The math task (a TaskView, see
 * src/tasks/README.md) is played inside `area()`, a free part of the scene, and talks through
 * `helper`, so any task can be played at any place.
 *
 * ctx = { def (the place data), region, node?, edge?, land ({ groundY, river }), hero }
 *
 * Flow (EncounterScene): the child walks to pikoSpot(); intro() (the helper turns to the child);
 * the task's intro(), activate(), help(level); when the task is solved: reward(task) (the
 * thank-you and the reward), then the child and Piko walk along exitPath(), with
 * atExitPoint(i) after each point, through the opened gate or over the mended bridge.
 */
export class PlaceView {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.def = ctx.def;
    this.W = scene.scale.width;
    this.H = scene.scale.height;
    /** Set by the scene: the task's reaction when the child taps the helper. */
    this.onHelperTap = null;
  }

  /** Puts the helper (a guard or a beaver, from the region data) into the scene, with its pointer (rule 26). */
  placeHelper(def, x, y, { scale = 1.6, pointerY = -90 } = {}) {
    const obj = drawGuard(this.scene, x, y, def).setScale(scale).setDepth(y);
    makeHit(obj, 60, { offsetY: -45 });
    obj.on('pointerdown', () => this.onHelperTap?.());
    this.helperObj = obj;
    this.pointer = new Pointer(this.scene, obj, { offsetY: pointerY });
    return obj;
  }

  /** What a task gets to talk and act through the helper. */
  get helper() {
    const obj = this.helperObj;
    return {
      obj,
      get x() {
        return obj.x;
      },
      get y() {
        return obj.y;
      },
      say: (key, opts) => this.say(key, opts),
      hop: () => this.hop(),
      wiggle: (opts) => wiggle(this.scene, obj, opts),
    };
  }

  /**
   * The helper speaks. `point`: what the line talks about (points, objects, or a function that
   * returns them); the pointer shows it while the line is spoken (rule 26).
   * A line can be phrased by the place: `<place>.<key>` is said instead of `<key>` when it exists.
   */
  say(key, { point, ...opts } = {}) {
    const line = placeLine(this.def.id, key);
    speak(line, point && this.pointer ? { ...opts, onStart: () => this.pointer.show(point) } : opts);
  }

  hop() {
    const h = this.helperObj;
    this.scene.tweens.add({ targets: h, y: h.y - 20, duration: 150, yoyo: true, repeat: 1 });
  }

  /** The free part of the scene for the task: { x0, x1, y0, y1, floorX1 }. Props that stand up keep left of x1 (the child and Piko stand right of it); low props along the bottom edge may reach floorX1. */
  area() {
    return { x0: this.W * 0.04, x1: this.W * 0.36, y0: this.H * 0.2, y1: this.H, floorX1: this.W * 0.7 };
  }

  /** Where the child stands during the task. */
  pikoSpot() {
    return { x: this.W * 0.48, y: this.H * 0.8 };
  }

  /** Past the right edge: there the child and Piko leave the picture (rule 24). */
  exitSpot() {
    return { x: this.W + 140, y: this.H * 0.8 };
  }

  /** The way out once the task is solved, through the opened structure, ending at exitSpot() (rule 24). */
  exitPath() {
    return [this.exitSpot()];
  }

  /** Called after the child reached point i of exitPath() (for example: the ticket goes into the box). */
  async atExitPoint(_i) {}

  /** The child arrived: the helper turns to the child and greets. */
  async intro() {
    wiggle(this.scene, this.helperObj, { angle: 6, repeat: 3 });
    if (this.def.hello) this.say(this.def.hello);
  }

  /** The task is solved: only the thank-you (rule 6), the helper hops, hearts fly. Subclasses add their reward. */
  async reward(_task) {
    this.say(this.def.thanks, { flush: true });
    const h = this.helperObj;
    this.scene.tweens.add({ targets: h, y: h.y - 40, duration: 200, yoyo: true, repeat: 2 });
    for (let i = 0; i < 4; i++) {
      const p = heart(this.scene, h.x + (i - 1.5) * 40, h.y - 200).setDepth(9500).setScale(1.6);
      this.scene.tweens.add({ targets: p, y: p.y - 90, alpha: 0, delay: i * 120, duration: 1000, onComplete: () => p.destroy() });
    }
  }

  wait(ms) {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  tween(config) {
    return new Promise((resolve) => this.scene.tweens.add({ ...config, onComplete: resolve }));
  }
}
