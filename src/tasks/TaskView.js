/**
 * Base class for the scene view of a task: the math part of a scene, played at any place
 * (a gate, a bridge, see src/places). The place draws the structure, the helper and the way out;
 * the task draws only its own props, inside ctx.area, large enough for small fingers.
 *
 * ctx = {
 *   task, node?, edge?, region, land ({ groundY, river }),
 *   place                      the place's id ('gate', 'bridge')
 *   area                       { x0, x1, y0, y1, floorX1 }: where the task may draw (see PlaceView.area)
 *   helper                     { x, y, obj, say(key, { point }), hop(), wiggle() }: the character who asks
 *   piko                       { say(key | {key, params}) }
 *   hero                       the child's character
 *   progress                   saved partial progress, or undefined
 *   onActivity()               the child did something (resets the pause timer)
 *   onMistake()                a visible "doesn't fit" happened
 *   onProgress(progress)       save partial progress
 *   onSolved({ mistakes })     the task is solved; the place then says thank you and opens the way
 * }
 *
 * Flow: the place greets, the scene awaits intro(), calls activate(), calls help(level) for
 * levels 1 to 3, and onHelperTap() when the child taps the helper. On success the task only
 * shows it (no line: the place's thank-you is the only line, rule 6) and calls onSolved.
 */
export class TaskView {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.task = ctx.task;
    this.params = ctx.task.params;
    this.area = ctx.area;
    this.W = scene.scale.width;
    this.H = scene.scale.height;
    this.active = false;
    this.busy = false;
    this.solved = false;
    this.mistakes = 0;
  }

  /**
   * The helper speaks. `point`: what the line talks about (points, objects, or a function that
   * returns them); the helper's pointer shows it while the line is spoken (rule 26).
   */
  helperSay(key, opts = {}) {
    this.ctx.helper.say(key, opts);
  }

  /** The helper speaks and hops. */
  helperCall(key, opts = {}) {
    this.helperSay(key, opts);
    this.ctx.helper.hop();
  }

  /** Introduces the task (speech, props appearing). Returns a promise. */
  async intro() {}

  activate() {
    this.active = true;
  }

  /** The child tapped the helper. */
  onHelperTap() {}

  /** Help levels 1 (hint), 2 (simplify), 3 (demonstrate). Level 4 is handled by the scene. */
  help(_level) {}

  mistake() {
    this.mistakes += 1;
    this.ctx.onMistake();
  }

  wait(ms) {
    return new Promise((resolve) => this.scene.time.delayedCall(ms, resolve));
  }

  /** Runs steps one after another with a delay. Returns a promise. */
  sequence(steps, gapMs) {
    return new Promise((resolve) => {
      steps.forEach((fn, i) => this.scene.time.delayedCall(i * gapMs, fn));
      this.scene.time.delayedCall(steps.length * gapMs, resolve);
    });
  }
}
