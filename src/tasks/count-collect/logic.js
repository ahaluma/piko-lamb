import config from '../../data/tasks/count-collect.json';
import completeConfig from '../../data/tasks/count-complete.json';
import numeralConfig from '../../data/tasks/count-numeral.json';

/** Checks what lies on the plate. Returns 'ok', 'more' or 'less'. */
function check(params, given) {
  if (given === params.count) return 'ok';
  return given < params.count ? 'more' : 'less';
}

/**
 * Count and collect: the hungry animal wants N items from the source that grows nearby.
 * Level 1-3: the plate has numbered places, so the child sees when it is right.
 * Without slots, the child counts alone; the bear eats only exactly N.
 */
export const countCollect = {
  id: 'count-collect',
  skills: ['count'],
  attachTo: ['station'],
  obstacles: ['animal'], // played on the place's hungry animal (see PlaceView.obstacle)
  checks: 'settle', // the bear looks once the child stops (view/settle.js, concept rule 29)
  needsSource: true,
  lines: { ask: ['count.request', 'count.requestOne'], other: ['count.hungry', 'count.tooMany', 'count.tooManyOne', 'count.tooFew', 'count.tooFewOne', 'count.thanks'] },
  generate({ difficulty, rng, region }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    return { count, slots: lvl.slots, items: count + lvl.extra, item: region.source.item };
  },
  check,
};

/**
 * Complete (fill up to a total): some items already lie on the plate, the child brings the rest.
 * The ones on the plate are counted first, so the child can count on from there.
 */
export const countComplete = {
  id: 'count-complete',
  skills: ['complete'],
  attachTo: ['station'],
  obstacles: ['animal'], // played on the place's hungry animal (see PlaceView.obstacle)
  checks: 'settle', // the bear looks once the child stops (view/settle.js, concept rule 29)
  needsSource: true,
  lines: { ask: ['count.request', 'count.requestOne'], other: ['count.hungry', 'count.tooMany', 'count.tooManyOne', 'count.tooFew', 'count.tooFewOne', 'count.thanks'] },
  generate({ difficulty, rng, region }) {
    const lvl = completeConfig.levels[difficulty] ?? completeConfig.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    const prefilled = Math.min(rng.int(lvl.preMin, lvl.preMax), count - 1);
    return { count, prefilled, slots: lvl.slots, items: count - prefilled + lvl.extra, item: region.source.item };
  },
  check,
};

/**
 * Digit and amount: like count-collect, but the bear's bubble shows the digit.
 * On level 1 the bear also says the number; later the child has to read the digit.
 */
export const countNumeral = {
  id: 'count-numeral',
  skills: ['numeral-set'],
  attachTo: ['station'],
  obstacles: ['animal'], // played on the place's hungry animal (see PlaceView.obstacle)
  checks: 'settle', // the bear looks once the child stops (view/settle.js, concept rule 29)
  needsSource: true,
  lines: { ask: ['count.requestNumeral', 'count.request', 'count.requestOne'], other: ['count.hungry', 'count.tooMany', 'count.tooManyOne', 'count.tooFew', 'count.tooFewOne', 'count.thanks'] },
  generate({ difficulty, rng, region }) {
    const lvl = numeralConfig.levels[difficulty] ?? numeralConfig.levels[1];
    const count = rng.int(lvl.min, lvl.max);
    return { count, numeral: true, sayNumber: lvl.say, slots: lvl.slots, items: count + lvl.extra, item: region.source.item };
  },
  check,
};
