/**
 * Lights up what a spoken line talks about ("here", "over there", the tray, the gaps), one thing
 * after another, while the line is said (rule 26). There is no character who points: the things
 * themselves glow. It shows the question, never the answer.
 *
 * Targets are { x, y, r }: the centre of the thing in screen coordinates and its half size. A
 * function is called at the moment of lighting up, so moved objects are found.
 */
const HOLD_MS = 900;

export function highlight(scene, targets) {
  const list = (typeof targets === 'function' ? targets() : targets ?? []).filter(Boolean);
  list.forEach((t, i) =>
    scene.time.delayedCall(i * HOLD_MS, () => {
      const r = Math.max(30, t.r ?? 30);
      const glow = scene.add.circle(t.x, t.y, r + 12).setStrokeStyle(8, 0xfff176, 1).setFillStyle(0xfff9c4, 0.25).setDepth(9300).setScale(0.6).setAlpha(0);
      scene.tweens.add({ targets: glow, scale: 1, alpha: 1, duration: 220, yoyo: true, hold: HOLD_MS - 500, onComplete: () => glow.destroy() });
    }),
  );
  return list.length * HOLD_MS;
}
