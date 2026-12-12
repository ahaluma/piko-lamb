import { registerTaskType } from '../core/tasks.js';
import { countCollect, countComplete, countNumeral } from './count-collect/logic.js';
import { CountCollectView } from './count-collect/view.js';
import { patternRow } from './pattern-row/logic.js';
import { PatternRowView } from './pattern-row/view.js';
import { numberRow } from './number-row/logic.js';
import { NumberRowView } from './number-row/view.js';
import { balance } from './balance/logic.js';
import { BalanceView } from './balance/view.js';
import { shapes } from './shapes/logic.js';
import { ShapesView } from './shapes/view.js';
import { orderSize } from './order-size/logic.js';
import { StairsView } from './order-size/view.js';
import { position } from './position/logic.js';
import { PlanView } from './position/view.js';
import { chance } from './chance/logic.js';
import { ChanceView } from './chance/view.js';

/** Registers all task types. To add a new one, create a folder like these and register it here. */
export function registerAllTaskTypes() {
  registerTaskType({ ...countCollect, View: CountCollectView });
  registerTaskType({ ...countComplete, View: CountCollectView });
  registerTaskType({ ...countNumeral, View: CountCollectView });
  registerTaskType({ ...patternRow, View: PatternRowView });
  registerTaskType({ ...numberRow, View: NumberRowView });
  registerTaskType({ ...balance, View: BalanceView });
  registerTaskType({ ...shapes, View: ShapesView });
  registerTaskType({ ...orderSize, View: StairsView });
  registerTaskType({ ...position, View: PlanView });
  registerTaskType({ ...chance, View: ChanceView });
}
