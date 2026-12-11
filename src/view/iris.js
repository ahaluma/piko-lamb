/**
 * A round "iris": the picture opens from a circle around a spot, or closes onto it, like in a
 * cartoon. Drawn as a very thick ring, so it needs no mask. For scenes whose camera is not
 * zoomed (the scene view).
 */
export const IRIS_COLOR = 0x263238;

function ring(scene) {
  return scene.add.graphics().setDepth(20000).setScrollFactor(0);
}

function draw(g, scene, at, r) {
  const { width: W, height: H } = scene.scale;
  const T = Math.hypot(W, H) * 2; // thick enough to cover the whole screen outside the circle
  g.clear();
  g.lineStyle(T, IRIS_COLOR, 1);
  g.strokeCircle(at.x, at.y, Math.max(0, r) + T / 2);
}

function maxRadius(scene, at) {
  const { width: W, height: H } = scene.scale;
  return Math.max(Math.hypot(at.x, at.y), Math.hypot(W - at.x, at.y), Math.hypot(at.x, H - at.y), Math.hypot(W - at.x, H - at.y));
}

/** Opens the picture from a small circle around `at`. */
export function irisOpen(scene, at, duration = 750) {
  const g = ring(scene);
  const state = { r: 0 };
  draw(g, scene, at, 0);
  return new Promise((resolve) => {
    scene.tweens.add({
      targets: state,
      r: maxRadius(scene, at),
      duration,
      ease: 'Sine.easeIn',
      onUpdate: () => draw(g, scene, at, state.r),
      onComplete: () => {
        g.destroy();
        resolve();
      },
    });
  });
}

/** Closes the picture onto `at`; the screen stays covered. */
export function irisClose(scene, at, duration = 650) {
  const g = ring(scene);
  const state = { r: maxRadius(scene, at) };
  return new Promise((resolve) => {
    scene.tweens.add({
      targets: state,
      r: 0,
      duration,
      ease: 'Sine.easeOut',
      onUpdate: () => draw(g, scene, at, state.r),
      onComplete: () => resolve(),
    });
  });
}
