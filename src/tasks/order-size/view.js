import { GapDeckView } from '../GapDeckView.js';
import { orderSize } from './logic.js';

const BW = 54; // width of a block
const DOT = 5;

/**
 * Stairs bridge, scene view (the shared gap block, GapDeckView): on the near half of the bridge a
 * stair of blocks is to be built, from the bottom up; from its top step a ramp leads down to the
 * far bank. Only the lowest free step takes a block. A block of the right length stands; a block
 * that is too short or too long tips over and rolls back (a mistake). Once the stair is whole,
 * the child and Piko climb it and walk down the ramp.
 */
export class StairsView extends GapDeckView {
  layout() {
    const deck = this.ctx.deck ?? { x0: this.area.x0 + 40, x1: this.area.floorX1 - 40, y: this.H * 0.86 };
    this.deckRef = deck;
    this.base = deck.y + 23; // the steps stand on the bridge's lower rail
    const x0 = deck.x0 + 34;
    const spots = this.params.lengths.map((len, i) => ({ x: x0 + BW / 2 + i * BW, y: this.base - (len * this.params.unit) / 2, len }));
    // From the top step a ramp leads down to the far end of the bridge.
    const last = spots[spots.length - 1];
    this.top = { x: last.x + BW / 2, y: this.base - last.len * this.params.unit };
    this.rampEnd = { x: deck.x1 - 16, y: deck.y };
    const g = this.scene.add.graphics().setDepth(this.rampEnd.y - 30);
    g.lineStyle(16, 0x6d4c41, 1);
    g.lineBetween(this.top.x, this.top.y + 6, this.rampEnd.x, this.rampEnd.y + 6);
    g.lineStyle(10, 0xa1887f, 1);
    g.lineBetween(this.top.x, this.top.y, this.rampEnd.x, this.rampEnd.y);
    g.fillStyle(0x6d4c41, 1);
    g.fillRect(this.top.x - 6, this.top.y, 10, this.base - this.top.y);
    this.ramp = g;
    this.pileBase = Math.min(this.top.y - 40, deck.y - 150);
    return { spots, gaps: spots.map((_, i) => i), pileCenter: { x: (deck.x0 + deck.x1) / 2, y: this.pileBase - 40 } };
  }

  get gapRadius() {
    return BW / 2;
  }

  get pieceRadius() {
    return 40;
  }

  /** Only the lowest free step takes a block: the stair is built from the bottom up. */
  openTargets() {
    return this.openGaps().slice(0, 1);
  }

  /** The arrow and the glow point at the foot of the next step, not at its height (that is the question). */
  gapPoint(g) {
    return { x: this.spots[g].x, y: this.base - 14 };
  }

  pieces() {
    const used = new Set();
    for (const step of this.filled) {
      const b = this.params.blocks.find((bl) => !used.has(bl.id) && this.fits(step, bl.id));
      if (b) used.add(b.id);
    }
    return this.params.blocks.map((b) => b.id).filter((id) => !used.has(id));
  }

  fits(step, id) {
    return orderSize.check(this.params, step, id);
  }

  rightPiece(step) {
    const inPile = this.pile.map((e) => e.piece);
    return this.params.blocks.find((b) => this.fits(step, b.id) && (!inPile.length || inPile.includes(b.id)))?.id;
  }

  /** The blocks stand side by side, their feet on one line, so their lengths can be compared. */
  pileHomes(pieces) {
    const step = BW + 22;
    return pieces.map((id, i) => ({
      x: this.pileCenter.x + (i - (pieces.length - 1) / 2) * step,
      y: this.pileBase - (this.params.blocks[id].len * this.params.unit) / 2,
    }));
  }

  drawFixed() {
    return null;
  }

  /** The empty step: a dashed footprint on the bridge, without a height. */
  drawGap(_i, p) {
    const g = this.scene.add.graphics().setDepth(this.base);
    const x = p.x - BW / 2 + 3;
    g.fillStyle(0x0d47a1, 0.3);
    g.fillRect(x, this.base - 12, BW - 6, 12);
    g.lineStyle(3, 0xffffff, 0.9);
    for (let d = 0; d < BW - 6; d += 10) g.lineBetween(x + d, this.base - 12, x + Math.min(d + 5, BW - 6), this.base - 12);
    return g;
  }

  /** A block standing upright, as long as `len` units, with as many dots on the lower levels. */
  drawPiece(id, x, y) {
    const { len } = this.params.blocks[id];
    const h = len * this.params.unit;
    const c = this.scene.add.container(x, y);
    const g = this.scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillRoundedRect(-BW / 2 + 4, -h / 2 + 4, BW, h, 6);
    g.fillStyle(0xffb74d, 1);
    g.fillRoundedRect(-BW / 2, -h / 2, BW, h, 6);
    g.lineStyle(3, 0xe65100, 1);
    g.strokeRoundedRect(-BW / 2, -h / 2, BW, h, 6);
    if (this.params.dots) {
      g.fillStyle(0x5d4037, 1);
      for (let k = 0; k < len; k++) g.fillCircle(0, -h / 2 + (k + 0.5) * this.params.unit, DOT);
    }
    c.add(g);
    return c;
  }

  /** On a step: drawn behind whoever stands on top of it. */
  placed(step, id, p) {
    const h = this.params.blocks[id].len * this.params.unit;
    return this.drawPiece(id, p.x, this.base - h / 2).setDepth(this.base - h - 6);
  }

  /** Into a step: the block stands on the bridge, wherever its length ends. */
  fill(step, entry) {
    super.fill(step, entry);
  }

  /** A wrong block tips over and rolls back. */
  bounce(step, entry) {
    const p = this.gapPoint(step);
    const h = this.params.blocks[entry.piece].len * this.params.unit;
    this.scene.tweens.add({
      targets: entry.obj,
      x: p.x,
      y: this.base - h / 2,
      duration: 150,
      onComplete: () => {
        this.scene.tweens.add({ targets: entry.obj, angle: 80, duration: 280, ease: 'Quad.easeIn', yoyo: true, onComplete: () => this.goHome(entry) });
      },
    });
    super.bounceSound?.();
  }

  /** Over the stair: up the steps, then down the ramp, then on as the place goes. */
  walkPath(path) {
    const steps = this.spots.map((p) => ({ x: p.x, y: this.base - p.len * this.params.unit }));
    return [{ x: this.spots[0].x - BW, y: this.deckRef.y - 8 }, ...steps, this.top, this.rampEnd, ...path.slice(-1)];
  }
}
