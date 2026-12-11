import { speak } from '../core/i18n.js';

/**
 * Base class for the scene view of a task (shown in EncounterScene).
 *
 * The view draws its own props on top of the landscape, in screen coordinates
 * (this.W x this.H), large enough for small fingers.
 *
 * ctx = {
 *   task, node?, edge?, region, land ({ groundY, river }),
 *   piko                       { say(key | {key, params}), hop() }
 *   progress                   saved partial progress, or undefined
 *   onActivity()               the child did something (resets the pause timer)
 *   onMistake()                a visible "doesn't fit" happened
 *   onProgress(progress)       save partial progress
 *   onSolved({ mistakes })     the task is solved
 * }
 *
 * Flow: the scene walks Piko to pikoSpot(), awaits intro(), calls activate(),
 * calls help(level) for levels 1 to 3, and after onSolved walks the child and Piko along exitPath(),
 * through the opened gate or over the bridge and out of the picture.
 */
export class TaskView {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.task = ctx.task;
    this.params = ctx.task.params;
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
  helperSay(key, { point, ...opts } = {}) {
    speak(key, point && this.pointer ? { ...opts, onStart: () => this.pointer.show(point) } : opts);
  }

  /** Where Piko stands during the task. */
  pikoSpot() {
    return { x: this.W * 0.15, y: this.H * 0.8 };
  }

  /** Where Piko walks to when the task is solved. */
  exitSpot() {
    return { x: this.W + 120, y: this.H * 0.8 };
  }

  /**
   * The way out once the task is solved: the points the child's character walks through, ending
   * at exitSpot(). It must lead through the opened gate or over the mended bridge (rule 24).
   */
  exitPath() {
    return [this.exitSpot()];
  }

  /** Introduces the task (speech, props appearing). Returns a promise. */
  async intro() {}

  activate() {
    this.active = true;
  }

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
