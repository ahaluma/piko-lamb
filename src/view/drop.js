/** Drop targets for the drag-and-drop block (drag.js). Pure, so it is tested without Phaser. */

/**
 * A drop target: `{ id, ...data, hit(x, y) }`, where `hit` returns the distance to the target's
 * centre when the point is inside, or null. Build them with `target.circle` and `target.box`;
 * the centre and size are read at drop time, so targets on a moving seesaw still work.
 */
export const target = {
  /** Inside a circle around `centre()`. */
  circle(id, centre, r, data = {}) {
    return {
      id,
      ...data,
      hit(x, y) {
        const c = centre();
        const d = Math.hypot(x - c.x, y - c.y);
        return d < r ? d : null;
      },
    };
  },
  /** Inside a box `{ x, y, w, h }` (centre and size) from `box()`. */
  box(id, box, data = {}) {
    return {
      id,
      ...data,
      hit(x, y) {
        const b = box();
        const inside = Math.abs(x - b.x) < b.w / 2 && Math.abs(y - b.y) < b.h / 2;
        return inside ? Math.hypot(x - b.x, y - b.y) : null;
      },
    };
  },
};

/** The nearest target that contains the point, or null. Pure, so it is tested without Phaser. */
export function findTarget(targets, x, y) {
  let best = null;
  let bestD = Infinity;
  for (const t of targets) {
    const d = t.hit(x, y);
    if (d != null && d < bestD) {
      best = t;
      bestD = d;
    }
  }
  return best;
}
