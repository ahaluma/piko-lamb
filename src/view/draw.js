import Phaser from 'phaser';
import { dotRows } from './dots.js';

export { dotRows };
import { digits } from '../core/i18n.js';

/**
 * Procedural drawings, so the prototype needs no image assets.
 * Every function returns a Container positioned at (x, y), with its "feet" at (0, 0).
 */

/** Makes a Container tappable/draggable with a generous circular hit area. */
export function makeHit(obj, radius, { draggable = false, offsetY = 0 } = {}) {
  obj.setSize(radius * 2, radius * 2);
  obj.setInteractive({
    hitArea: new Phaser.Geom.Circle(radius, radius + offsetY, radius),
    hitAreaCallback: Phaser.Geom.Circle.Contains,
    draggable,
    useHandCursor: true,
  });
  return obj;
}

export function shadow(scene, w = 50, h = 16) {
  return scene.add.ellipse(0, 0, w, h, 0x000000, 0.18);
}

/** A woolly sheep. Piko is small and white, parents are bigger. */
export function drawSheep(scene, x, y, { scale = 1, wool = 0xffffff, face = 0x4e4a47 } = {}) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  // legs
  g.fillStyle(face, 1);
  for (const lx of [-14, -5, 6, 15]) g.fillRoundedRect(lx - 3, -14, 6, 16, 3);
  // wool body
  g.fillStyle(wool, 1);
  g.lineStyle(2, 0xd9d4cc, 1);
  const puffs = [[-18, -26, 13], [-6, -32, 14], [8, -32, 14], [19, -25, 12], [0, -20, 16], [-12, -18, 12], [12, -18, 12]];
  for (const [px, py, r] of puffs) g.fillCircle(px, py, r);
  // head
  g.fillStyle(face, 1);
  g.fillEllipse(24, -36, 22, 26);
  g.fillEllipse(14, -40, 12, 7);
  g.fillEllipse(34, -40, 12, 7);
  // wool tuft on head
  g.fillStyle(wool, 1);
  g.fillCircle(24, -48, 7);
  // eyes
  g.fillStyle(0xffffff, 1);
  g.fillCircle(20, -37, 4);
  g.fillCircle(28, -37, 4);
  g.fillStyle(0x000000, 1);
  g.fillCircle(21, -36, 2);
  g.fillCircle(29, -36, 2);
  // cheeks
  g.fillStyle(0xf48fb1, 0.8);
  g.fillCircle(17, -30, 2.5);
  g.fillCircle(31, -30, 2.5);
  c.add([shadow(scene, 56, 14), g]);
  c.setScale(scale);
  c.body = g;
  return c;
}

/** A friendly guard animal, described by region data (color, face color, ear style). */
export function drawGuard(scene, x, y, def) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(def.color, 1);
  // ears
  if (def.ears === 'long') {
    g.fillEllipse(-10, -92, 12, 40);
    g.fillEllipse(10, -92, 12, 40);
  } else if (def.ears === 'pointy') {
    g.fillTriangle(-22, -72, -8, -76, -18, -98);
    g.fillTriangle(22, -72, 8, -76, 18, -98);
  } else {
    g.fillCircle(-24, -66, 10);
    g.fillCircle(24, -66, 10);
  }
  // flat tail (beaver)
  if (def.tail !== undefined) {
    g.fillStyle(def.tail, 1);
    g.fillEllipse(-30, -8, 34, 16);
    g.lineStyle(2, 0x3e2723, 0.5);
    for (const dx of [-38, -30, -22]) g.lineBetween(dx, -14, dx, -2);
    g.fillStyle(def.color, 1);
  }
  // body and head
  g.fillEllipse(0, -24, 46, 50);
  g.fillCircle(0, -62, 24);
  g.fillStyle(def.face, 1);
  g.fillEllipse(0, -56, 32, 26);
  g.fillEllipse(0, -20, 26, 30);
  // face
  g.fillStyle(0x000000, 1);
  g.fillCircle(-8, -64, 3.5);
  g.fillCircle(8, -64, 3.5);
  g.fillCircle(0, -55, 3);
  g.lineStyle(2, 0x000000, 1);
  g.beginPath();
  g.arc(0, -52, 7, 0.2, Math.PI - 0.2);
  g.strokePath();
  if (def.teeth) {
    g.fillStyle(0xffffff, 1);
    g.fillRect(-4, -46, 4, 6);
    g.fillRect(0.5, -46, 4, 6);
  }
  c.add([shadow(scene, 54, 16), g]);
  return c;
}

/** Item a source provides (apple, berry). */
export function drawItem(scene, x, y, item, r = 16) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(item.color, 1);
  if (item.shape === 'berry') {
    g.fillCircle(-5, 2, r * 0.6);
    g.fillCircle(5, 2, r * 0.6);
    g.fillCircle(0, -6, r * 0.6);
  } else {
    g.fillCircle(-4, 0, r * 0.8);
    g.fillCircle(4, 0, r * 0.8);
    g.fillStyle(0x6d4c41, 1);
    g.fillRect(-1.5, -r - 2, 3, 8);
    g.fillStyle(0x66bb6a, 1);
    g.fillEllipse(6, -r, 10, 6);
  }
  g.fillStyle(0xffffff, 0.45);
  g.fillCircle(-5, -5, r * 0.25);
  c.add(g);
  return c;
}

/** A source: an apple tree or a berry bush. */
export function drawSource(scene, x, y, source) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  if (source.kind === 'tree') {
    g.fillStyle(0x795548, 1);
    g.fillRoundedRect(-9, -70, 18, 72, 6);
    g.fillStyle(source.crown, 1);
    for (const [px, py, r] of [[-34, -96, 34], [30, -96, 34], [0, -126, 40], [0, -84, 38]]) g.fillCircle(px, py, r);
  } else {
    g.fillStyle(source.crown, 1);
    for (const [px, py, r] of [[-32, -34, 30], [30, -34, 30], [0, -52, 36], [0, -26, 32]]) g.fillCircle(px, py, r);
  }
  c.add([shadow(scene, 110, 30), g]);
  return c;
}

export function drawSignpost(scene, x, y, directions) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  g.fillStyle(0x8d6e63, 1);
  g.fillRoundedRect(-4, -78, 8, 80, 3);
  directions.forEach(({ dx, dy, color }, i) => {
    const sx = Math.sign(dx) || 1;
    const yy = -70 + i * 20;
    g.fillStyle(color, 1);
    g.fillTriangle(sx * 44, yy + 7, sx * 30, yy - 3, sx * 30, yy + 17);
    g.fillRect(sx > 0 ? 0 : -30, yy - 1, 30, 16);
  });
  c.add([shadow(scene, 30, 10), g]);
  return c;
}

/** A plank token for pattern tasks: colored plank with a shape symbol (so color is not the only cue). */
const PLANK_DOTS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
};

/** A wooden plank with a number on it: dots (like a die), or the digit with small dots under it. */
function drawNumberToken(scene, x, y, token, size) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const h = size / 2;
  g.fillStyle(0x6d4c41, 1);
  g.fillRoundedRect(-h - 2, -h + 2, size + 4, size + 4, 8);
  g.fillStyle(0xffe0b2, 1);
  g.fillRoundedRect(-h, -h, size, size, 8);
  c.add(g);
  if (token.dots && PLANK_DOTS[token.number]) {
    g.fillStyle(0x5d4037, 1);
    for (const [dx, dy] of PLANK_DOTS[token.number]) g.fillCircle(dx * size * 0.26, dy * size * 0.26, size * 0.1);
  } else {
    c.add(
      scene.add
        .text(0, -size * 0.15, digits(token.number), { fontFamily: 'Arial Rounded MT Bold, Arial, sans-serif', fontSize: `${Math.round(size * 0.46)}px`, fontStyle: 'bold', color: '#5d4037' })
        .setOrigin(0.5),
    );
    g.fillStyle(0x5d4037, 1);
    for (const p of dotRows(token.number, { cy: size * 0.27, gap: size * 0.14 })) g.fillCircle(p.x, p.y, size * 0.055);
  }
  return c;
}

export function drawToken(scene, x, y, token, size = 46) {
  if (token.number) return drawNumberToken(scene, x, y, token, size);
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const h = size / 2;
  g.fillStyle(0x6d4c41, 1);
  g.fillRoundedRect(-h - 2, -h + 2, size + 4, size + 4, 8);
  g.fillStyle(token.color, 1);
  g.fillRoundedRect(-h, -h, size, size, 8);
  g.fillStyle(0xffffff, 0.9);
  const s = size * 0.26;
  if (token.shape === 'circle') g.fillCircle(0, 0, s);
  else if (token.shape === 'square') g.fillRect(-s, -s, s * 2, s * 2);
  else if (token.shape === 'triangle') g.fillTriangle(0, -s * 1.1, s * 1.1, s * 0.9, -s * 1.1, s * 0.9);
  else g.fillPoints([{ x: 0, y: -s * 1.2 }, { x: s * 1.1, y: 0 }, { x: 0, y: s * 1.2 }, { x: -s * 1.1, y: 0 }], true);
  c.add(g);
  return c;
}

export function drawHouseIcon(scene, x, y, size = 80) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const s = size / 2;
  g.fillStyle(0xffffff, 0.92);
  g.fillCircle(0, 0, s);
  g.fillStyle(0xe57373, 1);
  g.fillTriangle(-s * 0.6, -s * 0.05, s * 0.6, -s * 0.05, 0, -s * 0.6);
  g.fillStyle(0xffcc80, 1);
  g.fillRect(-s * 0.42, -s * 0.05, s * 0.84, s * 0.55);
  g.fillStyle(0x8d6e63, 1);
  g.fillRect(-s * 0.12, s * 0.15, s * 0.24, s * 0.35);
  c.add(g);
  return c;
}

export function heart(scene, x, y, color = 0xff6b8b) {
  const g = scene.add.graphics({ x, y });
  g.fillStyle(color, 1);
  g.fillCircle(-7, -4, 8);
  g.fillCircle(7, -4, 8);
  g.fillTriangle(-14, 0, 14, 0, 0, 16);
  return g;
}

/** Little "look at me" wiggle, used for affordance hints. */
export function wiggle(scene, target, { angle = 8, repeat = 2 } = {}) {
  scene.tweens.add({ targets: target, angle: { from: -angle, to: angle }, duration: 110, yoyo: true, repeat, onComplete: () => (target.angle = 0) });
}

export function pulse(scene, target, { scale = 1.2, repeat = 1 } = {}) {
  // scaleX and scaleY separately: a mirrored sprite (negative scaleX) must not turn upside down.
  const sx = target.scaleX;
  const sy = target.scaleY;
  scene.tweens.add({ targets: target, scaleX: sx * scale, scaleY: sy * scale, duration: 220, yoyo: true, repeat, onComplete: () => target.setScale(sx, sy) });
}

/** A glowing ring on the ground to show where to tap. */
export function ring(scene, x, y, { color = 0xfff59d, repeat = 2 } = {}) {
  const r = scene.add.ellipse(x, y, 60, 30).setStrokeStyle(6, color, 1);
  r.setDepth(5000);
  scene.tweens.add({ targets: r, scale: 1.8, alpha: 0, duration: 700, repeat, onComplete: () => r.destroy() });
  return r;
}

/** A pointing hand that taps on (x, y), to show the child what to do. */
export function tapHand(scene, x, y, { taps = 3 } = {}) {
  const c = scene.add.container(x + 6, y + 6).setDepth(9000);
  const g = scene.add.graphics();
  g.lineStyle(4, 0x5d4037, 1);
  g.fillStyle(0xffe0b2, 1);
  g.fillRoundedRect(-9, 0, 18, 44, 9); // finger
  g.strokeRoundedRect(-9, 0, 18, 44, 9);
  g.fillRoundedRect(-14, 30, 44, 46, 16); // palm
  g.strokeRoundedRect(-14, 30, 44, 46, 16);
  g.fillRoundedRect(-9, 24, 18, 22, 8); // finger again, over the palm edge
  c.add(g);
  c.setAngle(-20);
  c.setAlpha(0);
  scene.tweens.add({ targets: c, alpha: 1, duration: 250 });
  scene.tweens.add({
    targets: c,
    y: y + 18,
    duration: 260,
    yoyo: true,
    repeat: taps - 1,
    delay: 250,
    hold: 120,
    onYoyo: () => ring(scene, x, y + 4, { repeat: 0 }),
    onComplete: () => scene.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: () => c.destroy() }),
  });
  return c;
}
