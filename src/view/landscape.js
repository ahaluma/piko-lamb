import Phaser from 'phaser';

/**
 * Detailed, living background for the scene view: sky, sun, drifting clouds, hills,
 * a meadow with flowers, butterflies and birds. Drawn in code; region data sets the colors.
 * Returns { groundY } and, with a river, { river: { x1, x2 } }.
 */
export function drawLandscape(scene, region, { river = false } = {}) {
  const { width: W, height: H } = scene.scale;
  const groundY = H * 0.56;
  const forest = region.id === 'forest';

  // Sky
  const sky = scene.add.graphics().setDepth(-100);
  sky.fillGradientStyle(0x81d4fa, 0x81d4fa, 0xe1f5fe, 0xe1f5fe, 1);
  sky.fillRect(0, 0, W, groundY + 40);

  // Sun with slowly turning rays
  const sun = scene.add.container(W * 0.86, H * 0.14).setDepth(-95);
  const rays = scene.add.graphics();
  rays.fillStyle(0xfff59d, 0.6);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    rays.fillTriangle(Math.cos(a - 0.12) * 58, Math.sin(a - 0.12) * 58, Math.cos(a + 0.12) * 58, Math.sin(a + 0.12) * 58, Math.cos(a) * 90, Math.sin(a) * 90);
  }
  const disc = scene.add.graphics();
  disc.fillStyle(0xfff176, 1);
  disc.fillCircle(0, 0, 50);
  disc.fillStyle(0xffffff, 0.4);
  disc.fillCircle(-14, -14, 16);
  sun.add([rays, disc]);
  scene.tweens.add({ targets: rays, angle: 360, duration: 40000, repeat: -1 });

  // Clouds
  for (let i = 0; i < 4; i++) {
    const c = scene.add.graphics({ x: (W / 4) * i + Phaser.Math.Between(0, 120), y: H * (0.08 + (i % 2) * 0.1) }).setDepth(-90);
    c.fillStyle(0xffffff, 0.95);
    const s = 0.7 + (i % 3) * 0.2;
    for (const [cx, cy, r] of [[0, 0, 30], [30, -12, 36], [64, 0, 28], [32, 10, 30]]) c.fillCircle(cx * s, cy * s, r * s);
    scene.tweens.add({ targets: c, x: c.x + W + 200, duration: 90000 + i * 15000, repeat: -1, onRepeat: () => (c.x = -200) });
  }

  // Far and near hills
  const hills = scene.add.graphics().setDepth(-80);
  hills.fillStyle(forest ? 0x4e7d45 : 0xaed581, 1);
  for (let i = -1; i < 5; i++) hills.fillEllipse(i * W * 0.28 + 80, groundY + 30, W * 0.42, 260);
  hills.fillStyle(forest ? 0x3e6b37 : 0x9ccc65, 1);
  for (let i = -1; i < 4; i++) hills.fillEllipse(i * W * 0.36 + 220, groundY + 60, W * 0.5, 220);
  if (forest) {
    for (let i = 0; i < 26; i++) {
      const x = (i / 26) * W + Phaser.Math.Between(-10, 10);
      const y = groundY - 10 + Phaser.Math.Between(-30, 10);
      const h = Phaser.Math.Between(70, 120);
      hills.fillStyle(i % 2 ? 0x2e5d2a : 0x356b31, 1);
      hills.fillTriangle(x - h * 0.3, y, x + h * 0.3, y, x, y - h);
    }
  } else {
    // Little trees on the far hills
    for (let i = 0; i < 9; i++) {
      const x = (i / 9) * W + 60;
      const y = groundY - 20 + (i % 3) * 8;
      hills.fillStyle(0x6d4c41, 1);
      hills.fillRect(x - 3, y - 18, 6, 18);
      hills.fillStyle(0x7cb342, 1);
      hills.fillCircle(x, y - 26, 16);
    }
  }

  // Meadow
  const ground = scene.add.graphics().setDepth(-70);
  const g1 = region.ground[1];
  const g0 = region.ground[0];
  ground.fillGradientStyle(g1, g1, g0, g0, 1);
  ground.fillRect(0, groundY, W, H - groundY);

  let riverInfo = null;
  if (river) {
    const x1 = W * 0.36;
    const x2 = W * 0.64;
    const water = scene.add.graphics().setDepth(-65);
    const pts = [];
    for (let i = 0; i <= 10; i++) pts.push({ x: x1 + Math.sin(i * 0.8) * 14 - (i / 10) * 30, y: groundY + (i / 10) * (H - groundY) });
    for (let i = 10; i >= 0; i--) pts.push({ x: x2 + Math.sin(i * 0.8 + 1) * 14 + (i / 10) * 30, y: groundY + (i / 10) * (H - groundY) });
    water.fillStyle(region.water, 1);
    water.fillPoints(pts, true);
    water.lineStyle(6, 0xffffff, 0.35);
    water.strokePoints(pts, true);
    // Sparkles drifting downstream
    for (let i = 0; i < 10; i++) {
      const sp = scene.add.ellipse(Phaser.Math.Between(x1 + 10, x2 - 10), groundY + Phaser.Math.Between(0, H - groundY), 26, 6, 0xffffff, 0.6).setDepth(-64);
      scene.tweens.add({ targets: sp, y: H + 20, alpha: 0.1, duration: Phaser.Math.Between(3500, 6000), repeat: -1, onRepeat: () => (sp.y = groundY) });
    }
    riverInfo = { x1, x2 };
  }

  // Grass tufts and flowers
  const deco = scene.add.graphics().setDepth(-60);
  for (let i = 0; i < 70; i++) {
    const x = Phaser.Math.Between(0, W);
    const y = Phaser.Math.Between(groundY + 10, H);
    if (riverInfo && x > riverInfo.x1 - 40 && x < riverInfo.x2 + 40) continue;
    deco.fillStyle(0x558b2f, 0.8);
    deco.fillTriangle(x - 6, y, x - 2, y - 14, x, y);
    deco.fillTriangle(x, y, x + 3, y - 18, x + 6, y);
    if (i % 3 === 0) {
      const color = [0xffeb3b, 0xffffff, 0xf48fb1, 0xce93d8][i % 4];
      deco.fillStyle(color, 1);
      for (let k = 0; k < 5; k++) deco.fillCircle(x + Math.cos(k * 1.256) * 5, y - 22 + Math.sin(k * 1.256) * 5, 4);
      deco.fillStyle(0xffa000, 1);
      deco.fillCircle(x, y - 22, 3);
    }
  }

  for (let i = 0; i < 3; i++) butterfly(scene, W, H, groundY, [0xff8a65, 0xba68c8, 0x4fc3f7][i]);
  for (let i = 0; i < 2; i++) bird(scene, W, H, i);

  return { groundY, river: riverInfo };
}

function butterfly(scene, W, H, groundY, color) {
  const b = scene.add.container(Phaser.Math.Between(80, W - 80), Phaser.Math.Between(groundY - 120, groundY + 60)).setDepth(-50);
  const left = scene.add.graphics();
  left.fillStyle(color, 1);
  left.fillEllipse(-8, -4, 16, 14);
  left.fillEllipse(-6, 7, 11, 10);
  const right = scene.add.graphics();
  right.fillStyle(color, 1);
  right.fillEllipse(8, -4, 16, 14);
  right.fillEllipse(6, 7, 11, 10);
  const body = scene.add.graphics();
  body.fillStyle(0x3e2723, 1);
  body.fillEllipse(0, 2, 4, 18);
  b.add([left, right, body]);
  scene.tweens.add({ targets: [left, right], scaleX: 0.25, duration: 120, yoyo: true, repeat: -1 });
  const wander = () => {
    scene.tweens.add({
      targets: b,
      x: Phaser.Math.Clamp(b.x + Phaser.Math.Between(-220, 220), 40, W - 40),
      y: Phaser.Math.Clamp(b.y + Phaser.Math.Between(-90, 90), groundY - 200, H - 40),
      duration: Phaser.Math.Between(2500, 4500),
      ease: 'Sine.easeInOut',
      onComplete: wander,
    });
  };
  wander();
}

function bird(scene, W, H, i) {
  const g = scene.add.graphics({ x: -60 - i * 200, y: H * (0.16 + i * 0.08) }).setDepth(-85);
  g.lineStyle(4, 0x37474f, 1);
  g.beginPath();
  g.moveTo(-14, 0);
  g.lineTo(-6, -6);
  g.lineTo(0, 0);
  g.lineTo(6, -6);
  g.lineTo(14, 0);
  g.strokePath();
  scene.tweens.add({ targets: g, scaleY: -0.6, duration: 260, yoyo: true, repeat: -1 });
  scene.tweens.add({ targets: g, x: W + 80, duration: 16000 + i * 5000, repeat: -1, delay: i * 4000, onRepeat: () => (g.x = -60) });
  scene.tweens.add({ targets: g, y: g.y + 20, duration: 1800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
}
