import { TaskView } from '../TaskView.js';
import { patternBridge } from './logic.js';

const LINES = { ask: 'bridge.ask', hint: 'bridge.hint', wrong: 'bridge.wrong', thanks: 'bridge.thanks' };
import { drawToken, drawGuard, makeHit, wiggle, pulse, ring } from '../../view/draw.js';
import { sfx } from '../../core/sfx.js';
import { Pointer } from '../../view/pointer.js';

const PLANK = 62;
const PILE = 88;

/**
 * Pattern bridge, scene view: a bridge over the river with missing planks.
 * The child drags the plank that continues the pattern into each gap.
 */
export class PatternBridgeView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H } = this;
    this.lines = { ...LINES, ...this.constructor.lines };
    this.filled = new Set(ctx.progress?.filled ?? []);
    this.choices = [...this.params.choices];
    this.bridgeY = H * 0.72;
    const L = this.params.sequence.length;
    const x0 = W * 0.26;
    const x1 = W * 0.74;
    this.spots = this.params.sequence.map((_, i) => ({ x: x0 + ((x1 - x0) * i) / (L - 1), y: this.bridgeY }));
    // The planks wait right above the bridge, away from the screen edge (a drag that starts at
    // the bottom edge can move the whole page on a phone).
    this.pileCenter = { x: W * 0.5, y: this.bridgeY - 150 };

    this.buildBridge(x0, x1);
    // The bridge keeper (a beaver) waits on the child's side of the river, next to the bridge.
    const keeper = ctx.region.bridgeKeeper;
    if (keeper) {
      this.keeper = drawGuard(scene, W * 0.2, this.bridgeY - 50, keeper).setScale(1.6).setDepth(this.bridgeY - 50);
      this.pointer = new Pointer(scene, this.keeper);
      makeHit(this.keeper, 60, { offsetY: -45 });
      this.keeper.on('pointerdown', () => {
        if (!this.active || this.busy || this.solved) return;
        this.ctx.onActivity();
        this.keeperSay(this.lines.hint, { point: () => this.pointGaps(1) });
        this.rhythm(this.params.unit.length * 2);
      });
    }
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

  /** The keeper speaks and hops; without a keeper Piko says it. */
  keeperSay(key, opts = {}) {
    this.helperSay(key, opts);
    if (this.keeper) this.scene.tweens.add({ targets: this.keeper, y: this.keeper.y - 20, duration: 150, yoyo: true, repeat: 1 });
  }

  pikoSpot() {
    return { x: this.W * 0.11, y: this.bridgeY + 50 };
  }

  exitSpot() {
    return { x: this.W + 140, y: this.bridgeY + 10 };
  }

  buildBridge(x0, x1) {
    const g = this.scene.add.graphics().setDepth(this.bridgeY - 10);
    const y = this.bridgeY;
    g.fillStyle(0x000000, 0.15);
    g.fillRect(x0 - 50, y + PLANK / 2 + 4, x1 - x0 + 100, 14);
    g.fillStyle(0x6d4c41, 1);
    g.fillRoundedRect(x0 - 50, y - PLANK / 2 - 18, x1 - x0 + 100, 12, 6);
    g.fillRoundedRect(x0 - 50, y + PLANK / 2 + 6, x1 - x0 + 100, 12, 6);
    for (const x of [x0 - 50, x1 + 40]) {
      g.fillRoundedRect(x, y - PLANK / 2 - 50, 12, PLANK + 76, 6);
    }
  }

  /** What the pointer shows: the open gaps. */
  pointGaps(max) {
    return this.openGaps().slice(0, max).map((g) => ({ ...this.spots[g], r: PLANK / 2 }));
  }

  /** What the pointer shows: the planks to choose from. */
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
    makeHit(obj, 56, { draggable: true });
    const entry = { obj, tok, home };
    obj.on('dragstart', () => {
      entry.dragging = this.active && !this.busy && !this.solved;
      if (!entry.dragging) return;
      this.ctx.onActivity();
      obj.setDepth(9000);
    });
    obj.on('drag', (_p, x, y) => entry.dragging && obj.setPosition(x, y));
    obj.on('dragend', () => entry.dragging && this.onDrop(entry));
    obj.setScale(0);
    this.scene.tweens.add({ targets: obj, scale: 1, duration: 250, ease: 'Back.easeOut' });
    this.pile.push(entry);
    return entry;
  }

  nearestGap(x, y) {
    let best = null;
    let bestD = 75;
    for (const g of this.openGaps()) {
      const d = Math.hypot(this.spots[g].x - x, this.spots[g].y - y);
      if (d < bestD) {
        best = g;
        bestD = d;
      }
    }
    return best;
  }

  onDrop(entry) {
    entry.dragging = false;
    this.ctx.onActivity();
    const gap = this.nearestGap(entry.obj.x, entry.obj.y);
    if (gap === null) {
      this.goHome(entry);
      return;
    }
    if (patternBridge.check(this.params, gap, entry.tok)) {
      this.fill(gap, entry);
    } else {
      // Doesn't fit: it wobbles in the gap and falls back. Visible, not punished.
      this.mistake();
      this.keeperSay(this.lines.wrong, { point: () => this.pointPile() });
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
    this.ctx.onProgress({ filled: [...this.filled] });
    if (!this.openGaps().length) this.succeed();
  }

  succeed() {
    this.solved = true;
    this.busy = true;
    sfx.chime();
    this.pile.forEach((e) => this.scene.tweens.add({ targets: e.obj, scale: 0, duration: 250, onComplete: () => e.obj.destroy() }));
    this.pile = [];
    // A little wave runs over the finished bridge.
    const order = [...this.planks.keys()].sort((a, b) => a - b);
    order.forEach((i, k) =>
      this.scene.time.delayedCall(300 + k * 100, () => this.scene.tweens.add({ targets: this.planks.get(i), y: this.spots[i].y - 16, duration: 130, yoyo: true })),
    );
    this.scene.time.delayedCall(500 + order.length * 100, () => {
      this.keeperSay(this.lines.thanks, { flush: true });
      this.busy = false;
      this.scene.time.delayedCall(900, () => this.ctx.onSolved({ mistakes: this.mistakes }));
    });
  }

  // ---------- flow ----------

  async intro() {
    // On arrival the helper turns to the child, greets and asks right away.
    if (this.keeper) wiggle(this.scene, this.keeper, { angle: 6, repeat: 3 });
    this.keeperSay('helper.hello');
    this.keeperSay(this.lines.ask, { point: () => this.pointGaps(2) });
    await this.wait(3200);
    this.buildPile();
    await this.wait(500);
  }

  activate() {
    super.activate();
    this.rhythm(Math.min(this.params.unit.length * 2, this.params.sequence.length));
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

  help(level) {
    if (this.solved || this.busy) return;
    if (level === 1) {
      this.keeperSay(this.lines.hint, { point: () => this.pointGaps(1) });
      this.rhythm(this.params.unit.length * 2);
    } else if (level === 2) {
      // Simplify: fewer choices (at most one plank that doesn't fit).
      const needed = [...new Set(this.openGaps().map((g) => this.params.sequence[g]))];
      const others = this.choices.filter((c) => !needed.includes(c));
      this.choices = [...needed, ...others.slice(0, needed.length > 1 ? 0 : 1)].sort(() => 0.5 - Math.random());
      this.buildPile();
    } else if (level === 3) {
      this.demonstrate();
    }
  }

  /** Piko shows it: the whole rhythm, then he puts the right plank into the first gap. */
  demonstrate() {
    this.busy = true;
    this.ctx.piko.say('piko.together');
    const t = this.rhythm(this.params.sequence.length, 280);
    this.scene.time.delayedCall(t + 200, () => {
      const gap = this.openGaps()[0];
      const entry = this.pile.find((e) => e.tok === this.params.sequence[gap]);
      this.busy = false;
      if (!entry) return;
      entry.obj.setDepth(9000);
      this.scene.tweens.add({
        targets: entry.obj,
        x: this.spots[gap].x,
        y: this.spots[gap].y,
        duration: 800,
        ease: 'Sine.easeInOut',
        onComplete: () => this.fill(gap, entry),
      });
    });
  }
}
