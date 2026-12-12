/**
 * Slides: the fun way out of a place (concept, "Slides"). Behind the last obstacle of every node
 * and at the far side of every bridge stands a slide; once the way is open, the child and Piko
 * climb it and slide down together. A slide is no task and asks nothing: it is the reward of the
 * open way.
 *
 * The slide stands in a strip of meadow right of the scene (x from W to 2W); the camera pans
 * there after the reward. Every slide has a tower with a ladder and a chute from the top of the
 * tower down to the meadow. The chute's form is the slide's kind:
 *
 *   straight, waves, spiral, tube, zigzag, elephant, rainbow, snake, camel
 *
 * A kind is a function (t from 0 to 1) -> { x, y } along the chute, in the strip's coordinates,
 * plus how it is drawn. Add a kind by adding an entry to KINDS.
 */
const STEPS = 90;

const lerp = (a, b, t) => a + (b - a) * t;
const bezier = (p0, p1, p2, p3, t) => {
  const u = 1 - t;
  return {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
};
/** A smooth curve through points (Catmull-Rom). */
const through = (pts, t) => {
  const n = pts.length - 1;
  const f = Math.min(n - 1e-6, t * n);
  const i = Math.floor(f);
  const u = f - i;
  const p0 = pts[Math.max(0, i - 1)];
  const p1 = pts[i];
  const p2 = pts[i + 1];
  const p3 = pts[Math.min(n, i + 2)];
  const c = (a, b, c2, d) => 0.5 * (2 * b + (-a + c2) * u + (2 * a - 5 * b + 4 * c2 - d) * u * u + (-a + 3 * b - 3 * c2 + d) * u * u * u);
  return { x: c(p0.x, p1.x, p2.x, p3.x), y: c(p0.y, p1.y, p2.y, p3.y) };
};

/** The slides. Each gets the frame { top: {x,y}, end: {x,y}, W, H } and returns its chute. */
export const KINDS = {
  straight: {
    colors: [0xef5350, 0xffcdd2],
    path: ({ top, end }) => (t) => ({ x: lerp(top.x, end.x, t), y: top.y + (end.y - top.y) * (t < 0.85 ? (t / 0.85) ** 1.15 : 1) }),
  },
  waves: {
    colors: [0x42a5f5, 0xbbdefb],
    path: ({ top, end }) => (t) => ({ x: lerp(top.x, end.x, t), y: lerp(top.y, end.y, Math.min(1, t * 1.1)) - Math.sin(t * Math.PI * 4) * 38 * (1 - t) }),
  },
  spiral: {
    colors: [0xffca28, 0xfff8e1],
    pole: true,
    path: ({ top, end }) => {
      const R = 105;
      const cx = top.x + R;
      return (t) => {
        if (t < 0.82) {
          const s = t / 0.82;
          const a = Math.PI + s * Math.PI * 5;
          return { x: cx + Math.cos(a) * R, y: lerp(top.y, end.y - 40, s) + Math.sin(a) * 26 };
        }
        const s = (t - 0.82) / 0.18;
        const a = Math.PI * 6;
        const from = { x: cx + Math.cos(a) * R, y: end.y - 40 + Math.sin(a) * 26 };
        return { x: lerp(from.x, end.x, s), y: lerp(from.y, end.y, s) };
      };
    },
  },
  tube: {
    colors: [0x66bb6a, 0xc8e6c9],
    tube: true,
    path: ({ top, end }) => (t) => bezier(top, { x: top.x + 520, y: top.y - 40 }, { x: top.x - 60, y: end.y + 40 }, end, t),
  },
  zigzag: {
    colors: [0xab47bc, 0xe1bee7],
    path: ({ top, end }) => {
      const d = end.y - top.y;
      const pts = [top, { x: top.x + 340, y: top.y + d * 0.28 }, { x: top.x + 70, y: top.y + d * 0.55 }, { x: top.x + 380, y: top.y + d * 0.8 }, end];
      return (t) => through(pts, t);
    },
  },
  elephant: {
    colors: [0x90a4ae, 0xcfd8dc],
    tower: 'elephant',
    path: ({ top, end }) => (t) => bezier(top, { x: top.x + 200, y: top.y - 10 }, { x: top.x + 150, y: end.y + 10 }, end, t),
  },
  rainbow: {
    colors: [0xe53935, 0xfb8c00, 0xfdd835, 0x43a047, 0x1e88e5, 0x8e24aa],
    lanes: true,
    path: ({ top, end }) => (t) => {
      const a = (t * Math.PI) / 2;
      return { x: top.x + (end.x - top.x) * Math.sin(a), y: end.y - (end.y - top.y) * Math.cos(a) };
    },
  },
  snake: {
    colors: [0x7cb342, 0xdcedc8],
    head: true,
    path: ({ top, end }) => {
      const mid = { x: lerp(top.x, end.x, 0.5), y: lerp(top.y, end.y, 0.5) };
      return (t) =>
        t < 0.5
          ? bezier(top, { x: top.x + 320, y: top.y }, { x: mid.x + 200, y: mid.y - 60 }, mid, t * 2)
          : bezier(mid, { x: mid.x - 200, y: mid.y + 60 }, { x: end.x - 260, y: end.y }, end, (t - 0.5) * 2);
    },
  },
  camel: {
    colors: [0xffa726, 0xffe0b2],
    path: ({ top, end }) => (t) => {
      // Two smooth humps on the way down.
      const u = Math.min(1, Math.max(0, (t - 0.12) / 0.76));
      const hump = Math.sin(u * Math.PI * 2) ** 2;
      return { x: lerp(top.x, end.x, t), y: lerp(top.y, end.y, t) - hump * 70 * (1 - t * 0.4) };
    },
  },
};

export const SLIDE_KINDS = Object.keys(KINDS);

/** The slide kind for a place: the same place always has the same slide, places differ. */
export function slideFor(id) {
  const s = String(id ?? '');
  let h = 7;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return SLIDE_KINDS[h % SLIDE_KINDS.length];
}

/**
 * Draws the meadow strip at x from `ox` to `ox + W` and the slide in it. Returns
 * { foot (ladder's foot), top (top of the ladder), ride (t -> point), end, out (where they leave) }.
 */
export function buildSlide(scene, kind, { ox, groundY, ground }) {
  const { width: W, height: H } = scene.scale;
  const def = KINDS[kind] ?? KINDS.straight;
  // Meadow strip: sky, a hill, the meadow.
  const bg = scene.add.graphics().setDepth(-100);
  bg.fillGradientStyle(0x81d4fa, 0x81d4fa, 0xe1f5fe, 0xe1f5fe, 1);
  bg.fillRect(ox, 0, W, groundY + 40);
  bg.fillStyle(0xaed581, 1);
  for (let i = 0; i < 3; i++) bg.fillEllipse(ox + i * W * 0.42 + 120, groundY + 30, W * 0.5, 240);
  bg.fillGradientStyle(ground[1], ground[1], ground[0], ground[0], 1);
  bg.fillRect(ox, groundY, W, H - groundY);

  const G = H * 0.84;
  const foot = { x: ox + W * 0.32, y: G };
  const top = { x: ox + W * 0.32, y: H * 0.3 };
  const start = { x: top.x + 34, y: top.y };
  const end = { x: ox + W * 0.9, y: G - 8 };
  const f = def.path({ top: start, end, W, H });
  const pts = Array.from({ length: STEPS + 1 }, (_, i) => f(i / STEPS));

  drawTower(scene, def, foot, top);
  drawChute(scene, def, pts);
  return { foot, top, start, ride: f, end, out: { x: ox + W + 140, y: G }, kind };
}

function drawTower(scene, def, foot, top) {
  const g = scene.add.graphics().setDepth(80);
  if (def.tower === 'elephant') {
    // A big grey elephant: the ladder leans on its back, the chute is its trunk.
    g.fillStyle(0x78909c, 1);
    g.fillEllipse(foot.x - 40, (foot.y + top.y) / 2 + 40, 230, 300);
    g.fillRoundedRect(foot.x - 130, foot.y - 80, 50, 80, 16);
    g.fillRoundedRect(foot.x + 0, foot.y - 80, 50, 80, 16);
    g.fillCircle(top.x + 10, top.y + 20, 70);
    g.fillStyle(0xb0bec5, 1);
    g.fillEllipse(top.x - 50, top.y + 30, 70, 100);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(top.x + 34, top.y + 6, 10);
    g.fillStyle(0x263238, 1);
    g.fillCircle(top.x + 36, top.y + 6, 5);
  } else {
    // Two posts, a little roof, a platform.
    g.fillStyle(0x8d6e63, 1);
    g.fillRect(top.x + 24, top.y, 12, foot.y - top.y);
    g.fillRect(top.x - 46, top.y, 12, foot.y - top.y);
    g.fillStyle(def.colors[0], 1);
    g.fillTriangle(top.x - 62, top.y - 70, top.x + 52, top.y - 70, top.x - 5, top.y - 128);
    g.fillStyle(0x6d4c41, 1);
    g.fillRect(top.x - 52, top.y - 70, 6, 70);
    g.fillRect(top.x + 36, top.y - 70, 6, 70);
    g.fillRoundedRect(top.x - 58, top.y - 6, 104, 14, 5);
  }
  // The ladder
  g.lineStyle(7, 0x5d4037, 1);
  g.lineBetween(top.x - 30, top.y, top.x - 30, foot.y);
  g.lineBetween(top.x + 2, top.y, top.x + 2, foot.y);
  g.lineStyle(5, 0x795548, 1);
  for (let y = top.y + 20; y < foot.y; y += 30) g.lineBetween(top.x - 30, y, top.x + 2, y);
  if (def.pole) {
    g.fillStyle(0x9e9e9e, 1);
    g.fillRect(top.x + 34 + 105 - 6, top.y - 10, 12, foot.y - top.y + 10);
  }
}

function drawChute(scene, def, pts) {
  const g = scene.add.graphics().setDepth(90);
  // Supports down to the ground under the chute.
  g.lineStyle(6, 0x8d6e63, 1);
  const groundY = pts[pts.length - 1].y + 8;
  for (let i = 12; i < pts.length - 4; i += 18) g.lineBetween(pts[i].x, pts[i].y + 10, pts[i].x, groundY);
  if (def.lanes) {
    // Rainbow: one lane per colour, side by side.
    def.colors.forEach((c, k) => {
      g.lineStyle(9, c, 1);
      g.strokePoints(pts.map((p) => ({ x: p.x, y: p.y - 22 + k * 8 })), false);
    });
  } else {
    g.lineStyle(34, 0x000000, 0.15);
    g.strokePoints(pts.map((p) => ({ x: p.x + 3, y: p.y + 6 })), false);
    g.lineStyle(30, def.colors[0], 1);
    g.strokePoints(pts, false);
    g.lineStyle(14, def.colors[1], 1);
    g.strokePoints(pts.map((p) => ({ x: p.x, y: p.y - 4 })), false);
  }
  if (def.head) {
    // A friendly snake: its head at the top, the tip of its tail at the bottom.
    const h = pts[0];
    g.fillStyle(def.colors[0], 1);
    g.fillEllipse(h.x - 6, h.y - 26, 74, 52);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(h.x - 22, h.y - 38, 10);
    g.fillCircle(h.x + 4, h.y - 38, 10);
    g.fillStyle(0x1b5e20, 1);
    g.fillCircle(h.x - 20, h.y - 37, 5);
    g.fillCircle(h.x + 6, h.y - 37, 5);
    g.lineStyle(4, 0xe53935, 1);
    g.lineBetween(h.x + 26, h.y - 22, h.x + 42, h.y - 16);
    g.fillStyle(0x558b2f, 1);
    for (let i = 6; i < pts.length - 6; i += 8) g.fillCircle(pts[i].x, pts[i].y + 4, 5);
  }
  if (def.tube) {
    // A tube over the chute: the riders are seen through it.
    const top = scene.add.graphics().setDepth(10000);
    top.lineStyle(40, def.colors[0], 0.45);
    top.strokePoints(pts.slice(4, -4), false);
    top.lineStyle(4, 0xffffff, 0.7);
    for (let i = 8; i < pts.length - 8; i += 10) top.strokeCircle(pts[i].x, pts[i].y, 20);
  }
}

/**
 * Both ride down: `hero` along the chute, Piko follows on its own (the scene's follower). Returns
 * a promise that ends at the foot of the chute.
 */
export function rideDown(scene, hero, slide, { ms = 2600 } = {}) {
  return new Promise((resolve) => {
    const prog = { t: 0 };
    scene.tweens.add({
      targets: prog,
      t: 1,
      duration: ms,
      ease: 'Sine.easeIn',
      onUpdate: () => {
        const p = slide.ride(prog.t);
        hero.x = p.x;
        hero.y = p.y - 6;
        hero.setDepth?.(5000);
      },
      onComplete: resolve,
    });
  });
}
