/**
 * "Checked once the child stops": one of the three ways an obstacle checks (concept rule 29).
 *
 * - per piece: every piece is checked the moment it is put in (a plank in a gap);
 * - live: the obstacle shows its state all the time (the seesaw tilts with every thing);
 * - once the child stops (this block): for an amount ("bring me five"), the obstacle waits until
 *   nothing was put in or taken out for a while, and only then looks. So the child counts and
 *   decides by themselves when it is enough; nothing stops them at the right number.
 *
 * settle(scene, fn, { ms, onArm, onCancel }) returns { arm(), cancel() }. arm() (re)starts the
 * wait after each change; any grab should cancel() it, so a child who is still busy is never
 * interrupted. onArm(ms) and onCancel() let the obstacle show that it is about to look, so the
 * wait is never silent (concept rule 30); onCancel() is also called when the wait ends.
 */
export const SETTLE_MS = 4000;

export function settle(scene, fn, { ms = SETTLE_MS, onArm, onCancel } = {}) {
  let timer = null;
  const cancel = () => {
    if (timer) onCancel?.();
    timer?.remove();
    timer = null;
  };
  return {
    arm() {
      cancel();
      onArm?.(ms);
      timer = scene.time.delayedCall(ms, () => {
        timer = null;
        onCancel?.();
        fn();
      });
    },
    cancel,
    get waiting() {
      return !!timer;
    },
  };
}
