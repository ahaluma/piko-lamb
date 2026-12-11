import { TaskView } from '../TaskView.js';
import { patternBridge } from './logic.js';
import { drawToken, makeHit, wiggle, pulse, ring } from '../../view/draw.js';
import { speak } from '../../core/i18n.js';
import { sfx } from '../../core/sfx.js';
import { lerp } from '../../view/iso.js';

const PLANK = 34;
const PILE = 54;

/** Pattern bridge: drag the plank that continues the pattern into each gap. */
export class PatternBridgeView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { edge } = ctx;
    this.A = ctx.pos(edge.from);
    this.B = ctx.pos(edge.to);
    this.filled = new Set(ctx.progress?.filled ?? []);
    this.choices = [...this.params.choices];
    const L = this.params.sequence.length;
    this.spots = this.params.sequence.map((_, i) => lerp(this.A, this.B, 0.1 + (0.8 * i) / (L - 1)));

    this.gapMarks = new Map();
    this.planks = new Map();
    this.params.sequence.forEach((tok, i) => {
      const p = this.spots[i];
      if (this.params.gaps.includes(i) && !this.filled.has(i)) {
        const mark = scene.add.rectangle(p.x, p.y, PLANK, PLANK, 0x1a237e, 0.25).setStrokeStyle(3, 0xffffff, 0.8);
        mark.setDepth(p.y + 1);
        this.gapMarks.set(i, mark);
      } else {
        this.planks.set(i, drawToken(scene, p.x, p.y, this.params.tokens[tok], PLANK).setDepth(p.y + 1));
      }
    });
    this.pile = [];
  }

  zone() {
    return [this.ctx.edge.from, this.ctx.edge.to];
  }

  focusBounds() {
    const c = this.pileCenter ?? lerp(this.A, this.B, 0.5);
    const half = (this.choices.length * (PILE + 26)) / 2;
    const xs = [this.A.x, this.B.x, c.x - half, c.x + half];
    const ys = [this.A.y - 70, this.B.y - 70, this.A.y + 40, this.B.y + 40, c.y - 50, c.y + 50];
    const x = Math.min(...xs);
    const y = Math.min(...ys);
    return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
  }

  openGaps() {
    return this.params.gaps.filter((g) => !this.filled.has(g));
  }

  // ---------- pile of planks ----------

  /** The pile goes beside the near end of the bridge, on dry land and away from other places. */
  pileCenterFor(fromNodeId) {
    const near = fromNodeId === this.ctx.edge.to ? this.B : this.A;
    const far = near === this.A ? this.B : this.A;
    const len = Math.hypot(far.x - near.x, far.y - near.y);
    const dir = { x: (far.x - near.x) / len, y: (far.y - near.y) / len };
    let perp = { x: -dir.y, y: dir.x };
    if (perp.y < 0) perp = { x: -perp.x, y: -perp.y };
    const half = ((this.choices.length - 1) * (PILE + 26)) / 2;
    const candidates = [];
    for (const side of [1, -1]) {
      for (const dist of [120, 170]) {
        for (const along of [70, -40]) {
          candidates.push({ x: near.x + perp.x * dist * side + dir.x * along, y: near.y + perp.y * dist * side + dir.y * along });
        }
      }
    }
    const own = [this.ctx.edge.from, this.ctx.edge.to];
    const fits = (c) => [-half, 0, half].every((dx) => this.ctx.isFree({ x: c.x + dx, y: c.y }, own));
    return candidates.find(fits) ?? candidates[0];
  }

  reservedSpots() {
    const spots = [];
    for (const id of [this.ctx.edge.from, this.ctx.edge.to]) {
      const c = this.pileCenterFor(id);
      for (const dx of [-90, 0, 90]) spots.push({ x: c.x + dx, y: c.y });
    }
    return spots;
  }

  buildPile(fromNodeId) {
    this.fromNode = fromNodeId;
    this.pile.forEach((p) => p.obj.destroy());
    this.pile = [];
    this.pileCenter = this.pileCenterFor(fromNodeId);
    this.choices.forEach((tok, i) => {
      const home = { x: this.pileCenter.x + (i - (this.choices.length - 1) / 2) * (PILE + 26), y: this.pileCenter.y };
      this.spawnPileToken(tok, home);
    });
  }

  spawnPileToken(tok, home) {
    const obj = drawToken(this.scene, home.x, home.y, this.params.tokens[tok], PILE).setDepth(home.y + 500);
    makeHit(obj, 40, { draggable: true });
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
    let bestD = 48;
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
      speak('piko.oops');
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
    this.spawnPileToken(entry.tok, entry.home);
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
      this.scene.time.delayedCall(250 + k * 90, () => this.scene.tweens.add({ targets: this.planks.get(i), y: this.spots[i].y - 10, duration: 120, yoyo: true })),
    );
    this.scene.time.delayedCall(450 + order.length * 90, () => {
      speak('piko.yay');
      this.busy = false;
      this.ctx.onSolved({ mistakes: this.mistakes });
    });
  }

  showSolved() {
    super.showSolved();
    for (const g of this.params.gaps) {
      if (this.planks.has(g)) continue;
      const p = this.spots[g];
      this.planks.set(g, drawToken(this.scene, p.x, p.y, this.params.tokens[this.params.sequence[g]], PLANK).setDepth(p.y + 1));
      this.gapMarks.get(g)?.destroy();
    }
  }

  activate(fromNodeId) {
    super.activate(fromNodeId);
    if (this.solved) return;
    this.buildPile(fromNodeId);
    this.scene.time.delayedCall(300, () => this.rhythm(Math.min(this.params.unit.length * 2, this.params.sequence.length)));
  }

  deactivate() {
    super.deactivate();
    this.pile.forEach((e) => e.obj.destroy());
    this.pile = [];
  }

  /** Planks hop one after another, so the rhythm of the pattern becomes visible. */
  rhythm(count, gap = 320) {
    const idx = [...this.planks.keys()].sort((a, b) => a - b).slice(0, count);
    idx.forEach((i, k) =>
      this.scene.time.delayedCall(k * gap, () => {
        sfx.tap();
        this.scene.tweens.add({ targets: this.planks.get(i), y: this.spots[i].y - 12, duration: 120, yoyo: true });
      }),
    );
    const next = this.openGaps()[0];
    if (next !== undefined) {
      this.scene.time.delayedCall(idx.length * gap, () => ring(this.scene, this.spots[next].x, this.spots[next].y + 6, { repeat: 1 }));
    }
    return idx.length * gap;
  }

  // ---------- help ----------

  help(level) {
    if (this.solved || this.busy) return;
    if (level === 1) {
      this.rhythm(this.params.unit.length * 2);
    } else if (level === 2) {
      // Simplify: fewer choices (at most one plank that doesn't fit).
      const needed = [...new Set(this.openGaps().map((g) => this.params.sequence[g]))];
      const others = this.choices.filter((c) => !needed.includes(c));
      this.choices = [...needed, ...others.slice(0, needed.length > 1 ? 0 : 1)].sort(() => 0.5 - Math.random());
      this.buildPile(this.fromNode);
    } else if (level === 3) {
      this.demonstrate();
    }
  }

  /** Piko shows it: the whole rhythm, then he puts the right plank into the first gap. */
  demonstrate() {
    this.busy = true;
    this.ctx.piko.say('piko.together');
    const t = this.rhythm(this.params.sequence.length, 260);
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
        duration: 700,
        ease: 'Sine.easeInOut',
        onComplete: () => this.fill(gap, entry),
      });
    });
  }
}
