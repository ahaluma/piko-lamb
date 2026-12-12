import { TaskView } from '../TaskView.js';
import { patternRow } from './logic.js';
import { drawToken, wiggle, pulse, ring, dragHand } from '../../view/draw.js';
import { highlight } from '../../view/highlight.js';
import { guessChoice } from '../../core/piko.js';
import { draggable, target } from '../../view/drag.js';
import { sfx } from '../../core/sfx.js';
import { pointer } from '../../view/pointer.js';

const PLANK = 62;
const PILE = 88;

/**
 * Pattern row, scene view: the bridge's deck with some planks missing. The child drags the plank
 * that continues the pattern into each gap. No words: the bridge's line says it is broken, the
 * gaps and the pile show what to do. A plank that does not fit wobbles and falls back.
 * Help (after a pause or mistakes): Piko shows the gap and the planks, then the rhythm.
 */
export class PatternRowView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H, area } = this;
    this.filled = new Set(ctx.progress?.filled ?? []);
    this.choices = [...this.params.choices];
    // The row is the deck of the bridge (the place's obstacle): its planks lie over the river, the
    // gaps are the holes. Without a deck it lies along the bottom in a frame of its own. The planks
    // to choose from wait in the free area, away from the screen edge (a drag that starts at the
    // bottom edge can move the whole page on a phone).
    const L = this.params.sequence.length;
    const deck = ctx.deck;
    this.rowY = deck ? deck.y : H * 0.9;
    const x0 = deck ? deck.x0 + 44 : area.x0 + 50;
    const x1 = deck ? deck.x1 - 44 : area.floorX1 - 40;
    this.spots = this.params.sequence.map((_, i) => ({ x: x0 + ((x1 - x0) * i) / (L - 1), y: this.rowY }));
    // On a bridge the planks to choose from wait right above it, where they go.
    this.pileCenter = deck ? { x: (deck.x0 + deck.x1) / 2, y: deck.y - 190 } : { x: (area.x0 + area.x1) / 2, y: this.rowY - 170 };

    if (!deck) this.buildFrame(x0, x1);
    this.gapMarks = new Map();
    this.planks = new Map();
    this.params.sequence.forEach((tok, i) => {
      const p = this.spots[i];
      if (this.params.gaps.includes(i) && !this.filled.has(i)) {
        const mark = scene.add.rectangle(p.x, p.y, PLANK, PLANK, 0x0d47a1, 0.3).setStrokeStyle(5, 0xffffff, 0.9).setDepth(p.y + 1);
        this.gapMarks.set(i, mark);
      } else {
        this.planks.set(i, drawToken(scene, p.x, p.y, this.params.tokens[tok], PLANK).setDepth(p.y + 1));
      }
    });
    this.pile = [];
  }

  /** A wooden frame the planks lie in. */
  buildFrame(x0, x1) {
    const g = this.scene.add.graphics().setDepth(this.rowY - 10);
    const y = this.rowY;
    g.fillStyle(0x000000, 0.15);
    g.fillRect(x0 - 50, y + PLANK / 2 + 4, x1 - x0 + 100, 14);
    g.fillStyle(0x6d4c41, 1);
    g.fillRoundedRect(x0 - 50, y - PLANK / 2 - 18, x1 - x0 + 100, 12, 6);
    g.fillRoundedRect(x0 - 50, y + PLANK / 2 + 6, x1 - x0 + 100, 12, 6);
  }

  /** What lights up while a line is said: the open gaps. */
  pointGaps(max) {
    return this.openGaps().slice(0, max).map((g) => ({ ...this.spots[g], r: PLANK / 2 }));
  }

  /** What lights up while a line is said: the planks to choose from. */
  pointPile() {
    return [{ ...this.pileCenter, r: PILE / 2 }];
  }

  openGaps() {
    return this.params.gaps.filter((g) => !this.filled.has(g));
  }

  // ---------- pile of planks ----------

  buildPile() {
    this.pile.forEach((p) => p.obj.destroy());
    this.pile = [];
    this.choices.forEach((tok, i) => {
      const home = { x: this.pileCenter.x + (i - (this.choices.length - 1) / 2) * (PILE + 24), y: this.pileCenter.y };
      this.spawnPileToken(tok, home);
    });
  }

  spawnPileToken(tok, home) {
    const obj = drawToken(this.scene, home.x, home.y, this.params.tokens[tok], PILE).setDepth(home.y + 500);
    const entry = draggable(this, obj, { tok, home }, {
      radius: 56,
      targets: () => this.openGaps().map((g) => target.circle('gap', () => this.spots[g], 75, { gap: g })),
      onDrop: (e, t) => this.onDrop(e, t),
    });
    obj.setScale(0);
    this.scene.tweens.add({ targets: obj, scale: 1, duration: 250, ease: 'Back.easeOut' });
    this.pile.push(entry);
    return entry;
  }

  onDrop(entry, to) {
    const gap = to ? to.gap : null;
    if (gap === null) {
      this.goHome(entry);
      return;
    }
    if (patternRow.check(this.params, gap, entry.tok)) {
      this.fill(gap, entry);
    } else {
      // Doesn't fit: it wobbles in the gap and falls back. Visible, not punished.
      this.mistake();
      this.bounce(gap, entry);
    }
  }

  /** A plank that does not fit wobbles in the gap and falls back to the pile. */
  bounce(gap, entry) {
    sfx.boing();
    const p = this.spots[gap];
    this.scene.tweens.add({
      targets: entry.obj,
      x: p.x,
      y: p.y,
      scale: PLANK / PILE,
      duration: 150,
      onComplete: () => {
        wiggle(this.scene, entry.obj, { angle: 14, repeat: 2 });
        this.scene.time.delayedCall(500, () => {
          this.scene.tweens.add({ targets: entry.obj, scale: 1, duration: 200 });
          this.goHome(entry);
        });
      },
    });
  }

  goHome(entry) {
    this.scene.tweens.add({ targets: entry.obj, x: entry.home.x, y: entry.home.y, duration: 300, ease: 'Back.easeOut' });
    entry.obj.setDepth(entry.home.y + 500);
  }

  /** Puts the correct token into a gap. The pile gets a fresh token of the same kind. */
  fill(gap, entry) {
    sfx.pop();
    const p = this.spots[gap];
    this.pile = this.pile.filter((e) => e !== entry);
    if (this.openGaps().length > 1) this.spawnPileToken(entry.tok, entry.home);
    this.scene.tweens.add({
      targets: entry.obj,
      x: p.x,
      y: p.y,
      scale: PLANK / PILE,
      duration: 200,
      onComplete: () => {
        entry.obj.destroy();
        this.planks.set(gap, drawToken(this.scene, p.x, p.y, this.params.tokens[entry.tok], PLANK).setDepth(p.y + 1));
        pulse(this.scene, this.planks.get(gap), { scale: 1.3, repeat: 0 });
      },
    });
    this.gapMarks.get(gap)?.destroy();
    this.gapMarks.delete(gap);
    this.filled.add(gap);
    this.arrow?.move(() => this.nextGapPoint());
    this.ctx.onProgress({ filled: [...this.filled] });
    if (!this.openGaps().length) this.succeed();
  }

  /** Solved: a little wave runs over the finished row. No words (rule 6). */
  succeed() {
    this.solved = true;
    this.busy = true;
    this.arrow?.stop();
    sfx.chime();
    this.pile.forEach((e) => this.scene.tweens.add({ targets: e.obj, scale: 0, duration: 250, onComplete: () => e.obj.destroy() }));
    this.pile = [];
    const order = [...this.planks.keys()].sort((a, b) => a - b);
    order.forEach((i, k) =>
      this.scene.time.delayedCall(300 + k * 100, () => this.scene.tweens.add({ targets: this.planks.get(i), y: this.spots[i].y - 16, duration: 130, yoyo: true })),
    );
    this.scene.time.delayedCall(500 + order.length * 100, () => {
      this.busy = false;
      this.ctx.onSolved({ mistakes: this.mistakes });
    });
  }

  // ---------- flow ----------

  /**
   * The planks to choose from appear, the open gaps and then the planks glow, and an arrow stays
   * at the next open gap. That shows the question (where a plank is missing, what there is to
   * choose from), never which plank fits (rule 30). Nothing is said.
   */
  async intro() {
    this.buildPile();
    await this.wait(400);
    highlight(this.scene, () => [...this.pointGaps(3), ...this.pointPile()]);
    this.arrow = pointer(this.scene, () => this.nextGapPoint());
    await this.wait(300);
  }

  /** The next open gap, for the arrow. */
  nextGapPoint() {
    const g = this.openGaps()[0];
    return g === undefined ? null : { ...this.spots[g], r: PLANK / 2 };
  }

  /** Planks hop one after another, so the rhythm of the pattern becomes visible. */
  rhythm(count, gap = 340) {
    const idx = [...this.planks.keys()].sort((a, b) => a - b).slice(0, count);
    idx.forEach((i, k) =>
      this.scene.time.delayedCall(k * gap, () => {
        sfx.tap();
        this.scene.tweens.add({ targets: this.planks.get(i), y: this.spots[i].y - 18, duration: 130, yoyo: true });
      }),
    );
    const next = this.openGaps()[0];
    if (next !== undefined) {
      this.scene.time.delayedCall(idx.length * gap, () => ring(this.scene, this.spots[next].x, this.spots[next].y + 10, { repeat: 1 }).setScale(1.6));
    }
    return idx.length * gap;
  }

  // ---------- help ----------

  /**
   * Help comes only after a pause or mistakes.
   * 1: Piko shows *where*: the gap and the planks glow, his hand drags from the pile to the gap.
   * 2: Piko's try: the rhythm (or counting, for numbers), then he puts a plank of his choice into
   *    the first gap. He is right only about half the time (core/piko.js); a wrong one falls back.
   * 3: the emergency solution (only where no other way is left): every gap gets its right plank,
   *    so the game goes on. Always right; not Piko's skill.
   */
  help(level) {
    if (this.solved || this.busy) return;
    if (level === 1) this.showNextStep();
    else if (level === 2) this.pikoTry();
    else if (level === 3) this.solve();
  }

  /** Piko shows where a plank goes: the gap and the planks glow, and his hand drags from the pile to the gap. Never which plank. */
  showNextStep() {
    const gap = this.openGaps()[0];
    if (gap === undefined) return;
    this.ctx.piko?.hop?.();
    highlight(this.scene, () => [...this.pointGaps(1), ...this.pointPile()]);
    dragHand(this.scene, this.pileCenter, this.spots[gap]);
  }

  /** Piko has a go: "Let me try!", the rhythm, then a plank of his choice into the first gap. */
  pikoTry() {
    this.busy = true;
    this.ctx.piko.say('piko.myTry');
    const t = this.rhythm(this.params.sequence.length, 280);
    this.scene.time.delayedCall(t + 200, async () => {
      const gap = this.openGaps()[0];
      const right = this.params.sequence[gap];
      const tok = guessChoice(right, [...new Set(this.pile.map((e) => e.tok))]);
      const entry = this.pile.find((e) => e.tok === tok);
      if (!entry || gap === undefined) {
        this.busy = false;
        return;
      }
      await this.moveTo(entry, gap, 800);
      this.busy = false;
      if (tok === right) this.fill(gap, entry);
      else this.bounce(gap, entry); // Piko's slip: not the child's mistake
    });
  }

  /** The emergency solution: every open gap gets its right plank, one after another. */
  async solve() {
    this.busy = true;
    for (const gap of this.openGaps()) {
      const entry = this.pile.find((e) => e.tok === this.params.sequence[gap]);
      if (!entry) continue;
      await this.moveTo(entry, gap, 450);
      this.fill(gap, entry);
      await this.wait(250);
    }
    this.busy = false;
  }

  /** A plank from the pile flies to a gap. */
  moveTo(entry, gap, duration) {
    entry.obj.setDepth(9000);
    return new Promise((resolve) =>
      this.scene.tweens.add({ targets: entry.obj, x: this.spots[gap].x, y: this.spots[gap].y, duration, ease: 'Sine.easeInOut', onComplete: resolve }),
    );
  }
}
