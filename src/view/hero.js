import { animalSvg, animalPictureUrl, BODY_COLORS } from '../ui/avatars.js';
import { shadow } from './draw.js';

export const HERO_FACE = 'hero-face';

/**
 * The child's own character: their profile picture (animal or photo) as a round head on a
 * small body. Returns a PNG data URL of the round head, made once per game start.
 */
export function heroFaceDataUrl(avatar, size = 160) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    const img = new Image();
    const done = () => {
      ctx.save();
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
      ctx.clip();
      ctx.fillStyle = '#b3e5fc';
      ctx.fillRect(0, 0, size, size);
      if (img.complete && img.naturalWidth) {
        if (pic) {
          // A Kenney head: keep its shape, centred in the circle.
          const h = size * 0.86;
          const w = (h * img.naturalWidth) / img.naturalHeight;
          ctx.drawImage(img, (size - w) / 2, size * 0.1, w, h);
        } else ctx.drawImage(img, 0, 0, size, size);
      }
      ctx.restore();
      ctx.lineWidth = 8;
      ctx.strokeStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(size / 2, size / 2, size / 2 - 6, 0, Math.PI * 2);
      ctx.stroke();
      try {
        resolve(canvas.toDataURL('image/png'));
      } catch {
        resolve(null); // canvas not readable on this browser: plain head instead
      }
    };
    const pic = avatar?.type === 'animal' ? animalPictureUrl(avatar.id) : null;
    img.onload = done;
    img.onerror = done;
    if (avatar?.type === 'photo' && typeof avatar.data === 'string' && avatar.data.startsWith('data:image/')) img.src = avatar.data;
    else if (pic) img.src = pic;
    else img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(animalSvg(avatar?.id ?? 'fox').replace('<svg ', `<svg width="${size}" height="${size}" `));
  });
}

export function heroColor(avatar) {
  return avatar?.type === 'animal' ? BODY_COLORS[avatar.id] ?? 0x42a5f5 : 0x42a5f5;
}

/** Draws the character. The head is the HERO_FACE texture; the body color matches the animal. */
export function drawHero(scene, x, y, { scale = 1, color = 0x42a5f5 } = {}) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  // legs and shoes
  g.fillStyle(0x455a64, 1);
  g.fillRoundedRect(-11, -20, 8, 18, 3);
  g.fillRoundedRect(3, -20, 8, 18, 3);
  g.fillStyle(0x5d4037, 1);
  g.fillEllipse(-7, -2, 14, 7);
  g.fillEllipse(8, -2, 14, 7);
  // body and arms
  g.fillStyle(color, 1);
  g.fillRoundedRect(-15, -46, 30, 30, 10);
  g.fillRoundedRect(-22, -44, 9, 20, 4);
  g.fillRoundedRect(13, -44, 9, 20, 4);
  g.fillStyle(0xffe0b2, 1);
  g.fillCircle(-17.5, -23, 4.5);
  g.fillCircle(17.5, -23, 4.5);
  const body = scene.add.container(0, 0);
  body.add(g);
  if (scene.textures.exists(HERO_FACE)) {
    body.add(scene.add.image(0, -66, HERO_FACE).setDisplaySize(50, 50));
  } else {
    const h = scene.add.graphics();
    h.fillStyle(0xffffff, 1);
    h.fillCircle(0, -66, 25);
    h.fillStyle(0xffe0b2, 1);
    h.fillCircle(0, -66, 21);
    h.fillStyle(0x222222, 1);
    h.fillCircle(-7, -69, 3);
    h.fillCircle(7, -69, 3);
    h.lineStyle(3, 0x222222, 1);
    h.beginPath();
    h.arc(0, -62, 8, 0.2, Math.PI - 0.2);
    h.strokePath();
    body.add(h);
  }
  c.add([shadow(scene, 44, 12), body]);
  c.setScale(scale);
  c.body = body;
  return c;
}
