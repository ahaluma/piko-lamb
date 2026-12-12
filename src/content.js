import skills from './data/skills.json';
import obstacles from './data/obstacles.json';
import playthings from './data/playthings.json';
import template from './data/missions/piko-lost.json';
import meadow from './data/regions/meadow.json';
import forest from './data/regions/forest.json';
import { createCatalog } from './core/catalog.js';
import { matchAmount, matchNumeral, completeAmount } from './tasks/amounts/logic.js';
import { patternRow } from './tasks/pattern-row/logic.js';
import { numberRow } from './tasks/number-row/logic.js';
import { balance } from './tasks/balance/logic.js';
import { shapes } from './tasks/shapes/logic.js';
import { orderSize } from './tasks/order-size/logic.js';
import { position } from './tasks/position/logic.js';
import { chance } from './tasks/chance/logic.js';

/**
 * Everything the game is made of, in one place: the data under src/data and the math of every
 * task type. To add a task type, write its folder under src/tasks and list it here.
 */
export const content = {
  skills,
  template,
  regions: { meadow, forest },
  catalog: createCatalog({
    obstacles,
    playthings,
    taskTypes: [matchAmount, matchNumeral, completeAmount, patternRow, numberRow, balance, shapes, orderSize, position, chance],
  }),
};
