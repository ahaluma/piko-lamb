import config from '../../data/tasks/count-collect.json';
import completeConfig from '../../data/tasks/count-complete.json';
import numeralConfig from '../../data/tasks/count-numeral.json';

/** Checks a hand-over. Returns 'ok', 'more' or 'less'. */
function check(params, given) {
  if (given === params.count) return 'ok';
  return given < params.count ? 'more' : 'less';
}

/**
 * Count and collect: the helper wants N items from the source that grows nearby.
 * Level 1-3: the tray has numbered slots, so the child sees when it is right.
 * Without slots, the helper shows N dots and counts what the child hands over.
 */
export const countCollect = {
  id: 'count-collect',
  skills: ['count'],
  attachTo: ['station'],
  fixtures: ['machine'], // played on the place's ticket machine (see PlaceView.fixture)
  needsSource: true,
  lines: { ask: ['count.request', 'count.requestOne'], other: ['count.want', 'count.wantOne', 'count.less', 'count.lessOne', 'count.more'] },
  generate({ difficulty, rng, region }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    return { count, slots: lvl.slots, items: count + lvl.extra, item: region.source.item };
  },
  check,
};

/**
 * Complete (fill up to a total): some items already lie on the tray, the child brings the rest.
 * The ones on the tray are counted first, so the child can count on from there.
 */
export const countComplete = {
  id: 'count-complete',
  skills: ['complete'],
  attachTo: ['station'],
  fixtures: ['machine'], // played on the place's ticket machine (see PlaceView.fixture)
  needsSource: true,
  lines: { ask: ['count.requestComplete', 'count.requestOne'], other: ['count.want', 'count.wantOne', 'count.less', 'count.lessOne', 'count.more', 'count.completeRest'] },
  generate({ difficulty, rng, region }) {
    const lvl = completeConfig.levels[difficulty] ?? completeConfig.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    const prefilled = Math.min(rng.int(lvl.preMin, lvl.preMax), count - 1);
    return { count, prefilled, slots: lvl.slots, items: count - prefilled + lvl.extra, item: region.source.item };
  },
  check,
};

/**
 * Digit and amount: like count-collect, but the helper's sign shows the digit instead of dots.
 * On level 1 the helper also says the number; later the child has to read the digit.
 */
export const countNumeral = {
  id: 'count-numeral',
  skills: ['numeral-set'],
  attachTo: ['station'],
  fixtures: ['machine'], // played on the place's ticket machine (see PlaceView.fixture)
  needsSource: true,
  lines: { ask: ['count.requestNumeral', 'count.request', 'count.requestOne'], other: ['count.want', 'count.wantOne', 'count.less', 'count.lessOne', 'count.more'] },
  generate({ difficulty, rng, region }) {
    const lvl = numeralConfig.levels[difficulty] ?? numeralConfig.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    return { count, numeral: true, sayNumber: lvl.say, slots: lvl.slots, items: count + lvl.extra, item: region.source.item };
  },
  check,
};
