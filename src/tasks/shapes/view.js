import { GapDeckView } from '../GapDeckView.js';
import { fillShape, strokeShape } from '../../view/shapes.js';

const PLATE = 92;

/**
 * Shape bridge, scene view (the shared gap block, GapDeckView): over the river lie stone plates,
 * each with a hole in a form. Stones in those forms wait above the bridge. A stone of the same
 * form and size clicks in; any other lies crooked on the hole, wobbles and slides back (a
 * mistake). A turned stone (level 3) turns straight as it clicks in. Once every hole is filled,
 * the bridge holds.
 */
export class ShapesView extends GapDeckView {
  layout() {
    const deck = this.ctx.deck ?? { x0: this.area.x0 + 40, x1: this.area.floorX1 - 40, y: this.H * 0.86 };
    const n = this.params.holes.length;
    const x0 = deck.x0 + 70;
    const x1 = deck.x1 - 70;
    const spots = this.params.holes.map((_, i) => ({ x: n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1), y: deck.y }));
    // The stone plates are the deck; they stay, the holes in them get filled.
    const g = this.scene.add.graphics().setDepth(deck.y - 5);
    for (const p of spots) {
      g.fillStyle(0x000000, 0.18);
      g.fillRoundedRect(p.x - PLATE / 2 + 4, p.y - PLATE / 2 + 6, PLATE, PLATE, 14);
      g.fillStyle(0xbcaaa4, 1);
      g.fillRoundedRect(p.x - PLATE / 2, p.y - PLATE / 2, PLATE, PLATE, 14);
      g.lineStyle(4, 0x8d6e63, 1);
      g.strokeRoundedRect(p.x - PLATE / 2, p.y - PLATE / 2, PLATE, PLATE, 14);
    }
    this.plates = g;
    return { spots, gaps: this.params.holes.map((_, i) => i), pileCenter: { x: (deck.x0 + deck.x1) / 2, y: deck.y - 200 } };
  }

  get gapRadius() {
    return PLATE / 2;
  }

  get pieceRadius() {
    return 46;
  }

  /** Every stone, but not those already in a hole (when the scene is opened again). */
  pieces() {
    const used = new Set();
    for (const hole of this.filled) {
      const s = this.params.stones.find((st) => !used.has(st.id) && this.fits(hole, st.id));
      if (s) used.add(s.id);
    }
    return this.params.stones.map((s) => s.id).filter((id) => !used.has(id));
  }

  fits(hole, id) {
    const h = this.params.holes[hole];
    const s = this.params.stones[id];
    return h.shape === s.shape && h.size === s.size;
  }

  rightPiece(hole) {
    const inPile = this.pile.map((e) => e.piece);
    return this.params.stones.find((s) => this.fits(hole, s.id) && (!inPile.length || inPile.includes(s.id)))?.id;
  }

  radius(size) {
    return this.params.sizes[size];
  }

  drawFixed() {
    return null;
  }

  /** The hole: dark, in its form, with a light rim. */
  drawGap(i, p) {
    const h = this.params.holes[i];
    const g = this.scene.add.graphics().setDepth(p.y + 1);
    g.fillStyle(0x3e2723, 0.9);
    fillShape(g, h.shape, p.x, p.y, this.radius(h.size));
    g.lineStyle(4, 0xefebe9, 0.9);
    strokeShape(g, h.shape, p.x, p.y, this.radius(h.size) + 2);
    return g;
  }

  /** A stone: a colour that says nothing about its form, a darker rim; turned on level 3. */
  drawPiece(id, x, y, { straight = false } = {}) {
    const s = this.params.stones[id];
    const c = this.scene.add.container(x, y);
    const g = this.scene.add.graphics();
    const r = this.radius(s.size);
    g.fillStyle(0x000000, 0.18);
    fillShape(g, s.shape, 3, 5, r);
    g.fillStyle(s.color, 1);
    fillShape(g, s.shape, 0, 0, r);
    g.lineStyle(4, 0x4e342e, 0.6);
    strokeShape(g, s.shape, 0, 0, r);
    c.add(g);
    c.setAngle(straight ? 0 : s.angle);
    return c;
  }

  placed(_hole, id, p) {
    return this.drawPiece(id, p.x, p.y, { straight: true }).setDepth(p.y + 2);
  }
}
