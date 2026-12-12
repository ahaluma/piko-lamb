import { makeHit } from './draw.js';
import { findTarget } from './drop.js';

export { target, findTarget } from './drop.js';

/**
 * Drag and drop, one building block for every task.
 *
 * A task makes a thing draggable with `draggable(view, obj, entry, opts)` and says where it may
 * be dropped with drop targets. On release the block finds the nearest target that contains the
 * drop point and hands it to the task's `onDrop(entry, target)` (or `null` when the thing was
 * dropped nowhere). What a drop means stays with the task: a gap checks the pattern, the
 * basket takes the fruit, the animal takes the basket.
 *
 * The block keeps the shared rules in one place:
 * - nothing moves while the task is busy, solved or not active yet,
 * - every grab and every drop is activity for the help ladder (it resets the pause timer),
 * - the hit area is at least MIN_HIT px in radius (rule 18), the dragged thing is drawn on top
 *   and can lift a little while held.
 *
 * entry: the task's own record of the thing; `entry.obj` and `entry.dragging` are set here.
 * opts:
 *   radius   hit radius (at least MIN_HIT)
 *   lift     scale while held (1 = no lift)
 *   canDrag  (entry) => false keeps this thing in place
 *   onStart  (entry) => called after a grab that is allowed
 *   onMove   (entry) => called while it is dragged (for things that go along, like the fruit in a basket)
 *   targets  (entry) => the drop targets right now, see `target`
 *   onDrop   (entry, target | null) => what the drop means
 */
export const MIN_HIT = 44;

export function draggable(view, obj, entry, { radius = MIN_HIT, lift = 1, canDrag = () => true, onStart, onMove, targets = () => [], onDrop }) {
  makeHit(obj, Math.max(MIN_HIT, radius), { draggable: true });
  entry.obj = obj;
  entry.dragging = false;
  obj.on('dragstart', () => {
    entry.dragging = view.active && !view.busy && !view.solved && canDrag(entry);
    if (!entry.dragging) return;
    view.ctx.onActivity();
    obj.setDepth(9000);
    if (lift !== 1) view.scene.tweens.add({ targets: obj, scale: lift, duration: 100 });
    onStart?.(entry);
  });
  obj.on('drag', (_p, x, y) => {
    if (!entry.dragging) return;
    obj.setPosition(x, y);
    onMove?.(entry);
  });
  obj.on('dragend', () => {
    if (!entry.dragging) return;
    entry.dragging = false;
    view.ctx.onActivity();
    if (lift !== 1) view.scene.tweens.add({ targets: obj, scale: 1, duration: 100 });
    onDrop(entry, findTarget(targets(entry), obj.x, obj.y));
  });
  return entry;
}
