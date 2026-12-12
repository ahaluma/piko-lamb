/**
 * Task type registry. The core only knows this interface, so new task types
 * (arithmetic, other subjects, ...) are added without touching the core.
 *
 * A task type is the math part of a scene. It is played at a place (a gate, a bridge; see
 * core/places.js), which brings the structure, its one broken part (the fixture) and the way out.
 * The task is played on that fixture, so a scene always shows one problem:
 * {
 *   id: string,
 *   skills: string[],              skills it trains
 *   attachTo: ('station'|'bridge')[],  graph slots (places) it can be played at
 *   fixtures: ('machine'|'deck')[],    the broken parts it can be played on; every place in
 *                                      attachTo must have one of them (rules test 1)
 *   generate({ difficulty, rng, region }) -> params   pure, serialisable
 *   needsSource: boolean           the task shows the region's source (the apple tree) next to it
 *   lines: { ask: key[], other: key[] }   what Piko says for this task (never on success)
 *   View: class (see src/tasks/README.md)       optional, the Phaser presentation
 * }
 */
const registry = new Map();

export function registerTaskType(def) {
  for (const key of ['id', 'skills', 'attachTo', 'generate']) {
    if (!def[key]) throw new Error(`Task type is missing "${key}"`);
  }
  registry.set(def.id, def);
}

export function getTaskType(id) {
  const t = registry.get(id);
  if (!t) throw new Error(`Unknown task type "${id}"`);
  return t;
}

export function allTaskTypes() {
  return [...registry.values()];
}

/** All task types that train `skill` and can be attached to `place`. */
export function taskTypesFor(types, skill, place) {
  return types.filter((t) => t.skills.includes(skill) && t.attachTo.includes(place));
}
