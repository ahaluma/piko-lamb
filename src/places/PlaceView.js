/**
 * Base class for the scene view of a place template (src/core/places.js): the structure (a gate
 * with its ticket machine, a bridge), the reward and the way out. There is no character who asks:
 * the place explains itself with pictures (rule 1), and Piko says the question once in a few words.
 * The math task (a TaskView, see src/tasks/README.md) is played inside `area()`, a free part of the
 * scene, so any task can be played at any place.
 *
 * ctx = { def (the place data), region, node?, edge?, land ({ groundY, river }), hero }
 *
 * Flow (EncounterScene): the child walks to pikoSpot(); intro() (the place draws attention to
 * itself); the task's intro(), activate(), help(level); when the task is solved: reward(task) (no
 * words, rule 6), then the child and Piko walk along exitPath(), with atExitPoint(i) after each
 * point, through the opened gate or over the mended bridge.
 */
export class PlaceView {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.def = ctx.def;
    this.W = scene.scale.width;
    this.H = scene.scale.height;
  }

  /** The free part of the scene for the task: { x0, x1, y0, y1, floorX1 }. Props that stand up keep left of x1 (the child and Piko stand right of it); low props along the bottom edge may reach floorX1. */
  area() {
    return { x0: this.W * 0.04, x1: this.W * 0.36, y0: this.H * 0.2, y1: this.H, floorX1: this.W * 0.7 };
  }

  /**
   * The place's own panel (a display with a button, see view/panel.js), or null. The gate's ticket
   * machine is one. A task that needs a panel puts up its own sign at panelSpot() when the place
   * has none.
   */
  panel() {
    return null;
  }

  /** Where a task may put up its own sign: { x, y, scale }. */
  panelSpot() {
    return { x: this.W * 0.36, y: this.H * 0.72, scale: 0.8 };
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

  /** The child arrived: the place draws attention to itself, without words. */
  async intro() {}

  /** The task is solved: the place shows its reward, without words (rule 6). */
  async reward(_task) {}

  wait(ms) {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  tween(config) {
    return new Promise((resolve) => this.scene.tweens.add({ ...config, onComplete: resolve }));
  }
}
