import { Graph } from './graph.js';
import { HELP } from './help.js';

/**
 * The state of one round, and the only one: where the child is, what is solved, and what is
 * going on right now. The map, the close-up view and the flow all read and change this object;
 * none of them keeps flags of its own.
 *
 * A round is always in exactly one phase:
 *
 *   intro     the greeting; nothing can be tapped yet
 *   map       the child chooses where to go
 *   walking   the figures are on their way along `route`
 *   obstacle  the close-up view of one obstacle (`active`)
 *   reward    the obstacle is solved: through the door or over the bridge, and down the slide
 *   home      the rest of the way is free; they walk home by themselves
 *   end       arrived; only "next" is left
 *
 * Every change goes through one of the methods below. A method that does not fit the current
 * phase changes nothing and returns false (or null), so a late tap or a timer that fires twice
 * cannot leave the round in a half state. A new round is a new object; nothing is carried over
 * and nothing of a round is stored.
 */
export const PHASES = ['intro', 'map', 'walking', 'obstacle', 'reward', 'home', 'end'];

export class Round {
  constructor(mission) {
    this.mission = mission;
    this.graph = new Graph(mission);
    this.phase = 'intro';
    this.at = mission.start;
    this.solved = new Set();
    this.route = null; // walking: { path, then } - `then` is the obstacle waiting at the end, or null
    this.active = null; // obstacle and reward: { obstacle, task, edge, from, to, mistakes, maxHelp }
    this.results = []; // what the learner model gets, one entry per finished task
  }

  /** The greeting is over. */
  begin() {
    if (this.phase !== 'intro') return false;
    this.phase = 'map';
    return true;
  }

  /**
   * The child tapped a place. Returns the route: { path, then }.
   * `path` are the node ids to walk. It ends in front of the first closed way, or at the place
   * itself. `then` is the obstacle waiting there as { obstacle, edge, to }, or null: a closed
   * bridge, the village whose obstacle locks the way on, or the tapped village when its own
   * obstacle is still closed. Walking back is always possible: an obstacle only locks the ways
   * behind it. Returns null when there is no way, when the child is already there with nothing
   * to do, or when it is not the time to walk.
   */
  walkTo(target) {
    if (this.phase !== 'map') return null;
    const full = this.graph.findPath(this.at, target, { solved: this.solved });
    if (!full) return null;
    const path = [full[0]];
    let then = null;
    for (let i = 1; i < full.length && !then; i++) {
      const edge = this.graph.edgeBetween(full[i - 1], full[i]);
      if (this.graph.isOpen(edge, this.solved)) path.push(full[i]);
      else then = this.blocker(edge, full[i - 1], full[i]);
    }
    if (!then) {
      const own = this.graph.openObstacle(target, this.solved);
      if (own) then = { obstacle: own, edge: null, to: target };
    }
    if (path.length === 1 && !then) return null;
    this.route = { path, then };
    this.phase = 'walking';
    return this.route;
  }

  /**
   * The child tapped a bridge. A closed bridge is reached from the bank that is nearer by open
   * ways (it opens from both banks) and solving it leads to the other bank. An open bridge is
   * simply crossed. Returns the route like `walkTo`, or null.
   */
  walkToBridge(edgeId) {
    if (this.phase !== 'map') return null;
    const edge = this.graph.edges.find((e) => e.id === edgeId);
    if (!edge?.obstacle) return null;
    const task = edge.obstacle.taskId;
    const ways = [edge.from, edge.to]
      .map((bank) => ({ bank, path: this.graph.findPath(this.at, bank, { solved: this.solved, avoidTask: task }) }))
      .filter((w) => w.path && !this.graph.walkable(w.path, this.solved).blockedBy)
      .sort((a, b) => this.graph.pathLength(a.path) - this.graph.pathLength(b.path));
    if (!ways.length) return this.walkTo(edge.from); // something else is in the way first
    const { bank, path } = ways[0];
    const far = this.graph.other(edge, bank);
    if (this.solved.has(task)) return this.walkTo(far);
    this.route = { path, then: { obstacle: edge.obstacle, edge: edge.id, to: far } };
    this.phase = 'walking';
    return this.route;
  }

  /** The obstacle that keeps `edge` closed when walking from `a` to `b`, and where solving it leads. */
  blocker(edge, a, b) {
    if (edge.obstacle && !this.solved.has(edge.obstacle.taskId)) return { obstacle: edge.obstacle, edge: edge.id, to: b };
    for (const node of [a, b]) {
      const own = this.graph.node(node).obstacles?.find((o) => edge.requires.includes(o.taskId) && !this.solved.has(o.taskId));
      if (own) return { obstacle: own, edge: null, to: node };
    }
    return null;
  }

  /**
   * The figures reached the end of the route. Opens the obstacle waiting there (phase
   * 'obstacle') or goes back to the map. Returns the new phase.
   */
  arrive() {
    if (this.phase !== 'walking') return null;
    const { path, then } = this.route;
    this.route = null;
    this.at = path[path.length - 1];
    if (!then) {
      this.phase = 'map';
      return this.phase;
    }
    this.active = { obstacle: then.obstacle, task: this.mission.tasks[then.obstacle.taskId], edge: then.edge, from: this.at, to: then.to, mistakes: 0, maxHelp: HELP.NONE };
    this.phase = 'obstacle';
    return this.phase;
  }

  /** A wrong answer at the obstacle. */
  mistake() {
    if (this.phase !== 'obstacle') return false;
    this.active.mistakes += 1;
    return true;
  }

  /** Help was given at the obstacle; the highest level is kept. */
  helped(level) {
    if (this.phase !== 'obstacle') return false;
    this.active.maxHelp = Math.max(this.active.maxHelp, level);
    return true;
  }

  /**
   * Is there a way home that does not need this obstacle? Then the child may leave it unsolved,
   * and Piko never solves it for the child (see core/help.js, `canFail`).
   */
  canAvoid() {
    if (this.phase !== 'obstacle') return false;
    return this.graph.findPath(this.at, this.mission.goal, { avoidTask: this.active.task.id }) !== null;
  }

  /** The obstacle is solved: its way stays open for the rest of the round. Returns the result. */
  solve() {
    if (this.phase !== 'obstacle') return null;
    this.solved.add(this.active.task.id);
    this.phase = 'reward';
    return this.finish(true);
  }

  /** The child leaves the obstacle unsolved to take another way. Returns the result. */
  leave() {
    if (this.phase !== 'obstacle') return null;
    const result = this.finish(false);
    this.active = null;
    this.phase = 'map';
    return result;
  }

  /** Through and down the slide: the child stands on the far side. */
  rewarded() {
    if (this.phase !== 'reward') return false;
    this.at = this.active.to;
    this.active = null;
    this.phase = 'map';
    return true;
  }

  /** The way home when nothing is left in between: node ids from here to the goal, or null. */
  wayHome() {
    return this.graph.freePath(this.at, this.mission.goal, this.solved);
  }

  /** Starts the run home. Returns the path, or null when the way is not free yet. */
  runHome() {
    if (this.phase !== 'map') return null;
    const path = this.wayHome();
    if (!path) return null;
    this.phase = 'home';
    return path;
  }

  /** Arrived at the goal. */
  arriveHome() {
    if (this.phase !== 'home') return false;
    this.at = this.mission.goal;
    this.phase = 'end';
    return true;
  }

  finish(solved) {
    const { task, mistakes, maxHelp } = this.active;
    const result = { skill: task.skill, taskType: task.type, difficulty: task.difficulty, role: task.role, eased: task.eased, solved, mistakes, maxHelp: solved ? maxHelp : Math.max(maxHelp, HELP.AVOID) };
    this.results.push(result);
    return result;
  }
}
