/**
 * Help ladder for one active task. Pure logic, the scene drives it.
 *
 * 1 gentle hint: highlight what matters
 * 2 simplify: same task, easier
 * 3 demonstrate: Piko shows the solution step by step
 * 4 avoid: suggest another route, the task comes back later
 *
 * A mistake or a long pause climbs one level. Activity resets the pause timer.
 *
 * `canFail`: the place has a way around it. Then Piko does not solve it for the child: after
 * simplify comes avoid, and the child may fail here and try the other way.
 */
export const HELP = { NONE: 0, HINT: 1, SIMPLIFY: 2, DEMONSTRATE: 3, AVOID: 4 };

export class HelpLadder {
  constructor({ idleMs = 8000, onLevel = () => {}, canFail = false } = {}) {
    this.idleMs = idleMs;
    this.canFail = canFail;
    this.onLevel = onLevel;
    this.level = HELP.NONE;
    this.idle = 0;
    this.paused = false;
  }

  activity() {
    this.idle = 0;
  }

  mistake() {
    this.idle = 0;
    this.escalate();
  }

  tick(dtMs) {
    if (this.paused) return;
    this.idle += dtMs;
    if (this.idle >= this.idleMs) {
      this.idle = 0;
      this.escalate();
    }
  }

  escalate() {
    if (this.level >= HELP.AVOID) {
      // Stay on the last level but remind again.
      this.onLevel(this.level);
      return;
    }
    this.level += 1;
    if (this.canFail && this.level === HELP.DEMONSTRATE) this.level = HELP.AVOID;
    this.onLevel(this.level);
  }
}
