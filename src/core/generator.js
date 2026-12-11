import { createRng } from './random.js';
import { levelOf } from './learner.js';
import { taskTypesFor } from './tasks.js';

/**
 * Builds a mission (plain, serialisable data) from a mission template, the regions,
 * the learner model and the available task types.
 *
 * - The layout grows with the child: the newest layout the child has unlocked is used.
 * - Positions are jittered and maybe mirrored, so every round looks new.
 * - Each task slot gets a task type for its skill, with a difficulty from the learner
 *   model. Slots on detours carry a negative difficultyOffset: short routes are hard,
 *   detours are easy.
 */
export function generateMission({ template, regions, learner, taskTypes, skills, seed }) {
  const rng = createRng(seed);

  const unlocked = template.layouts.filter((l) => (l.minMissions ?? 0) <= learner.missionsCompleted);
  const newest = Math.max(...unlocked.map((l) => l.minMissions ?? 0));
  const layout = rng.pick(unlocked.filter((l) => (l.minMissions ?? 0) === newest));

  const regionId = rng.pick(template.regions);
  const region = regions[regionId];
  const mirror = rng.next() < 0.5 ? -1 : 1;

  const tasks = {};
  const makeTask = (slot, place, at) => {
    const candidates = taskTypesFor(taskTypes, slot.skill, place);
    if (!candidates.length) throw new Error(`No task type for skill "${slot.skill}" at ${place}`);
    const type = rng.pick(candidates);
    const maxLevel = skills[slot.skill]?.maxLevel ?? 3;
    const difficulty = clamp(levelOf(learner, slot.skill) + (slot.difficultyOffset ?? 0), 1, maxLevel);
    const id = `t-${at}`;
    tasks[id] = { id, type: type.id, skill: slot.skill, difficulty, at, params: type.generate({ difficulty, rng, region }) };
    return id;
  };

  const nodes = layout.nodes.map((n) => {
    const jitter = n.type === 'start' || n.type === 'goal' ? 0.1 : 0.3;
    const node = {
      id: n.id,
      type: n.type,
      x: n.pos[0] + rng.range(-jitter, jitter),
      y: mirror * n.pos[1] + rng.range(-jitter, jitter),
    };
    if (n.belongsTo) node.belongsTo = n.belongsTo;
    if (n.type === 'station') node.guard = rng.pick(region.guards).id;
    if (n.task) node.taskId = makeTask(n.task, n.type, n.id);
    return node;
  });
  const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));

  const edges = layout.edges.map((e, i) => {
    const a = byId[e.from];
    const b = byId[e.to];
    const edge = { id: `e${i}`, from: e.from, to: e.to, type: e.type, length: Math.hypot(a.x - b.x, a.y - b.y), requires: [] };
    if (e.gatedBy) edge.requires.push(byId[e.gatedBy].taskId);
    if (e.task) {
      edge.taskId = makeTask(e.task, e.type, edge.id);
      edge.requires.push(edge.taskId);
    }
    return edge;
  });

  return {
    templateId: template.id,
    layoutId: layout.id,
    seed,
    regionId,
    start: layout.nodes.find((n) => n.type === 'start').id,
    goal: layout.nodes.find((n) => n.type === 'goal').id,
    nodes,
    edges,
    tasks,
    state: { pikoAt: layout.nodes.find((n) => n.type === 'start').id, solved: [], progress: {} },
  };
}

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}
