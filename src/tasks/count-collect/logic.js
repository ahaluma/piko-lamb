import config from '../../data/tasks/count-collect.json';

/**
 * Count and collect: a guard at a station wants N items from the nearby source.
 * Level 1-2: the tray has exactly N slots, so the child sees when it is right.
 * Level 3: no slots, the guard shows N dots and counts what the child hands over.
 */
export const countCollect = {
  id: 'count-collect',
  skills: ['count'],
  attachTo: ['station'],
  generate({ difficulty, rng, region }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    return { count, slots: lvl.slots, items: count + lvl.extra, item: region.source.item };
  },
  /** Checks a hand-over. Returns 'ok', 'more' or 'less'. */
  check(params, given) {
    if (given === params.count) return 'ok';
    return given < params.count ? 'more' : 'less';
  },
};
