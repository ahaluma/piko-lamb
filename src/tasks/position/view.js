import { GapDeckView } from '../GapDeckView.js';
import { position } from './logic.js';
import { fillShape } from '../../view/shapes.js';
import { dragHand } from '../../view/draw.js';
import { highlight } from '../../view/highlight.js';

const CELL = 60;
const STEP = 78;
const MINI = 26;

/**
 * Building-plan bridge, scene view (the shared gap block, GapDeckView): the deck is a grid of
 * empty fields; on the near bank stands a crate whose lid shows the plan, the same grid with the
 * tiles in it. The child lays each tile where the plan has it. A tile that does not belong in a
 * field slides back (a mistake). Once the deck looks like the plan, the bridge holds.
 */
export class PlanView extends GapDeckView {
  layout() {
    const deck = this.ctx.deck ?? { x0: this.area.x0 + 40, x1: this.area.floorX1 - 40, y: this.H * 0.86 };
    const { rows, cols } = this.params;
    const cx = (deck.x0 + deck.x1) / 2;
    const rowY = rows === 1 ? [deck.y] : [deck.y - 36, deck.y + 36]; // back row, front row
    const spots = [];
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) spots.push({ x: cx + (c - (cols - 1) / 2) * STEP, y: rowY[r] });
    this.buildCrate();
    return { spots, gaps: spots.map((_, i) => i), pileCenter: { x: cx, y: deck.y - 200 } };
  }

  /** The crate on the near bank, its lid showing the plan. */
  buildCrate() {
    const { rows, cols, plan } = this.params;
    const x = this.area.x1 - 20;
    const y = this.H * 0.66;
    const w = cols * (MINI + 10) + 30;
    const h = rows * (MINI + 10) + 30;
    const g = this.scene.add.graphics().setDepth(y);
    g.fillStyle(0x8d6e63, 1);
    g.fillRoundedRect(x - w / 2 - 6, y, w + 12, 70, 8);
    g.lineStyle(3, 0x5d4037, 1);
    for (let k = 1; k < 3; k++) g.lineBetween(x - w / 2 - 6, y + k * 23, x + w / 2 + 6, y + k * 23);
    // The lid stands open behind the crate and shows the plan.
    g.fillStyle(0xd7ccc8, 1);
    g.fillRoundedRect(x - w / 2, y - h - 6, w, h, 10);
    g.lineStyle(4, 0x6d4c41, 1);
    g.strokeRoundedRect(x - w / 2, y - h - 6, w, h, 10);
    this.planCells = [];
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < cols; c++) {
        const px = x + (c - (cols - 1) / 2) * (MINI + 10);
        const py = y - h - 6 + 15 + MINI / 2 + r * (MINI + 10);
        this.planCells.push({ x: px, y: py });
        g.fillStyle(0xffffff, 0.6);
        g.fillRect(px - MINI / 2 - 2, py - MINI / 2 - 2, MINI + 4, MINI + 4);
        this.drawKind(g, plan[r * cols + c], px, py, MINI);
      }
    this.crate = { x, y: y - h / 2 - 6, r: Math.max(w, h) / 2 + 8 };
  }

  drawKind(g, kind, x, y, size) {
    const k = this.params.kinds[kind];
    g.fillStyle(k.color, 1);
    if (k.shape === 'square') g.fillRoundedRect(x - size / 2, y - size / 2, size, size, size * 0.15);
    else fillShape(g, k.shape, x, y, size / 2);
  }

  get gapRadius() {
    return CELL / 2;
  }

  get pieceRadius() {
    return 36;
  }

  pileHomes(pieces) {
    const step = 84;
    return pieces.map((_, i) => ({ x: this.pileCenter.x + (i - (pieces.length - 1) / 2) * step, y: this.pileCenter.y }));
  }

  pieces() {
    const used = new Set();
    for (const cell of this.filled) {
      const t = this.params.tiles.find((tl) => !used.has(tl.id) && this.fits(cell, tl.id));
      if (t) used.add(t.id);
    }
    return this.params.tiles.map((t) => t.id).filter((id) => !used.has(id));
  }

  fits(cell, id) {
    return position.check(this.params, cell, id);
  }

  rightPiece(cell) {
    const inPile = this.pile.map((e) => e.piece);
    return this.params.tiles.find((t) => this.fits(cell, t.id) && (!inPile.length || inPile.includes(t.id)))?.id;
  }

  /** What lights up at the start: the plan first, then the empty fields, then the tiles. */
  pointPile() {
    return [this.crate, { ...this.pileCenter, r: this.pieceRadius }];
  }

  drawFixed() {
    return null;
  }

  drawGap(_i, p) {
    return this.scene.add.rectangle(p.x, p.y, CELL, CELL, 0x0d47a1, 0.3).setStrokeStyle(4, 0xffffff, 0.9).setDepth(p.y + 1);
  }

  drawPiece(id, x, y) {
    const c = this.scene.add.container(x, y);
    const g = this.scene.add.graphics();
    g.fillStyle(0x6d4c41, 1);
    g.fillRoundedRect(-CELL / 2 - 2, -CELL / 2 + 2, CELL + 4, CELL + 4, 8);
    g.fillStyle(0xfafafa, 1);
    g.fillRoundedRect(-CELL / 2, -CELL / 2, CELL, CELL, 8);
    this.drawKind(g, this.params.tiles[id].kind, 0, 0, CELL * 0.7);
    c.add(g);
    return c;
  }

  placed(_cell, id, p) {
    return this.drawPiece(id, p.x, p.y).setDepth(p.y + 2);
  }

  /** Piko shows where: first the field on the plan, then the same field on the bridge, then his hand. Never which tile. */
  showNextStep() {
    const cell = this.openTargets()[0];
    if (cell === undefined) return;
    this.ctx.piko?.hop?.();
    highlight(this.scene, () => [{ ...this.planCells[cell], r: MINI }, { ...this.spots[cell], r: CELL / 2 }]);
    this.scene.time.delayedCall(1800, () => dragHand(this.scene, this.pileCenter, this.spots[cell]));
  }
}
