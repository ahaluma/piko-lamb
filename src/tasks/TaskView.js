/**
 * Base class for the scene view of a task: the math part of a scene, played at any place
 * (a station, a bridge, see src/places). The place draws the structure and the way out; the task
 * draws only its own props, inside ctx.area, large enough for small fingers. No helper explains:
 * the situation (the place's need) and the props explain the task with pictures. At most one
 * short line is said at the start (the animal's wish, the bridge's "it is broken"); help comes
 * only after a pause or mistakes.
 *
 * ctx = {
 *   task, node?, edge?, region, land ({ groundY, river }),
 *   place                      the place's id ('gate' for the station, 'bridge')
 *   area                       { x0, x1, y0, y1, floorX1 }: where the task may draw (see PlaceView.area)
 *   obstacle                    the place's one need the task is played on: 'animal' | 'deck'
 *   animal                     the place's hungry animal (view/animal.js), or null
 *   deck                       the place's missing deck { x0, x1, y }, or null
 *   piko                       { say(key | {key, params}, { point }), hop() }
 *   hero                       the child's character
 *   standSpot                  where the child stands at the start (the place's pikoSpot)
 *   walk(to)                   the child walks to { x, y } and Piko follows; returns a Promise
 *   progress                   saved partial progress, or undefined
 *   onActivity()               the child did something (resets the pause timer)
 *   onMistake()                a visible "doesn't fit" happened
 *   onProgress(progress)       save partial progress
 *   onSolved({ mistakes })     the task is solved; the place then shows its reward and opens the way
 * }
 *
 * Flow: the scene awaits intro(), calls activate(), and help(level) for levels 1 to 3. On success
 * the task only shows it, without words (rule 6), and calls onSolved.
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
   * Piko says a line of the task. `point`: what the line talks about (points, or a function that
   * returns them); those things light up while the line is spoken (rule 26). Lines say the
   * question, never the answer.
   */
  say(key, opts = {}) {
    this.ctx.piko.say(key, opts);
  }

  /** Introduces the task (speech, props appearing). Returns a promise. */
  async intro() {}

  activate() {
    this.active = true;
  }

  /**
   * Help levels (core/help.js): 1 hint (Piko's hand shows where, always right), 2 try (Piko has a
   * go at the math, right only about half the time, core/piko.js), 3 solve (the emergency
   * solution: always right, not Piko's skill, only where no other way is left; the task is then
   * solved so the game goes on). Level 4 is handled by the scene.
   */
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
