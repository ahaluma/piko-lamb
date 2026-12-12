import { TaskView } from './TaskView.js';
import { wiggle, pulse, dragHand } from '../view/draw.js';
import { highlight } from '../view/highlight.js';
import { pointer } from '../view/pointer.js';
import { guessChoice } from '../core/piko.js';
import { draggable, target } from '../view/drag.js';
import { sfx } from '../core/sfx.js';

/**
 * The shared bridge block: a deck with gaps (concept rule 29, "the obstacle is the task"). The
 * bridge's deck is missing pieces; the pieces wait right above it; the child drags a piece into a
 * gap; a piece that does not fit wobbles and falls back (a mistake); once every gap is filled, the
 * bridge holds. Every gap bridge (pattern and number rows, shapes, stairs, building plan) is this
 * block plus its own look and its own rule for when a piece fits.
 *
 * Rule 30 is built in: at the start the open gaps and then the pieces glow, and an arrow stays at
 * the next open gap until the bridge is whole. That shows where, never which piece.
 *
 * A subclass gives:
 *   layout()                 -> { spots: [{ x, y }], gaps: [i], pileCenter: { x, y } }
 *   pieces()                 -> the pieces to choose from (plain values, one per pile place)
 *   drawFixed(i, spot)       the piece that is already in place at spot i
 *   drawGap(i, spot)         the empty gap at spot i (its look shows what fits there)
 *   drawPiece(piece, x, y)   a piece in the pile
 *   fits(gap, piece)         whether the piece fits into that gap
 *   rightPiece(gap)          the piece that belongs there (for the emergency solution)
 * and may change:
 *   openTargets()            the gaps that take a piece now (default: every open gap; the stairs
 *                            take only the lowest free step)
 *   pileHomes(pieces)        where the pieces lie (default: one row around pileCenter)
 *   placed(gap, piece, spot) the piece once it is in (default: drawPiece at the spot, scaled)
 *   refill                   true: the pile gets a fresh piece of the same kind after a fill
 *   gapRadius, pieceRadius   sizes for glow, arrow and drop
 *   pikoWarmup()             what Piko does before his try (the rhythm of a pattern); returns ms
 */
export class GapDeckView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { spots, gaps, pileCenter } = this.layout();
    this.spots = spots;
    this.gaps = gaps;
    this.pileCenter = pileCenter;
    this.filled = new Set(ctx.progress?.filled ?? []);
    this.pile = [];
    this.gapMarks = new Map();
    this.fixed = new Map();
    spots.forEach((p, i) => {
      if (gaps.includes(i) && !this.filled.has(i)) this.gapMarks.set(i, this.drawGap(i, p));
      else if (gaps.includes(i)) this.fixed.set(i, this.placed(i, this.rightPiece(i), p));
      else this.fixed.set(i, this.drawFixed(i, p));
    });
  }

  get refill() {
    return false;
  }

  get gapRadius() {
    return 32;
  }

  get pieceRadius() {
    return 44;
  }

  /** The gaps still open, in order. */
  openGaps() {
    return this.gaps.filter((g) => !this.filled.has(g));
  }

  /** The gaps that take a piece now. */
  openTargets() {
    return this.openGaps();
  }

  /** What lights up: the open gaps (at most `max`). */
  pointGaps(max) {
    return this.openTargets()
      .slice(0, max)
      .map((g) => ({ ...this.gapPoint(g), r: this.gapRadius }));
  }

  /** What lights up: the pieces to choose from. */
  pointPile() {
    return [{ ...this.pileCenter, r: this.pieceRadius }];
  }

  /** The centre of a gap, for glow, arrow and drop. */
  gapPoint(g) {
    return this.spots[g];
  }

  /** The next gap that takes a piece, for the arrow. */
  nextGapPoint() {
    const g = this.openTargets()[0];
    return g === undefined ? null : { ...this.gapPoint(g), r: this.gapRadius };
  }

  // ---------- pile ----------

  pileHomes(pieces) {
    const step = this.pieceRadius * 2 + 24;
    return pieces.map((_, i) => ({ x: this.pileCenter.x + (i - (pieces.length - 1) / 2) * step, y: this.pileCenter.y }));
  }

  buildPile() {
    this.pile.forEach((p) => p.obj.destroy());
    this.pile = [];
    const pieces = this.pieces();
    const homes = this.pileHomes(pieces);
    pieces.forEach((piece, i) => this.spawnPiece(piece, homes[i]));
  }

  spawnPiece(piece, home) {
    const obj = this.drawPiece(piece, home.x, home.y).setDepth(home.y + 500);
    const entry = draggable(this, obj, { piece, home }, {
      radius: Math.max(44, this.pieceRadius),
      targets: () => this.openTargets().map((g) => target.circle('gap', () => this.gapPoint(g), Math.max(75, this.gapRadius + 30), { gap: g })),
      onDrop: (e, t) => this.onDrop(e, t),
    });
    const sx = obj.scaleX;
    const sy = obj.scaleY;
    obj.setScale(0);
    this.scene.tweens.add({ targets: obj, scaleX: sx, scaleY: sy, duration: 250, ease: 'Back.easeOut' });
    entry.scale = { x: sx, y: sy };
    this.pile.push(entry);
    return entry;
  }

  // ---------- interaction ----------

  onDrop(entry, to) {
    const gap = to ? to.gap : null;
    if (gap === null || gap === undefined) return this.goHome(entry);
    if (this.fits(gap, entry.piece)) this.fill(gap, entry);
    else {
      // Doesn't fit: it wobbles in the gap and falls back. Visible at once, not punished (rule 30).
      this.mistake();
      this.bounce(gap, entry);
    }
  }

  /** A piece that does not fit wobbles in the gap and falls back to the pile. */
  bounce(gap, entry) {
    sfx.boing();
    const p = this.gapPoint(gap);
    this.scene.tweens.add({
      targets: entry.obj,
      x: p.x,
      y: p.y,
      duration: 150,
      onComplete: () => {
        wiggle(this.scene, entry.obj, { angle: 14, repeat: 2 });
        this.scene.time.delayedCall(500, () => this.goHome(entry));
      },
    });
  }

  goHome(entry) {
    entry.obj.setDepth(entry.home.y + 500);
    this.scene.tweens.add({ targets: entry.obj, x: entry.home.x, y: entry.home.y, duration: 300, ease: 'Back.easeOut' });
  }

  /** The piece once it is in. */
  placed(gap, piece, spot) {
    return this.drawPiece(piece, spot.x, spot.y).setDepth(spot.y + 1);
  }

  /** Puts the right piece into a gap. */
  fill(gap, entry) {
    sfx.pop();
    const p = this.gapPoint(gap);
    this.pile = this.pile.filter((e) => e !== entry);
    if (this.refill && this.openGaps().length > 1) this.spawnPiece(entry.piece, entry.home);
    this.scene.tweens.add({
      targets: entry.obj,
      x: p.x,
      y: p.y,
      duration: 200,
      onComplete: () => {
        entry.obj.destroy();
        const obj = this.placed(gap, entry.piece, this.spots[gap]);
        this.fixed.set(gap, obj);
        pulse(this.scene, obj, { scale: 1.2, repeat: 0 });
      },
    });
    this.gapMarks.get(gap)?.destroy();
    this.gapMarks.delete(gap);
    this.filled.add(gap);
    this.arrow?.move(() => this.nextGapPoint());
    this.ctx.onProgress({ filled: [...this.filled] });
    if (!this.openGaps().length) this.succeed();
  }

  /** Solved: a little wave runs over the finished deck. No words (rule 6). */
  succeed() {
    this.solved = true;
    this.busy = true;
    this.arrow?.stop();
    sfx.chime();
    this.pile.forEach((e) => this.scene.tweens.add({ targets: e.obj, scale: 0, duration: 250, onComplete: () => e.obj.destroy() }));
    this.pile = [];
    const order = [...this.fixed.keys()].sort((a, b) => a - b);
    order.forEach((i, k) =>
      this.scene.time.delayedCall(300 + k * 100, () => {
        const o = this.fixed.get(i);
        if (o) this.scene.tweens.add({ targets: o, y: o.y - 16, duration: 130, yoyo: true });
      }),
    );
    this.scene.time.delayedCall(500 + order.length * 100, () => {
      this.busy = false;
      this.ctx.onSolved({ mistakes: this.mistakes });
    });
  }

  // ---------- flow ----------

  /**
   * The pieces appear, the open gaps and then the pieces glow, and an arrow stays at the next
   * gap that takes a piece. That shows the question (where something is missing, what there is
   * to choose from), never which piece fits (rule 30). Nothing is said.
   */
  async intro() {
    this.buildPile();
    await this.wait(400);
    highlight(this.scene, () => [...this.pointGaps(3), ...this.pointPile()]);
    this.arrow = pointer(this.scene, () => this.nextGapPoint());
    await this.wait(300);
  }

  /** What Piko does before his try (the rhythm of a pattern). Returns the time it takes. */
  pikoWarmup() {
    return 0;
  }

  // ---------- help ----------

  /**
   * Help comes only after a pause or mistakes.
   * 1: Piko shows *where*: the gap and the pieces glow, his hand drags from the pile to the gap.
   * 2: Piko's try: he puts a piece of his choice into the next gap. He is right only about half
   *    the time (core/piko.js); a wrong one falls back and is not the child's mistake.
   * 3: the emergency solution (only where no other way is left): every gap gets its right piece,
   *    so the game goes on. Always right; not Piko's skill.
   */
  help(level) {
    if (this.solved || this.busy) return;
    if (level === 1) this.showNextStep();
    else if (level === 2) this.pikoTry();
    else if (level === 3) this.solve();
  }

  /** Piko shows where a piece goes: the gap and the pieces glow, and his hand drags from the pile to the gap. Never which piece. */
  showNextStep() {
    const gap = this.openTargets()[0];
    if (gap === undefined) return;
    this.ctx.piko?.hop?.();
    highlight(this.scene, () => [...this.pointGaps(1), ...this.pointPile()]);
    dragHand(this.scene, this.pileCenter, this.gapPoint(gap));
  }

  /** Piko has a go: "Let me try!", then a piece of his choice into the next gap. */
  pikoTry() {
    this.busy = true;
    this.ctx.piko.say('piko.myTry');
    const t = this.pikoWarmup();
    this.scene.time.delayedCall(t + 200, async () => {
      const gap = this.openTargets()[0];
      if (gap === undefined) {
        this.busy = false;
        return;
      }
      const right = this.pile.find((e) => this.fits(gap, e.piece))?.piece;
      const kinds = [...new Set(this.pile.map((e) => e.piece))];
      const piece = guessChoice(right, kinds);
      const entry = this.pile.find((e) => e.piece === piece);
      if (!entry) {
        this.busy = false;
        return;
      }
      await this.moveTo(entry, gap, 800);
      this.busy = false;
      if (this.fits(gap, piece)) this.fill(gap, entry);
      else this.bounce(gap, entry); // Piko's slip: not the child's mistake
    });
  }

  /** The emergency solution: every open gap gets its right piece, one after another. */
  async solve() {
    this.busy = true;
    while (this.openTargets().length) {
      const gap = this.openTargets()[0];
      const entry = this.pile.find((e) => e.piece === this.rightPiece(gap)) ?? this.pile.find((e) => this.fits(gap, e.piece));
      if (!entry) break;
      await this.moveTo(entry, gap, 450);
      this.fill(gap, entry);
      await this.wait(250);
    }
    this.busy = false;
  }

  /** A piece from the pile flies to a gap. */
  moveTo(entry, gap, duration) {
    entry.obj.setDepth(9000);
    const p = this.gapPoint(gap);
    return new Promise((resolve) => this.scene.tweens.add({ targets: entry.obj, x: p.x, y: p.y, duration, ease: 'Sine.easeInOut', onComplete: resolve }));
  }
}
