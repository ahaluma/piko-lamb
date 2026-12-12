/**
 * Gate, map marker: a closed gate with its ticket machine beside it (nobody stands there).
 * at = { node, pos(id) }. Returns { open(animate) }: the bar swings up.
 */
export function gateMarker(scene, { node, pos }) {
  const p = pos(node.id);
  const c = scene.add.container(p.x, p.y).setDepth(p.y - 2);
  const g = scene.add.graphics();
  g.fillStyle(0x8d6e63, 1);
  g.fillRoundedRect(-44, -70, 10, 74, 4);
  g.fillRoundedRect(34, -70, 10, 74, 4);
  const bar = scene.add.graphics({ x: -39, y: -44 });
  bar.fillStyle(0xef5350, 1);
  bar.fillRoundedRect(0, -6, 80, 12, 5);
  bar.fillStyle(0xffffff, 1);
  for (let i = 0; i < 3; i++) bar.fillRect(12 + i * 24, -6, 9, 12);
  c.add([g, bar]);
  const m = scene.add.graphics({ x: p.x + 66, y: p.y + 4 }).setDepth(p.y + 4);
  m.fillStyle(0x1e88e5, 1);
  m.fillRoundedRect(-17, -62, 34, 62, 6);
  m.fillStyle(0xffffff, 1);
  m.fillRoundedRect(-12, -55, 24, 18, 4);
  m.fillStyle(0x66bb6a, 1);
  m.fillCircle(0, -24, 6);
  return {
    open: (animate = true) => {
      if (animate) scene.tweens.add({ targets: bar, angle: -80, duration: 600, ease: 'Back.easeOut' });
      else bar.setAngle(-80);
    },
  };
}
