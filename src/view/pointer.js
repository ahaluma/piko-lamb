/**
 * A pointer: a big arrow that bobs next to a thing and points at it (concept rule 30). It shows
 * *what* is asked, *where* something goes (the next gap, the plate, the child's basket), never
 * *how* to solve it or the answer: it never points at the right piece. It stays until the place
 * is done or the pointer moves on, so the child sees the question again whenever they look up.
 *
 * pointer(scene, at, { from }) returns { move(at), hide(), show(), stop() }. `at` is { x, y, r }
 * (or a function returning it); `from` is the side the arrow comes from: 'above' (default),
 * 'below', 'left' or 'right'.
 */
const ANGLE = { above: 0, below: 180, left: -90, right: 90 };
const OFFSET = { above: [0, -1], below: [0, 1], left: [-1, 0], right: [1, 0] };

export function pointer(scene, at, { from = 'above', depth = 9200 } = {}) {
  const c = scene.add.container(0, 0).setDepth(depth).setAlpha(0);
  const g = scene.add.graphics();
  // An arrow pointing down at (0, 0): a shaft and a head, yellow with a brown outline.
  g.lineStyle(5, 0x5d4037, 1);
  g.fillStyle(0xffd54f, 1);
  const pts = [
    { x: -12, y: -64 },
    { x: 12, y: -64 },
    { x: 12, y: -30 },
    { x: 28, y: -30 },
    { x: 0, y: 0 },
    { x: -28, y: -30 },
    { x: -12, y: -30 },
  ];
  g.fillPoints(pts, true);
  g.strokePoints(pts, true);
  const arrow = scene.add.container(0, 0, [g]).setAngle(ANGLE[from]);
  c.add(arrow);
  const [dx, dy] = OFFSET[from];
  const bob = scene.tweens.add({ targets: arrow, x: dx * 14, y: dy * 14, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

  let stopped = false;
  const place = (where) => {
    const p = typeof where === 'function' ? where() : where;
    if (!p) return false;
    const gap = (p.r ?? 30) + 8;
    c.setPosition(p.x + dx * gap, p.y + dy * gap);
    return true;
  };
  const show = () => {
    if (!stopped) scene.tweens.add({ targets: c, alpha: 1, duration: 250 });
  };
  const hide = () => scene.tweens.add({ targets: c, alpha: 0, duration: 200 });
  if (place(at)) show();

  return {
    move(where) {
      if (stopped) return;
      if (place(where)) show();
      else hide();
    },
    hide,
    show,
    stop() {
      if (stopped) return;
      stopped = true;
      bob.stop();
      scene.tweens.add({ targets: c, alpha: 0, duration: 200, onComplete: () => c.destroy() });
    },
    get visible() {
      return !stopped && c.alpha > 0;
    },
  };
}
