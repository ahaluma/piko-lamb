import { registerTaskType } from '../core/tasks.js';
import { countCollect, countComplete, countNumeral } from './count-collect/logic.js';
import { CountCollectView } from './count-collect/view.js';
import { patternRow } from './pattern-row/logic.js';
import { PatternRowView } from './pattern-row/view.js';
import { numberRow } from './number-row/logic.js';
import { NumberRowView } from './number-row/view.js';
import { balance } from './balance/logic.js';
import { BalanceView } from './balance/view.js';

/** Registers all task types. To add a new one, create a folder like these and register it here. */
export function registerAllTaskTypes() {
  registerTaskType({ ...countCollect, View: CountCollectView });
  registerTaskType({ ...countComplete, View: CountCollectView });
  registerTaskType({ ...countNumeral, View: CountCollectView });
  registerTaskType({ ...patternRow, View: PatternRowView });
  registerTaskType({ ...numberRow, View: NumberRowView });
  registerTaskType({ ...balance, View: BalanceView });
}
