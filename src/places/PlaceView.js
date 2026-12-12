/**
 * Base class for the scene view of a place template (src/core/places.js): the structure (a node's
 * barrier with a hungry bear in front of it, a bridge), the reward and the way out. There is no helper
 * who explains: the place explains itself with pictures (rule 1).
 * Every place has exactly one need, its **obstacle** (`def.obstacle`): the hungry bear in front of the barrier
 * (`animal`, see animal()) or the bridge's missing deck (`deck`, see deck()). The task is
 * played *on* the obstacle, so a scene shows one problem, and solving it is what opens the way.
 * A task type says which obstacles it can be played on (`obstacles` in its logic); the generator
 * only puts it at places with such an obstacle. Its other props (a tree, a pile of planks) go into
 * `area()`, a free part of the scene.
 *
 * ctx = { def (the place data), region, node?, edge?, land ({ groundY, river }), hero,
 *         say(key, { point }) (Piko says a line) }
 *
 * Flow (EncounterScene): the child walks to pikoSpot(); intro() (the place draws attention to
 * itself, and Piko says the place's one short line `def.line`, if it has one); the task's
 * intro(), activate(), help(level); when the task is solved: reward(task) (no words from Piko,
 * rule 6), then the child and Piko walk along exitPath(), with atExitPoint(i) after each point,
 * through the opened barrier or over the mended bridge.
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
   * The place's hungry animal (see view/animal.js), or null: the obstacle of a place whose
   * obstacle is 'animal' (the station).
   */
  animal() {
    return null;
  }

  /** The need the task is played on: 'animal' or 'deck' (from the place data). */
  obstacle() {
    return this.def?.obstacle ?? null;
  }

  /** The missing deck of a crossing: { x0, x1, y }, or null. The task lays its pieces there. */
  deck() {
    return null;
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

  /** Called after the child reached point i of exitPath() (for example: a door that closes behind them). */
  async atExitPoint(_i) {}

  /** The child arrived: the place draws attention to itself; Piko says its one short line, if it has one. */
  async intro() {}

  /** Piko says the place's line (`def.line`, for example "The bridge is broken."), pointing at `point`. Returns when it is said. */
  sayLine(point) {
    if (!this.def?.line || !this.ctx.say) return Promise.resolve();
    return new Promise((resolve) => this.ctx.say(this.def.line, { point, onEnd: resolve }));
  }

  /** The task is solved: the place shows its reward, without words from Piko (rule 6). */
  async reward(_task) {}

  wait(ms) {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  tween(config) {
    return new Promise((resolve) => this.scene.tweens.add({ ...config, onComplete: resolve }));
  }
}
