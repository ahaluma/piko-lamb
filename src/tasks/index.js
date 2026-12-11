import { registerTaskType } from '../core/tasks.js';
import { countCollect, countComplete, countNumeral } from './count-collect/logic.js';
import { CountCollectView } from './count-collect/view.js';
import { patternBridge } from './pattern-bridge/logic.js';
import { PatternBridgeView } from './pattern-bridge/view.js';
import { numberBridge } from './number-bridge/logic.js';
import { NumberBridgeView } from './number-bridge/view.js';
import { balanceBridge } from './balance-bridge/logic.js';
import { BalanceBridgeView } from './balance-bridge/view.js';

/** Registers all task types. To add a new one, create a folder like these and register it here. */
export function registerAllTaskTypes() {
  registerTaskType({ ...countCollect, View: CountCollectView });
  registerTaskType({ ...countComplete, View: CountCollectView });
  registerTaskType({ ...countNumeral, View: CountCollectView });
  registerTaskType({ ...patternBridge, View: PatternBridgeView });
  registerTaskType({ ...numberBridge, View: NumberBridgeView });
  registerTaskType({ ...balanceBridge, View: BalanceBridgeView });
}
