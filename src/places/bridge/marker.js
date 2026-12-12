import Phaser from 'phaser';

/**
 * Bridge, map marker: every bridge looks the same, wooden planks over the river with the middle
 * ones missing, whatever the task. The bridge itself can be tapped too (rule 25).
 * at = { edge, pos(id), onTap() }. Returns { open(animate) }: the missing planks drop in.
 */
export function bridgeMarker(scene, { edge, pos, onTap }) {
  const a = pos(edge.from);
  const b = pos(edge.to);
  const angle = Math.atan2(b.y - a.y, b.x - a.x);
  const PLANKS = 7;
  const HOLES = [2, 3, 4];
  const holes = [];
  const plank = (x, y) => scene.add.rectangle(x, y, 18, 26, 0xa1887f).setStrokeStyle(2, 0x6d4c41).setRotation(angle).setDepth(y);
  for (let i = 0; i < PLANKS; i++) {
    const t = 0.12 + (0.76 * i) / (PLANKS - 1);
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    if (HOLES.includes(i)) holes.push({ x, y, mark: scene.add.rectangle(x, y, 18, 26, 0x1a237e, 0.25).setStrokeStyle(2, 0xffffff, 0.8).setRotation(angle).setDepth(y) });
    else plank(x, y);
  }
  const zone = scene.add.zone((a.x + b.x) / 2, (a.y + b.y) / 2, 110, 110).setDepth(Math.min(a.y, b.y) - 100);
  zone.setInteractive({ hitArea: new Phaser.Geom.Circle(55, 55, 55), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true });
  zone.on('pointerdown', () => onTap?.());
  return {
    open: (animate = true) => {
      holes.forEach((h, i) => {
        h.mark.destroy();
        const p = plank(h.x, h.y);
        if (animate) {
          p.setScale(0);
          scene.tweens.add({ targets: p, scale: 1, duration: 300, delay: i * 120, ease: 'Back.easeOut' });
        }
      });
    },
  };
}
