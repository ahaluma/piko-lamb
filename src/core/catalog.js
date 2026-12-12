/**
 * The catalog: every building block the game can put into a round, looked up by id.
 *
 * - **Obstacle**: what blocks the way and carries a task. `at` says where it stands ('node' or
 *   'bridge'), `checks` when it looks at the answer ('button': the child says when it is done,
 *   'piece': every piece as it is put in, 'live': all the time), `reward` the plaything behind it.
 * - **Task type**: only the math. `{ id, skills, obstacles, generate({ difficulty, rng, region,
 *   age, eased }) }` plus its own checks. It names the obstacles it can be played on.
 * - **Plaything**: something in a node or on the way without a task (the slide).
 *
 * A task type whose obstacle is not in the catalog is simply never chosen, so the math of an
 * obstacle that is not built yet can already be there and tested.
 * Pure data and functions: no pictures. The views are looked up by the same ids.
 */
export function createCatalog({ obstacles, taskTypes, playthings = {} }) {
  const types = new Map(taskTypes.map((t) => [t.id, t]));
  const usable = (type, at) => type.obstacles.filter((id) => obstacles[id] && (!at || obstacles[id].at === at));
  return {
    obstacles,
    playthings,
    taskType: (id) => {
      const type = types.get(id);
      if (!type) throw new Error(`Unknown task type: ${id}`);
      return type;
    },
    taskTypes: () => [...taskTypes],
    /** Task types that train `skill` on an obstacle standing `at` ('node' or 'bridge'). */
    taskTypesFor: (skill, at) => taskTypes.filter((t) => t.skills.includes(skill) && usable(t, at).length > 0),
    /** The obstacles of the catalog a task type can be played on, optionally only those `at` a kind of place. */
    obstaclesFor: (type, at) => usable(type, at),
  };
}

/** Problems in the catalog (empty when it is fine); checked by a test, not at run time. */
export function checkCatalog(catalog, skills) {
  const problems = [];
  const ids = new Set();
  for (const type of catalog.taskTypes()) {
    if (ids.has(type.id)) problems.push(`task type ${type.id} is registered twice`);
    ids.add(type.id);
    if (!type.skills?.length) problems.push(`task type ${type.id} trains no skill`);
    for (const s of type.skills ?? []) if (!skills[s]) problems.push(`task type ${type.id}: unknown skill ${s}`);
    if (!type.obstacles?.length) problems.push(`task type ${type.id} names no obstacle`);
    if (typeof type.generate !== 'function') problems.push(`task type ${type.id} cannot generate a task`);
  }
  for (const [id, o] of Object.entries(catalog.obstacles)) {
    if (!['node', 'bridge'].includes(o.at)) problems.push(`obstacle ${id}: at must be node or bridge`);
    if (!['button', 'piece', 'live'].includes(o.checks)) problems.push(`obstacle ${id}: unknown checks ${o.checks}`);
    if (o.reward && !catalog.playthings[o.reward]) problems.push(`obstacle ${id}: unknown reward ${o.reward}`);
    if (!catalog.taskTypes().some((t) => t.obstacles.includes(id))) problems.push(`obstacle ${id} has no task`);
  }
  return problems;
}
