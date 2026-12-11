/**
 * Base class for the Phaser presentation of a task.
 *
 * A view lives in the world for the whole mission. The mission scene activates it when
 * Piko arrives (or is blocked by it) and deactivates it when Piko walks away.
 *
 * ctx = {
 *   task, node?, edge?, mission, region,
 *   pos(nodeId) -> {x, y}          screen position of a node
 *   piko                           Piko actor (say, cheer)
 *   progress                       saved progress of this task, or undefined
 *   onActivity()                   the child did something (resets the pause timer)
 *   onMistake()                    a visible "doesn't fit" happened
 *   onProgress(progress)           save partial progress
 *   onSolved({ mistakes })         the task is solved
 * }
 */
export class TaskView {
  constructor(scene, ctx) {
    this.scene = scene;
    this.ctx = ctx;
    this.task = ctx.task;
    this.params = ctx.task.params;
    this.active = false;
    this.busy = false;
    this.solved = false;
    this.mistakes = 0;
  }

  /** Called when Piko arrives. `fromNodeId` is where Piko stands. */
  activate(_fromNodeId) {
    this.active = true;
  }

  deactivate() {
    this.active = false;
  }

  /** Help levels 1 (hint), 2 (simplify), 3 (demonstrate). Level 4 is handled by the scene. */
  help(_level) {}

  /** Node ids that belong to this task's zone: Piko can move between them without leaving it. */
  zone() {
    return [];
  }

  /** Screen points that decoration must keep clear of (trays, piles, signs). */
  reservedSpots() {
    return [];
  }

  /** World rectangle {x, y, w, h} of everything the child needs while the task is active. The camera zooms to it. */
  focusBounds() {
    return { x: 0, y: 0, w: 400, h: 300 };
  }

  /** Shows the solved state without animation (when a saved mission is resumed). */
  showSolved() {
    this.solved = true;
  }

  mistake() {
    this.mistakes += 1;
    this.ctx.onMistake();
  }

  /** Runs steps one after another with a delay. Returns a promise. */
  sequence(steps, gapMs) {
    return new Promise((resolve) => {
      steps.forEach((fn, i) => this.scene.time.delayedCall(i * gapMs, fn));
      this.scene.time.delayedCall(steps.length * gapMs, resolve);
    });
  }
}
