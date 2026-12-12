import matchAmountLevels from '../../data/tasks/match-amount.json';
import matchNumeralLevels from '../../data/tasks/match-numeral.json';
import completeAmountLevels from '../../data/tasks/complete-amount.json';
import { arrange } from '../../core/amounts.js';

/**
 * The amount tasks of the automatic door. The door is the obstacle (src/obstacles/door); a task
 * only says what the display shows and how the machine starts:
 *
 * - match-amount:    the display shows balls; throw in as many.
 * - match-numeral:   the display shows a digit; on the lowest level the amount is under it,
 *                    later the amount only appears when the answer is compared.
 * - complete-amount: like match-amount, but some balls are already in the machine.
 *
 * params: { target, already, basket, tube, display: { numeral, amount, layout, spots } }
 *   target:  how many balls the machine must hold
 *   already: how many it holds at the start (and again after a wrong answer)
 *   basket:  how many lie in the basket; always more than needed, so too many is possible
 *   tube:    'glass' (the balls inside are seen) or 'covered' (the child keeps count)
 *   display: numeral - a digit is shown; amount - 'shown' or 'after' (only when compared);
 *            spots - where the balls of the amount sit (see core/amounts.js)
 *
 * `eased` (the child struggled, see core/learner.js) takes the lower half of the level's numbers.
 */
function amountTask({ id, skill, levels, numeral = false }) {
  return {
    id,
    skills: [skill],
    obstacles: ['door'],
    generate({ difficulty, rng, eased = false }) {
      const lvl = levels[difficulty] ?? levels[1];
      const max = eased ? Math.max(lvl.min, Math.floor((lvl.min + lvl.max) / 2)) : lvl.max;
      const target = rng.int(lvl.min, max);
      const already = lvl.alreadyMax ? rng.int(1, Math.min(lvl.alreadyMax, target - 1)) : 0;
      return {
        target,
        already,
        basket: target - already + lvl.spare,
        tube: lvl.tube,
        display: { numeral, amount: lvl.amount ?? 'shown', layout: lvl.layout, spots: arrange(target, lvl.layout, rng) },
      };
    },
  };
}

export const matchAmount = amountTask({ id: 'match-amount', skill: 'count', levels: matchAmountLevels.levels });
export const matchNumeral = amountTask({ id: 'match-numeral', skill: 'numeral-set', levels: matchNumeralLevels.levels, numeral: true });
export const completeAmount = amountTask({ id: 'complete-amount', skill: 'complete', levels: completeAmountLevels.levels });
