import { TaskView } from '../TaskView.js';
import { balance } from './logic.js';
import { drawItem, wiggle, pulse, dragHand } from '../../view/draw.js';
import { highlight } from '../../view/highlight.js';
import { guessAmount } from '../../core/piko.js';
import { draggable, target } from '../../view/drag.js';
import { speakNumber } from '../../core/i18n.js';
import { sfx } from '../../core/sfx.js';
import { pointer } from '../../view/pointer.js';

const ITEM_R = 22;
const DEG_PER_ITEM = 4;
const MAX_TILT = 14;
const BASKET_W = 150;

/**
 * Balance, scene view: a seesaw on a rock. The far basket (left, away from the child) holds the
 * items that stay; the child drags the same kind from the pile into the near basket (right). The seesaw tilts towards the heavier
 * side, and lies level when both sides hold the same number. No words and no counting along:
 * the bridge's line says it is broken, the crooked seesaw shows the rest. Counting aloud is help.
 */
export class BalanceView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H, area } = this;
    // The seesaw is the bridge (the place's obstacle): it spans the river, the child's basket on the
    // near bank (left), the basket with the things that stay on the far bank. Level, it can be
    // walked over. Without a deck it stands in the free area, the child's basket towards the child.
    const deck = ctx.deck;
    this.pivot = deck ? { x: (deck.x0 + deck.x1) / 2, y: deck.y } : { x: (area.x0 + area.x1) / 2, y: H * 0.66 };
    this.half = deck ? (deck.x1 - deck.x0) / 2 : Math.min(W * 0.19, (area.x1 - area.x0) / 2 - 10); // half the length of the beam
    this.nearSide = deck ? -1 : 1; // -1: the child's basket is on the left
    // The things to put in wait right above the seesaw, away from the screen edge (a drag that
    // starts at the bottom edge can move the whole page on a phone).
    this.pileY = deck ? deck.y - 210 : this.pivot.y - 170;
    this.pileX = deck ? [deck.x0 + 50, deck.x1 - 50] : [area.x0 + 40, area.x1 - 40];
    this.near = []; // items in the near basket
    this.pile = [];
    this.buildBeam();
    this.setTilt(false);
  }

  // ---------- building ----------

  buildBeam() {
    const { scene, pivot: P, half } = this;
    // A rock carries the seesaw.
    const rock = (this.rock = scene.add.graphics().setDepth(P.y - 2));
    rock.fillStyle(0x8d8d8d, 1);
    rock.fillTriangle(P.x - 46, P.y + 90, P.x + 46, P.y + 90, P.x, P.y + 6);
    rock.fillStyle(0x6d6d6d, 1);
    rock.fillCircle(P.x, P.y + 8, 12);

    this.beam = scene.add.container(P.x, P.y).setDepth(P.y);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.12);
    g.fillRoundedRect(-half, 10, half * 2, 12, 6);
    g.fillStyle(0x8d6e63, 1);
    g.fillRoundedRect(-half, -8, half * 2, 22, 8);
    g.fillStyle(0x6d4c41, 1);
    for (let x = -half + 30; x < half - 20; x += 46) g.fillRect(x, -8, 4, 22);
    this.beam.add(g);
    // The child's basket is on the child's side, the one with the items that stay is over there.
    const s = this.nearSide;
    this.nearBasket = this.drawBasket(s * (half - BASKET_W / 2 - 10));
    this.farBasket = this.drawBasket(-s * (half - BASKET_W / 2 - 10));
    // The far items stay where they are (sorted by kind).
    const n = this.params.count;
    const kinds = Object.entries(this.params.far).flatMap(([id, k]) => Array.from({ length: k }, () => id));
    for (let i = 0; i < n; i++) {
      const it = drawItem(scene, 0, 0, this.params.items[kinds[i]], ITEM_R);
      it.setPosition(...this.basketSpot(this.farBasket, i, n));
      this.beam.add(it);
      (this.farItems ??= []).push(it);
    }
  }

  drawBasket(x) {
    const g = this.scene.add.graphics();
    const w = BASKET_W;
    g.fillStyle(0xa1887f, 1);
    g.fillRoundedRect(x - w / 2, -64, w, 58, 16);
    g.fillStyle(0xd7ccc8, 1);
    g.fillRoundedRect(x - w / 2 + 8, -58, w - 16, 44, 12);
    this.beam.add(g);
    return { x };
  }

  /** Local position of item i of n in a basket: two rows of up to 4. */
  basketSpot(basket, i, n) {
    const perRow = n > 3 ? Math.ceil(n / 2) : n;
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, n - row * perRow);
    const col = i - row * perRow;
    const gap = Math.min(46, (BASKET_W - 40) / Math.max(1, perRow - 1));
    return [basket.x + (col - (inRow - 1) / 2) * gap, -36 - row * 30 + (n > 3 ? 14 : 0)];
  }

  buildPile() {
    const ids = this.params.pile;
    const [x0, x1] = this.pileX;
    ids.forEach((id, i) => {
      const home = { x: x0 + ((x1 - x0) * i) / Math.max(1, ids.length - 1), y: this.pileY - (i % 2) * 34 };
      this.spawn(id, home, i * 70);
    });
  }

  spawn(id, home, delay = 0) {
    const obj = drawItem(this.scene, home.x, home.y, this.params.items[id], ITEM_R).setDepth(home.y + 500).setScale(0);
    const entry = draggable(this, obj, { id, home, inBasket: false }, {
      radius: 44,
      lift: 1.2,
      onStart: (e) => e.inBasket && this.takeOut(e),
      targets: () => [target.box('basket', () => ({ ...this.nearBasketWorld(), w: BASKET_W + 100, h: 180 }))],
      onDrop: (e, t) => this.onDrop(e, t),
    });
    this.scene.tweens.add({ targets: obj, scale: 1, duration: 250, delay, ease: 'Back.easeOut' });
    this.pile.push(entry);
    return entry;
  }

  // ---------- seesaw ----------

  /** World position of a point on the beam (local x, y), with the current tilt. */
  toWorld(lx, ly) {
    const a = this.beam.rotation;
    return { x: this.pivot.x + lx * Math.cos(a) - ly * Math.sin(a), y: this.pivot.y + lx * Math.sin(a) + ly * Math.cos(a) };
  }

  /** What lights up while a line is said: the near basket, the far basket. */
  nearBasketPoint() {
    return { ...this.nearBasketWorld(), r: 34 };
  }

  farBasketPoint() {
    return { ...this.toWorld(this.farBasket.x, -36), r: 34 };
  }

  nearBasketWorld() {
    return this.toWorld(this.nearBasket.x, -36);
  }

  setTilt(animate = true) {
    const diff = balance.tilt(this.params, this.nearIds());
    // When the far side is heavier, the beam goes down on the far side.
    const angle = Math.max(-MAX_TILT, Math.min(MAX_TILT, -diff * DEG_PER_ITEM * this.nearSide));
    if (!animate) {
      this.beam.angle = angle;
      return;
    }
    this.scene.tweens.add({ targets: this.beam, angle, duration: 600, ease: 'Back.easeOut', onComplete: () => this.arrow?.move(() => this.nearBasketPoint()) });
  }

  nearIds() {
    return this.near.map((e) => e.id);
  }

  layoutNear() {
    const n = this.near.length;
    this.near.forEach((e, i) => {
      const [x, y] = this.basketSpot(this.nearBasket, i, Math.max(n, 1));
      this.scene.tweens.add({ targets: e.obj, x, y, duration: 180 });
    });
  }

  putIn(entry) {
    // The item moves into the beam, so it tilts along with the basket.
    const local = this.beam.pointToContainer({ x: entry.obj.x, y: entry.obj.y });
    this.beam.add(entry.obj);
    entry.obj.setPosition(local.x, local.y).setScale(1);
    entry.inBasket = true;
    this.near.push(entry);
    sfx.pop();
    this.layoutNear();
    this.setTilt();
    this.scene.time.delayedCall(650, () => this.check());
  }

  /** Level and every kind right: solved. Level but kinds mixed up: the seesaw keeps wobbling. */
  check() {
    if (this.solved || this.near.length !== this.params.count) return;
    if (balance.solved(this.params, this.nearIds())) return this.succeed();
    this.mistake();
    this.scene.tweens.add({ targets: this.beam, angle: { from: -4, to: 4 }, duration: 220, yoyo: true, repeat: 3, onComplete: () => this.setTilt() });
  }

  takeOut(entry) {
    const p = this.toWorld(entry.obj.x, entry.obj.y);
    this.beam.remove(entry.obj);
    this.scene.add.existing(entry.obj);
    entry.obj.setPosition(p.x, p.y);
    entry.inBasket = false;
    this.near = this.near.filter((e) => e !== entry);
    this.layoutNear();
    this.setTilt();
  }

  goHome(entry, bounce = false) {
    if (bounce) sfx.boing();
    entry.obj.setDepth(entry.home.y + 500);
    this.scene.tweens.add({ targets: entry.obj, x: entry.home.x, y: entry.home.y, scale: 1, duration: bounce ? 550 : 300, ease: bounce ? 'Bounce.easeOut' : 'Back.easeOut' });
  }

  onDrop(entry, to) {
    if (to?.id !== 'basket') return this.goHome(entry);
    if (!balance.fits(this.params, entry.id)) {
      // The other kind does not belong here: it rolls back. Visible, not punished.
      this.mistake();
      wiggle(this.scene, entry.obj, { angle: 14, repeat: 1 });
      return this.goHome(entry, true);
    }
    this.putIn(entry);
  }

  // ---------- flow ----------

  /**
   * The crooked seesaw wobbles once and the things to put in appear; the basket over there and
   * then the child's basket glow, and an arrow stays at the child's basket. That shows the
   * question (make this side like that one), never how many (rule 30). Nothing is said.
   */
  async intro() {
    this.scene.tweens.add({ targets: this.beam, angle: this.beam.angle + 3, duration: 300, yoyo: true, repeat: 2 });
    this.buildPile();
    await this.wait(600);
    highlight(this.scene, () => [this.farBasketPoint(), this.nearBasketPoint()]);
    this.arrow = pointer(this.scene, () => this.nearBasketPoint());
  }

  /** Piko shows it: the far basket and the near basket glow, and his hand drags from the pile into the near basket. Never how many. */
  showNextStep() {
    const from = this.pile.find((e) => !e.inBasket);
    this.ctx.piko?.hop?.();
    highlight(this.scene, () => [this.farBasketPoint(), this.nearBasketPoint()]);
    if (from) dragHand(this.scene, { x: from.obj.x, y: from.obj.y }, this.nearBasketWorld());
  }

  /** The far items hop one after another and are counted aloud. Returns the time it takes. */
  countFar(gap = 700) {
    this.farItems.forEach((it, i) =>
      this.scene.time.delayedCall(i * gap, () => {
        speakNumber(i + 1);
        this.scene.tweens.add({ targets: it, y: it.y - 16, duration: 130, yoyo: true });
      }),
    );
    return this.farItems.length * gap;
  }

  /** Solved: the seesaw bumps once. No words (rule 6). */
  succeed() {
    if (this.solved) return;
    this.solved = true;
    this.busy = true;
    this.arrow?.stop();
    sfx.chime();
    this.pile.filter((e) => !e.inBasket).forEach((e) => this.scene.tweens.add({ targets: e.obj, scale: 0, duration: 250 }));
    this.scene.tweens.add({ targets: this.beam, y: this.pivot.y - 12, duration: 160, yoyo: true, repeat: 1 });
    this.scene.time.delayedCall(900, () => this.ctx.onSolved({ mistakes: this.mistakes }));
  }

  // ---------- help ----------

  /**
   * Help comes only after a pause or mistakes.
   * 1: Piko shows *where*: both baskets glow, his hand drags from the pile into the near basket.
   * 2: Piko's try: he counts the far side aloud and fills the near basket to his own guess. He is
   *    right only about half the time (core/piko.js); the child sees whether the seesaw is level.
   * 3: the emergency solution (only where no other way is left): the near basket gets exactly
   *    what lies over there, so the game goes on. Always right; not Piko's skill.
   */
  help(level) {
    if (this.solved || this.busy) return;
    if (level === 1) {
      this.showNextStep();
      pulse(this.scene, this.beam, { scale: 1.03 });
    } else if (level === 2) this.pikoTry();
    else if (level === 3) this.solve();
  }

  /** Items in the near basket beyond what the far side has of their kind. */
  extras() {
    const seen = {};
    return this.near.filter((e) => {
      seen[e.id] = (seen[e.id] ?? 0) + 1;
      return seen[e.id] > (this.params.far[e.id] ?? 0);
    });
  }

  /** Piko has a go: "Let me try!", he counts over there, then fills the near basket to his guess. */
  async pikoTry() {
    this.busy = true;
    this.ctx.piko.say('piko.myTry');
    await this.wait(this.countFar() + 300);
    const target = { ...this.params.far };
    const kinds = Object.keys(target);
    const k = kinds[Math.floor(Math.random() * kinds.length)];
    const available = this.pile.filter((e) => e.id === k).length;
    target[k] = guessAmount(target[k], { max: available });
    await this.fillTo(target, 500);
    this.busy = false;
  }

  /** The emergency solution: the near basket gets exactly what lies over there. */
  async solve() {
    this.busy = true;
    await this.fillTo(this.params.far, 300);
    this.busy = false;
    this.check();
  }

  /** The near basket gets `target` ({ kind: number }): what is too much or of another kind goes back, what is missing goes in. */
  async fillTo(target, gapMs) {
    const seen = {};
    for (const e of [...this.near]) {
      seen[e.id] = (seen[e.id] ?? 0) + 1;
      if (seen[e.id] > (target[e.id] ?? 0)) {
        this.takeOut(e);
        this.goHome(e, true);
      }
    }
    const todo = [];
    for (const [id, n] of Object.entries(target)) {
      const missing = n - this.near.filter((e) => e.id === id).length;
      todo.push(...this.pile.filter((e) => !e.inBasket && e.id === id).slice(0, Math.max(0, missing)));
    }
    for (const e of todo) {
      const b = this.nearBasketWorld();
      await new Promise((resolve) => this.scene.tweens.add({ targets: e.obj, x: b.x, y: b.y, duration: gapMs, onComplete: resolve }));
      this.putIn(e);
      await this.wait(gapMs * 0.6);
    }
  }
}
