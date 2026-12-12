import Phaser from 'phaser';
import { keys } from './art.js';

/**
 * Detailed, living background for the scene view: sky, sun, drifting clouds, hills,
 * a meadow with flowers, butterflies and birds. Clouds, trees, bushes, grass and flowers are
 * Kenney pictures (see art.js); sky, sun, hills and meadow are drawn, region data sets the colors.
 * `river`: false, true, or { x1, x2 } as parts of the screen width (a place template sets it).
 * Returns { groundY } and, with a river, { river: { x1, x2 } } in pixels.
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
  const clouds = keys('background-elements', 'cloud');
  for (let i = 0; i < 5; i++) {
    const c = scene.add
      .image((W / 5) * i + Phaser.Math.Between(0, 120), H * (0.08 + (i % 2) * 0.1), Phaser.Utils.Array.GetRandom(clouds))
      .setScale(0.55 + (i % 3) * 0.15)
      .setAlpha(0.95)
      .setDepth(-90);
    scene.tweens.add({ targets: c, x: c.x + W + 200, duration: 90000 + i * 15000, repeat: -1, onRepeat: () => (c.x = -200) });
  }

  // Far and near hills
  const hills = scene.add.graphics().setDepth(-80);
  hills.fillStyle(forest ? 0x4e7d45 : 0xaed581, 1);
  for (let i = -1; i < 5; i++) hills.fillEllipse(i * W * 0.28 + 80, groundY + 30, W * 0.42, 260);
  hills.fillStyle(forest ? 0x3e6b37 : 0x9ccc65, 1);
  for (let i = -1; i < 4; i++) hills.fillEllipse(i * W * 0.36 + 220, groundY + 60, W * 0.5, 220);
  if (forest) {
    // A dark wall of pines on the far hills
    const pines = keys('foliage-pack', 'pine-');
    for (let i = 0; i < 26; i++) {
      const x = (i / 26) * W + Phaser.Math.Between(-10, 10);
      const y = groundY - 6 + Phaser.Math.Between(-30, 10);
      scene.add
        .image(x, y, Phaser.Utils.Array.GetRandom(pines))
        .setOrigin(0.5, 1)
        .setScale(Phaser.Math.FloatBetween(0.2, 0.3))
        .setTint(i % 2 ? 0x6f9a68 : 0x7fa877)
        .setDepth(-79);
    }
  } else {
    // Little trees on the far hills
    const trees = keys('foliage-pack', 'tree-');
    for (let i = 0; i < 9; i++) {
      const x = (i / 9) * W + 60;
      const y = groundY - 14 + (i % 3) * 8;
      scene.add.image(x, y, Phaser.Utils.Array.GetRandom(trees)).setOrigin(0.5, 1).setScale(0.16 + (i % 3) * 0.02).setDepth(-79);
    }
  }
  // A few bushes along the far edge of the meadow
  const bushes = keys('foliage-pack', 'bush-');
  for (let i = 0; i < 3; i++) {
    const x = W * (0.12 + i * 0.36) + Phaser.Math.Between(-40, 40);
    scene.add.image(x, groundY + 14, Phaser.Utils.Array.GetRandom(bushes)).setOrigin(0.5, 1).setScale(0.45).setDepth(-69);
  }

  // Meadow
  const ground = scene.add.graphics().setDepth(-70);
  const g1 = region.ground[1];
  const g0 = region.ground[0];
  ground.fillGradientStyle(g1, g1, g0, g0, 1);
  ground.fillRect(0, groundY, W, H - groundY);

  let riverInfo = null;
  if (river) {
    const x1 = W * (river.x1 ?? 0.36);
    const x2 = W * (river.x2 ?? 0.64);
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
  const grass = keys('foliage-pack', 'grass-');
  const flowers = keys('foliage-pack', 'flower-');
  for (let i = 0; i < 60; i++) {
    const x = Phaser.Math.Between(0, W);
    const y = Phaser.Math.Between(groundY + 10, H);
    if (riverInfo && x > riverInfo.x1 - 40 && x < riverInfo.x2 + 40) continue;
    const flower = i % 3 === 0;
    const near = (y - groundY) / (H - groundY); // things nearer the front are a little bigger
    scene.add
      .image(x, y, Phaser.Utils.Array.GetRandom(flower ? flowers : grass))
      .setOrigin(0.5, 1)
      .setScale((flower ? 0.26 : 0.3) * (0.7 + near * 0.5))
      .setDepth(-60);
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
