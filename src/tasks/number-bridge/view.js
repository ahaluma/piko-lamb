import { PatternBridgeView } from '../pattern-bridge/view.js';
import { ring } from '../../view/draw.js';
import { speakNumber } from '../../core/i18n.js';
import { sfx } from '../../core/sfx.js';

/**
 * Number bridge, scene view: the pattern bridge with numbered planks.
 * Instead of a rhythm, the planks are counted aloud up to the first gap.
 */
export class NumberBridgeView extends PatternBridgeView {
  static lines = { hint: 'bridge.hintNumbers', wrong: 'bridge.wrongNumbers' };

  /** Counts the planks aloud from the start; stops with a ring at the first open gap. Returns the time it takes. */
  rhythm(_count, gap = 700) {
    gap = Math.max(gap, 650); // a number word needs time
    const L = this.params.sequence.length;
    let k = 0;
    for (let i = 0; i < L; i++) {
      if (!this.planks.has(i)) {
        this.scene.time.delayedCall(k * gap, () => ring(this.scene, this.spots[i].x, this.spots[i].y + 10, { repeat: 1 }).setScale(1.6));
        k += 1;
        break;
      }
      const plank = this.planks.get(i);
      const number = this.params.tokens[this.params.sequence[i]].number;
      this.scene.time.delayedCall(k * gap, () => {
        sfx.tap();
        speakNumber(number);
        this.scene.tweens.add({ targets: plank, y: this.spots[i].y - 18, duration: 130, yoyo: true });
      });
      k += 1;
    }
    return k * gap;
  }
}
