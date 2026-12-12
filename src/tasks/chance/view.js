import { TaskView } from '../TaskView.js';
import { chanceOf, bestMachines, isMistake, drawBall } from './logic.js';
import { makeHit, pulse, wiggle, ring } from '../../view/draw.js';
import { highlight } from '../../view/highlight.js';
import { pointer } from '../../view/pointer.js';
import { guessChoice } from '../../core/piko.js';
import { createRng } from '../../core/random.js';
import { sfx } from '../../core/sfx.js';

const BALL = 13; // a ball in a globe
const DECK_BALL = 24; // a ball in the deck
const GLOBE = 74;

/**
 * Ball bridge, scene view: the deck is a row of coloured balls with gaps; each gap shows its
 * colour as a ring. On the near bank stand the ball machines: glass globes in which every ball
 * can be seen. A tap on a machine turns its crank: a random ball rolls out, into the next gap if
 * it has its colour, otherwise into the tray. The child sees the machine get emptier and chooses
 * again before every turn. Wrong balls stay in the tray during the task and roll back into their
 * machines at the end.
 */
export class ChanceView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const deck = ctx.deck ?? { x0: this.area.x0 + 40, x1: this.area.floorX1 - 40, y: this.H * 0.86 };
    this.rng = createRng(this.params.seed);
    this.machines = this.params.machines.map((m) => ({ ...m }));
    this.filled = new Set(ctx.progress?.filled ?? []);
    this.wrongInRow = 0;
    this.tray = [];
    const n = this.params.gaps.length;
    const x0 = deck.x0 + 60;
    const x1 = deck.x1 - 60;
    this.spots = this.params.gaps.map((_, i) => ({ x: n === 1 ? (x0 + x1) / 2 : x0 + ((x1 - x0) * i) / (n - 1), y: deck.y }));
    this.deckY = deck.y;
    this.buildDeck(deck);
    this.buildMachines();
    this.trayPos = { x: (this.area.x0 + this.area.x1) / 2 + 20, y: this.H * 0.9 };
    this.buildTray();
  }

  color(i) {
    return this.params.colors[i];
  }

  // ---------- building ----------

  /** Whole balls between the gaps, and each gap as a ring in its colour. */
  buildDeck(deck) {
    const g = this.scene.add.graphics().setDepth(deck.y - 2);
    const step = DECK_BALL * 2 + 4;
    for (let x = deck.x0 + 20; x < deck.x1 - 10; x += step) {
      if (this.spots.some((p) => Math.abs(p.x - x) < step * 0.75)) continue;
      g.fillStyle(0xb0bec5, 1);
      g.fillCircle(x, deck.y, DECK_BALL - 2);
    }
    this.gapMarks = new Map();
    this.balls = new Map();
    this.params.gaps.forEach((c, i) => {
      const p = this.spots[i];
      if (this.filled.has(i)) this.balls.set(i, this.ball(p.x, p.y, c, DECK_BALL));
      else {
        const m = this.scene.add.circle(p.x, p.y, DECK_BALL, this.color(c), 0.25).setStrokeStyle(6, this.color(c), 1).setDepth(p.y + 1);
        this.gapMarks.set(i, m);
      }
    });
  }

  ball(x, y, c, r) {
    const b = this.scene.add.container(x, y);
    const g = this.scene.add.graphics();
    g.fillStyle(this.color(c), 1);
    g.fillCircle(0, 0, r);
    g.fillStyle(0xffffff, 0.55);
    g.fillCircle(-r * 0.35, -r * 0.35, r * 0.3);
    b.add(g);
    b.c = c;
    return b.setDepth(y + 2);
  }

  /** The machines: a stand, a glass globe with its balls, a crank. */
  buildMachines() {
    const k = this.machines.length;
    const { x0, x1 } = this.area;
    this.views = this.machines.map((m, i) => {
      const x = k === 1 ? (x0 + x1) / 2 : x0 + 70 + ((x1 - x0 - 100) * i) / (k - 1);
      const y = this.H * 0.5;
      const c = this.scene.add.container(x, y).setDepth(y + 200);
      const g = this.scene.add.graphics();
      g.fillStyle(0xe53935, 1);
      g.fillRoundedRect(-40, GLOBE - 6, 80, 110, 14);
      g.fillStyle(0xb71c1c, 1);
      g.fillRect(-14, GLOBE + 50, 28, 26); // the chute
      g.fillStyle(0xffffff, 0.35);
      g.fillCircle(0, 0, GLOBE);
      g.lineStyle(5, 0x90a4ae, 1);
      g.strokeCircle(0, 0, GLOBE);
      c.add(g);
      const crank = this.scene.add.container(46, GLOBE + 40);
      const cg = this.scene.add.graphics();
      cg.lineStyle(7, 0x424242, 1);
      cg.lineBetween(0, 0, 26, 0);
      cg.fillStyle(0xffca28, 1);
      cg.fillCircle(26, 0, 9);
      crank.add(cg);
      c.add(crank);
      makeHit(c, GLOBE + 30, { offsetY: -GLOBE + 40 });
      c.on('pointerdown', () => this.turn(i));
      const view = { c, crank, x, y, balls: [] };
      this.fillGlobe(view, m);
      return view;
    });
  }

  /** The balls in a globe, packed from the bottom, mixed. */
  fillGlobe(view, m) {
    view.balls.forEach((b) => b.destroy());
    const colors = this.rng.shuffle(Object.entries(m).flatMap(([c, n]) => Array(n).fill(Number(c))));
    const spots = [];
    for (let row = 0; spots.length < colors.length; row++) {
      const y = GLOBE - BALL - 6 - row * (BALL * 1.8);
      const half = Math.sqrt(Math.max(0, GLOBE * GLOBE - y * y)) - BALL - 6;
      for (let x = -half + (row % 2) * BALL; x <= half; x += BALL * 2.1) spots.push({ x, y });
      if (row > 8) break;
    }
    view.balls = colors.map((c, i) => {
      const b = this.ball(spots[i].x, spots[i].y, c, BALL);
      view.c.add(b);
      return b;
    });
  }

  buildTray() {
    const { x, y } = this.trayPos;
    const g = this.scene.add.graphics().setDepth(y - 20);
    g.fillStyle(0x8d6e63, 1);
    g.fillEllipse(x, y, 230, 54);
    g.fillStyle(0x6d4c41, 1);
    g.fillEllipse(x, y - 6, 200, 36);
  }

  // ---------- state ----------

  openGaps() {
    return this.params.gaps.map((_, i) => i).filter((i) => !this.filled.has(i));
  }

  nextGap() {
    return this.openGaps()[0];
  }

  wantedColor() {
    const g = this.nextGap();
    return g === undefined ? null : this.params.gaps[g];
  }

  live(i) {
    return Object.values(this.machines[i]).some((n) => n > 0);
  }

  nextGapPoint() {
    const g = this.nextGap();
    return g === undefined ? null : { ...this.spots[g], r: DECK_BALL };
  }

  machinePoint(i) {
    const v = this.views[i];
    return { x: v.x, y: v.y, r: GLOBE };
  }

  // ---------- interaction ----------

  /** The child turns machine i. */
  turn(i, { byPiko = false } = {}) {
    if (!this.active || this.busy || this.solved) return;
    this.ctx.onActivity?.();
    const c = this.wantedColor();
    if (c === null) return;
    const v = this.views[i];
    if (!this.live(i)) {
      wiggle(this.scene, v.c, { angle: 4, repeat: 1 });
      return;
    }
    // The choice is what counts: a machine with a smaller chance for the wanted colour is a mistake.
    if (!byPiko && isMistake(this.machines, i, c)) this.mistake();
    const best = bestMachines(this.machines, c).includes(i);
    const got = drawBall(this.machines, i, { random: () => this.rng.next(), c, force: best && this.wrongInRow >= 3 });
    this.busy = true;
    this.scene.tweens.add({ targets: v.crank, angle: 360, duration: 500, onComplete: () => (v.crank.angle = 0) });
    sfx.tap();
    // The ball leaves the globe: the same colour, from the top of the pile.
    const k = v.balls.findIndex((b) => b.c === got);
    const inGlobe = v.balls.splice(k, 1)[0];
    inGlobe?.destroy();
    const out = this.ball(v.x, v.y + GLOBE + 70, got, BALL + 4);
    out.from = i;
    return new Promise((resolve) => {
      this.scene.time.delayedCall(450, () => {
        if (got === c) this.roll(out, this.nextGap(), resolve);
        else this.toTray(out, resolve);
      });
    });
  }

  /** The right colour rolls into the next gap. */
  roll(b, gap, done) {
    this.wrongInRow = 0;
    const p = this.spots[gap];
    b.setDepth(9000);
    this.scene.tweens.add({
      targets: b,
      x: p.x,
      y: p.y,
      scale: DECK_BALL / (BALL + 4),
      duration: 700,
      ease: 'Quad.easeIn',
      onComplete: () => {
        sfx.pop();
        b.setDepth(p.y + 2);
        this.balls.set(gap, b);
        this.gapMarks.get(gap)?.destroy();
        this.gapMarks.delete(gap);
        this.filled.add(gap);
        pulse(this.scene, b, { scale: 1.25, repeat: 0 });
        this.ctx.onProgress({ filled: [...this.filled] });
        this.busy = false;
        this.arrow?.move(() => this.nextGapPoint());
        if (!this.openGaps().length) this.succeed();
        else this.rescue();
        done?.();
      },
    });
  }

  /** Any other colour rolls into the tray, and stays there until the bridge is done. */
  toTray(b, done) {
    this.wrongInRow += 1;
    sfx.boing();
    const { x, y } = this.trayPos;
    const spot = { x: x - 80 + (this.tray.length % 7) * 26, y: y - 10 - Math.floor(this.tray.length / 7) * 16 };
    this.tray.push(b);
    this.scene.tweens.add({
      targets: b,
      x: spot.x,
      y: spot.y,
      duration: 600,
      ease: 'Bounce.easeOut',
      onComplete: () => {
        b.setDepth(spot.y + 2);
        wiggle(this.scene, b, { angle: 20, repeat: 1 });
        this.busy = false;
        this.rescue();
        done?.();
      },
    });
  }

  /** If no machine has the wanted colour any more, a ball of it rolls from the tray into the gap by itself. */
  rescue() {
    const c = this.wantedColor();
    if (c === null || this.machines.some((m) => (m[c] ?? 0) > 0)) return;
    const k = this.tray.findIndex((b) => b.c === c);
    if (k < 0) return;
    const b = this.tray.splice(k, 1)[0];
    this.busy = true;
    this.scene.time.delayedCall(400, () => this.roll(b, this.nextGap()));
  }

  succeed() {
    this.solved = true;
    this.busy = true;
    this.arrow?.stop();
    sfx.chime();
    // The balls in the tray roll back into their machines.
    for (const b of this.tray) {
      const v = this.views[b.from ?? 0];
      this.scene.tweens.add({ targets: b, x: v.x, y: v.y, scale: 0.6, alpha: 0, duration: 700, ease: 'Sine.easeIn', onComplete: () => b.destroy() });
    }
    this.tray = [];
    const order = [...this.balls.keys()].sort((a, b) => a - b);
    order.forEach((i, k) => this.scene.time.delayedCall(300 + k * 100, () => this.scene.tweens.add({ targets: this.balls.get(i), y: this.spots[i].y - 16, duration: 130, yoyo: true })));
    this.scene.time.delayedCall(900 + order.length * 100, () => {
      this.busy = false;
      this.ctx.onSolved({ mistakes: this.mistakes });
    });
  }

  // ---------- flow ----------

  /**
   * The gaps and then the machines glow, and an arrow stays at the next gap. That shows the
   * question (which colour is missing, where the balls come from), never which machine is
   * better (rule 30). Nothing is said.
   */
  async intro() {
    await this.wait(300);
    highlight(this.scene, () => [...this.openGaps().slice(0, 2).map((g) => ({ ...this.spots[g], r: DECK_BALL })), ...this.views.map((_, i) => this.machinePoint(i))]);
    this.arrow = pointer(this.scene, () => this.nextGapPoint());
    await this.wait(300);
  }

  // ---------- help ----------

  /**
   * Help comes only after a pause or mistakes.
   * 1: Piko shows *where to look*: one machine after another glows, and its balls of the wanted
   *    colour light up. He never says which machine is better.
   * 2: Piko's try: he turns a machine of his choice, the better one only about half the time.
   * 3: the emergency solution (only where no other way is left): the missing balls are put in.
   */
  help(level) {
    if (this.solved || this.busy) return;
    if (level === 1) this.showNextStep();
    else if (level === 2) this.pikoTry();
    else if (level === 3) this.solve();
  }

  showNextStep() {
    const c = this.wantedColor();
    if (c === null) return;
    this.ctx.piko?.hop?.();
    highlight(this.scene, () => this.views.map((_, i) => this.machinePoint(i)));
    this.views.forEach((v, i) =>
      this.scene.time.delayedCall(i * 900, () => v.balls.filter((b) => b.c === c).forEach((b) => pulse(this.scene, b, { scale: 1.5, repeat: 1 }))),
    );
  }

  /** Piko has a go: "Let me try!", then he turns a machine of his choice. */
  async pikoTry() {
    const c = this.wantedColor();
    if (c === null) return;
    this.ctx.piko.say('piko.myTry');
    const live = this.views.map((_, i) => i).filter((i) => this.live(i));
    const right = bestMachines(this.machines, c)[0];
    const pick = guessChoice(right, live);
    await this.wait(800);
    ring(this.scene, this.views[pick].x, this.views[pick].y + GLOBE, { repeat: 0 });
    await this.turn(pick, { byPiko: true });
  }

  /** The emergency solution: a ball of the right colour into every open gap. */
  async solve() {
    this.busy = true;
    for (const gap of this.openGaps()) {
      const c = this.params.gaps[gap];
      const i = this.views.findIndex((_, k) => (this.machines[k][c] ?? 0) > 0);
      if (i >= 0) {
        this.machines[i][c] -= 1;
        const v = this.views[i];
        const k = v.balls.findIndex((bb) => bb.c === c);
        if (k >= 0) v.balls.splice(k, 1)[0].destroy();
      }
      const from = i >= 0 ? this.views[i] : this.views[0];
      const b = this.ball(from.x, from.y + GLOBE + 70, c, BALL + 4);
      await new Promise((resolve) => this.roll(b, gap, resolve));
      if (this.solved) break;
      this.busy = true;
      await this.wait(200);
    }
  }

  /** Probability shown to tests and to the parent: the chance of the wanted colour per machine. */
  chances() {
    const c = this.wantedColor();
    return this.machines.map((m) => chanceOf(m, c));
  }
}
