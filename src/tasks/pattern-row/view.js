import { GapDeckView } from '../GapDeckView.js';
import { drawToken, ring } from '../../view/draw.js';
import { sfx } from '../../core/sfx.js';

const PLANK = 62;
const PILE = 88;

/**
 * Pattern row, scene view: the bridge's deck with some planks missing (the shared gap block,
 * GapDeckView). The child drags the plank that continues the pattern into each gap. No words: the
 * bridge's line says it is broken, the gaps and the pile show what to do. A plank that does not
 * fit wobbles and falls back. Before Piko's try, the planks hop in the rhythm of the pattern.
 */
export class PatternRowView extends GapDeckView {
  /**
   * The row is the deck of the bridge (the place's obstacle): its planks lie over the river, the
   * gaps are the holes. Without a deck it lies along the bottom in a frame of its own. On a
   * bridge the planks to choose from wait right above it, where they go (away from the screen
   * edge: a drag that starts at the bottom edge can move the whole page on a phone).
   */
  layout() {
    const { H, area } = this;
    const deck = this.ctx.deck;
    const L = this.params.sequence.length;
    this.rowY = deck ? deck.y : H * 0.9;
    const x0 = deck ? deck.x0 + 44 : area.x0 + 50;
    const x1 = deck ? deck.x1 - 44 : area.floorX1 - 40;
    if (!deck) this.buildFrame(x0, x1);
    const spots = this.params.sequence.map((_, i) => ({ x: x0 + ((x1 - x0) * i) / (L - 1), y: this.rowY }));
    this.pileCenter = deck ? { x: (deck.x0 + deck.x1) / 2, y: deck.y - 190 } : { x: (area.x0 + area.x1) / 2, y: this.rowY - 170 };
    return { spots, gaps: this.params.gaps, pileCenter: this.pileCenter };
  }

  get refill() {
    return true; // a pattern needs the same plank more than once
  }

  get gapRadius() {
    return PLANK / 2;
  }

  get pieceRadius() {
    return PILE / 2;
  }

  pieces() {
    return [...this.params.choices];
  }

  fits(gap, tok) {
    return this.params.sequence[gap] === tok;
  }

  rightPiece(gap) {
    return this.params.sequence[gap];
  }

  drawFixed(i, p) {
    return drawToken(this.scene, p.x, p.y, this.params.tokens[this.params.sequence[i]], PLANK).setDepth(p.y + 1);
  }

  drawGap(_i, p) {
    return this.scene.add.rectangle(p.x, p.y, PLANK, PLANK, 0x0d47a1, 0.3).setStrokeStyle(5, 0xffffff, 0.9).setDepth(p.y + 1);
  }

  drawPiece(tok, x, y) {
    return drawToken(this.scene, x, y, this.params.tokens[tok], PILE);
  }

  placed(gap, tok, p) {
    return drawToken(this.scene, p.x, p.y, this.params.tokens[tok], PLANK).setDepth(p.y + 1);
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

  /** Before Piko's try: the rhythm of the pattern. */
  pikoWarmup() {
    return this.rhythm(this.params.sequence.length, 280);
  }

  /** Planks hop one after another, so the rhythm of the pattern becomes visible. */
  rhythm(count, gap = 340) {
    const idx = [...this.fixed.keys()].sort((a, b) => a - b).slice(0, count);
    idx.forEach((i, k) =>
      this.scene.time.delayedCall(k * gap, () => {
        sfx.tap();
        this.scene.tweens.add({ targets: this.fixed.get(i), y: this.spots[i].y - 18, duration: 130, yoyo: true });
      }),
    );
    const next = this.openGaps()[0];
    if (next !== undefined) {
      this.scene.time.delayedCall(idx.length * gap, () => ring(this.scene, this.spots[next].x, this.spots[next].y + 10, { repeat: 1 }).setScale(1.6));
    }
    return idx.length * gap;
  }
}
