/**
 * Station, map marker: only the node's barrier, closed or open. A node is a black box (concept
 * rule 29): the obstacles inside it (the hungry bear) and its task appear only in the scene view;
 * the map shows only whether the way through is still closed.
 *
 * The barrier stands across the path: its two posts sit on either side of the way, so the child
 * and Piko walk between them once it is open. `through` is the direction of the way at the node
 * (a unit vector on the screen); the post nearer the bottom is drawn in front of the walkers.
 * at = { node, pos(id), through? }. Returns { open(animate) }: the bar swings up.
 */
export function gateMarker(scene, { node, pos, through = { x: 1, y: 0 } }) {
  const p = pos(node.id);
  // Across the way, on the ground: the map is isometric (the ground is squashed to half its height
  // on the screen), so the perpendicular is taken on the ground and drawn back onto the screen.
  const g0 = { x: through.x, y: through.y * 2 };
  const perp = { x: -g0.y, y: g0.x / 2 };
  const pl = Math.hypot(perp.x, perp.y) || 1;
  const side = { x: (perp.x / pl) * 36, y: (perp.y / pl) * 36 };
  const ends = [
    { x: p.x + side.x, y: p.y + side.y },
    { x: p.x - side.x, y: p.y - side.y },
  ].sort((a, b) => a.y - b.y); // [back, front]
  const post = (at, depth) => {
    const g = scene.add.graphics({ x: at.x, y: at.y }).setDepth(depth);
    g.fillStyle(0x000000, 0.14);
    g.fillEllipse(0, 3, 22, 8);
    g.fillStyle(0x8d6e63, 1);
    g.fillRoundedRect(-5, -62, 10, 64, 4);
    g.fillStyle(0x6d4c41, 1);
    g.fillCircle(0, -64, 7);
    return g;
  };
  const [back, front] = ends;
  const posts = [post(back, back.y - 2), post(front, front.y + 2)];
  // The bar, from the front post's top to the back post's top; it turns up around the front post.
  const from = { x: front.x, y: front.y - 52 };
  const to = { x: back.x, y: back.y - 52 };
  const len = Math.hypot(to.x - from.x, to.y - from.y);
  const bar = scene.add.container(from.x, from.y).setDepth(front.y + 1).setRotation(Math.atan2(to.y - from.y, to.x - from.x));
  const g = scene.add.graphics();
  g.fillStyle(0xef5350, 1);
  g.fillRoundedRect(0, -5, len + 6, 10, 4);
  g.fillStyle(0xffffff, 1);
  for (let i = 0; i < 3; i++) g.fillRect(10 + i * ((len - 8) / 3), -5, 8, 10);
  bar.add(g);
  const openAngle = to.x >= from.x ? -88 : -92;
  return {
    posts,
    open: (animate = true) => {
      if (animate) scene.tweens.add({ targets: bar, angle: openAngle, duration: 600, ease: 'Back.easeOut' });
      else bar.setAngle(openAngle);
    },
  };
}
