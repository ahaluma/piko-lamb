import config from '../../data/tasks/count-collect.json';
import completeConfig from '../../data/tasks/count-complete.json';
import numeralConfig from '../../data/tasks/count-numeral.json';

/** Checks a hand-over. Returns 'ok', 'more' or 'less'. */
function check(params, given) {
  if (given === params.count) return 'ok';
  return given < params.count ? 'more' : 'less';
}

/**
 * Count and collect: a guard at a station wants N items from the nearby source.
 * Level 1-3: the tray has numbered slots, so the child sees when it is right.
 * Without slots, the guard shows N dots and counts what the child hands over.
 */
export const countCollect = {
  id: 'count-collect',
  skills: ['count'],
  attachTo: ['station'],
  helper: 'guard',
  needsSource: true,
  lines: { ask: ['guard.request', 'guard.requestOne'], thanks: 'guard.thanks', other: ['guard.want', 'guard.wantOne', 'guard.less', 'guard.lessOne', 'guard.more'] },
  generate({ difficulty, rng, region }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    return { count, slots: lvl.slots, items: count + lvl.extra, item: region.source.item };
  },
  check,
};

/**
 * Complete (fill up to a total): some items already lie on the tray, the child brings the rest.
 * The guard counts the ones on the tray first, so the child can count on from there.
 */
export const countComplete = {
  id: 'count-complete',
  skills: ['complete'],
  attachTo: ['station'],
  helper: 'guard',
  needsSource: true,
  lines: { ask: ['guard.requestComplete', 'guard.requestOne'], thanks: 'guard.thanks', other: ['guard.want', 'guard.wantOne', 'guard.less', 'guard.lessOne', 'guard.more', 'guard.completeRest'] },
  generate({ difficulty, rng, region }) {
    const lvl = completeConfig.levels[difficulty] ?? completeConfig.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    const prefilled = Math.min(rng.int(lvl.preMin, lvl.preMax), count - 1);
    return { count, prefilled, slots: lvl.slots, items: count - prefilled + lvl.extra, item: region.source.item };
  },
  check,
};

/**
 * Digit and amount: like count-collect, but the guard's sign shows the digit instead of dots.
 * On level 1 the guard also says the number; later the child has to read the digit.
 */
export const countNumeral = {
  id: 'count-numeral',
  skills: ['numeral-set'],
  attachTo: ['station'],
  helper: 'guard',
  needsSource: true,
  lines: { ask: ['guard.requestNumeral', 'guard.request', 'guard.requestOne'], thanks: 'guard.thanks', other: ['guard.want', 'guard.wantOne', 'guard.less', 'guard.lessOne', 'guard.more'] },
  generate({ difficulty, rng, region }) {
    const lvl = numeralConfig.levels[difficulty] ?? numeralConfig.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    return { count, numeral: true, sayNumber: lvl.say, slots: lvl.slots, items: count + lvl.extra, item: region.source.item };
  },
  check,
};
