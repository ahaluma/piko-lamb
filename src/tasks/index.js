import { registerTaskType } from '../core/tasks.js';
import { countCollect } from './count-collect/logic.js';
import { CountCollectView } from './count-collect/view.js';
import { patternBridge } from './pattern-bridge/logic.js';
import { PatternBridgeView } from './pattern-bridge/view.js';

/** Registers all task types. To add a new one, create a folder like these and register it here. */
export function registerAllTaskTypes() {
  registerTaskType({ ...countCollect, View: CountCollectView });
  registerTaskType({ ...patternBridge, View: PatternBridgeView });
}
