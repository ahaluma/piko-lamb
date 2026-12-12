import config from '../../data/tasks/order-size.json';

/**
 * Stairs bridge: a stair of blocks leads up over the river, but its steps are missing. Each step
 * needs a block one unit longer than the step before, built from the bottom up. Blocks of
 * different lengths lie mixed up above the bridge; a block that is too short or too long tips
 * over and rolls back. On levels 1 and 2 each block carries as many dots as it is units long
 * (rule 27: a length with its number); level 3 has closer lengths and no dots, and one block too many.
 */
export const orderSize = {
  id: 'order-size',
  skills: ['order-size'],
  attachTo: ['bridge'],
  obstacles: ['deck'],
  checks: 'piece', // every block is checked as it is put in (concept rule 29)
  needsSource: false,
  lines: { ask: [], other: [] }, // wordless: the bridge's own line says it is broken (rule 28)
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const lengths = Array.from({ length: lvl.steps }, (_, i) => lvl.first + i);
    const extra = [];
    for (let i = 0; i < lvl.extra; i++) extra.push(lvl.first > 1 && rng.next() < 0.5 ? lvl.first - 1 : lvl.first + lvl.steps);
    const blocks = rng.shuffle([...lengths, ...extra]).map((len, id) => ({ id, len }));
    return { lengths, blocks, unit: lvl.unit, dots: lvl.dots };
  },
  /** Does block `id` fit as step `step`? Exactly the length that step needs. */
  check(params, step, id) {
    return params.blocks[id]?.len === params.lengths[step];
  },
};
