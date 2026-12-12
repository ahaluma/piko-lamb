/**
 * Station, map marker: the obstacle itself, as on the scene: a bear sitting in a narrow pass
 * between two rocks (rule 29). Once it has eaten, it has left the pass and the way is open. The
 * task (the tree, the fruit, the amount) is never drawn on the map.
 * at = { node, pos(id) }. Returns { open(animate) }: the bear leaves the pass.
 */
export function gateMarker(scene, { node, pos }) {
  const p = pos(node.id);
  const c = scene.add.container(p.x, p.y).setDepth(p.y - 2);
  const rocks = scene.add.graphics();
  rocks.fillStyle(0x8a8f98, 1);
  rocks.fillRoundedRect(-62, -58, 34, 62, { tl: 16, tr: 12, bl: 6, br: 6 });
  rocks.fillRoundedRect(28, -64, 36, 68, { tl: 12, tr: 16, bl: 6, br: 6 });
  rocks.fillStyle(0xa3a8b1, 1);
  rocks.fillRoundedRect(-56, -50, 14, 22, 7);
  rocks.fillRoundedRect(42, -56, 14, 24, 7);
  const bear = scene.add.graphics();
  bear.fillStyle(0x8d6e63, 1);
  bear.fillEllipse(0, -18, 46, 40);
  bear.fillCircle(-12, -48, 7);
  bear.fillCircle(12, -48, 7);
  bear.fillCircle(0, -38, 15);
  bear.fillStyle(0xd7ccc8, 1);
  bear.fillEllipse(0, -32, 14, 10);
  bear.fillEllipse(0, -14, 24, 24);
  bear.fillStyle(0x000000, 1);
  bear.fillCircle(-5, -42, 2);
  bear.fillCircle(5, -42, 2);
  bear.fillCircle(0, -35, 2.5);
  c.add([rocks, bear]);
  return {
    open: (animate = true) => {
      if (animate) scene.tweens.add({ targets: bear, x: 70, y: -40, scale: 0.6, alpha: 0, duration: 700, ease: 'Sine.easeIn' });
      else bear.setVisible(false);
    },
  };
}
