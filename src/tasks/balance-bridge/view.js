import { TaskView } from '../TaskView.js';
import { balanceBridge } from './logic.js';
import { drawGuard, drawItem, makeHit, wiggle, pulse, ring } from '../../view/draw.js';
import { speakNumber } from '../../core/i18n.js';
import { sfx } from '../../core/sfx.js';
import { Pointer } from '../../view/pointer.js';

const ITEM_R = 22;
const DEG_PER_ITEM = 4;
const MAX_TILT = 14;
const BASKET_W = 150;

/**
 * Balance bridge, scene view: a seesaw over the river. The far basket holds the items that
 * stay; the child drags the same kind from the pile into the near basket. The seesaw tilts
 * towards the heavier side, and lies level when both sides hold the same number.
 */
export class BalanceBridgeView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H } = this;
    this.pivot = { x: W * 0.5, y: H * 0.64 };
    this.half = W * 0.23; // half the length of the beam
    // The things to put in wait right above the seesaw, away from the screen edge (a drag that
    // starts at the bottom edge can move the whole page on a phone).
    this.pileY = this.pivot.y - 170;
    this.lines = { thanks: balanceBridge.lines.thanks };
    this.near = []; // items in the near basket
    this.pile = [];

    this.buildBeam();
    // The helper stands on the child's side of the river and turns to the child.
    const keeper = ctx.region.bridgeKeeper;
    if (keeper) {
      this.keeper = drawGuard(scene, W * 0.21, H * 0.6, keeper).setScale(1.6).setDepth(H * 0.6);
      this.pointer = new Pointer(scene, this.keeper);
      makeHit(this.keeper, 60, { offsetY: -45 });
      this.keeper.on('pointerdown', () => {
        if (!this.active || this.busy || this.solved) return;
        this.ctx.onActivity();
        this.countFar();
      });
    }
    this.setTilt(false);
  }

  pikoSpot() {
    return { x: this.W * 0.12, y: this.H * 0.8 };
  }

  exitSpot() {
    return { x: this.W + 140, y: this.H * 0.8 };
  }

  /** Up onto the level beam, across it, and down on the far bank. */
  exitPath() {
    const { pivot: P, half } = this;
    return [
      { x: P.x - half + 10, y: P.y - 8 },
      { x: P.x + half - 10, y: P.y - 8 },
      this.exitSpot(),
    ];
  }

  // ---------- building ----------

  buildBeam() {
    const { scene, pivot: P, half } = this;
    // A rock in the river carries the seesaw.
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
    this.nearBasket = this.drawBasket(-half + BASKET_W / 2 + 10);
    this.farBasket = this.drawBasket(half - BASKET_W / 2 - 10);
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
    const x0 = this.W * 0.32;
    const x1 = this.W * 0.68;
    ids.forEach((id, i) => {
      const home = { x: x0 + ((x1 - x0) * i) / Math.max(1, ids.length - 1), y: this.pileY - (i % 2) * 34 };
      this.spawn(id, home, i * 70);
    });
  }

  spawn(id, home, delay = 0) {
    const obj = drawItem(this.scene, home.x, home.y, this.params.items[id], ITEM_R).setDepth(home.y + 500).setScale(0);
    makeHit(obj, 44, { draggable: true });
    const entry = { obj, id, home, inBasket: false };
    obj.on('dragstart', () => {
      entry.dragging = this.active && !this.busy && !this.solved;
      if (!entry.dragging) return;
      this.ctx.onActivity();
      if (entry.inBasket) this.takeOut(entry);
      obj.setDepth(9000);
      this.scene.tweens.add({ targets: obj, scale: 1.2, duration: 100 });
    });
    obj.on('drag', (_p, x, y) => entry.dragging && obj.setPosition(x, y));
    obj.on('dragend', () => entry.dragging && this.onDrop(entry));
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

  /** What the pointer shows: the near basket, the far basket, an item of the right kind. */
  nearBasketPoint() {
    return { ...this.nearBasketWorld(), r: 34 };
  }

  farBasketPoint() {
    return { ...this.toWorld(this.farBasket.x, -36), r: 34 };
  }

  pointRightKind() {
    const e = this.pile.find((p) => !p.inBasket && balanceBridge.fits(this.params, p.id));
    return e ? [{ x: e.obj.x, y: e.obj.y, r: ITEM_R }] : [this.farBasketPoint()];
  }

  nearBasketWorld() {
    return this.toWorld(this.nearBasket.x, -36);
  }

  setTilt(animate = true) {
    const diff = balanceBridge.tilt(this.params, this.nearIds());
    const angle = Math.max(-MAX_TILT, Math.min(MAX_TILT, diff * DEG_PER_ITEM));
    if (!animate) {
      this.beam.angle = angle;
      return;
    }
    this.scene.tweens.add({ targets: this.beam, angle, duration: 600, ease: 'Back.easeOut' });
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
    speakNumber(this.near.length);
    this.layoutNear();
    this.setTilt();
    this.scene.time.delayedCall(650, () => this.check());
  }

  /** Level and every kind right: solved. Level but kinds mixed up: the bridge keeps wobbling. */
  check() {
    if (this.solved || this.near.length !== this.params.count) return;
    if (balanceBridge.solved(this.params, this.nearIds())) return this.succeed();
    this.mistake();
    this.keeperSay('balance.notSame', { point: () => [this.farBasketPoint()] });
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

  onDrop(entry) {
    entry.dragging = false;
    this.ctx.onActivity();
    const b = this.nearBasketWorld();
    const inBasket = Math.abs(entry.obj.x - b.x) < BASKET_W / 2 + 50 && Math.abs(entry.obj.y - b.y) < 90;
    if (!inBasket) return this.goHome(entry);
    if (!balanceBridge.fits(this.params, entry.id)) {
      // The other kind does not belong here: it rolls back. Visible, not punished.
      this.mistake();
      this.keeperSay(
        { key: 'balance.wrongKind', params: { items: { key: `item.${Object.keys(this.params.far)[0]}.many` } } },
        { point: () => this.pointRightKind() },
      );
      wiggle(this.scene, entry.obj, { angle: 14, repeat: 1 });
      return this.goHome(entry, true);
    }
    this.putIn(entry);
  }

  // ---------- flow ----------

  keeperSay(key, opts = {}) {
    this.helperSay(key, opts);
    if (this.keeper) this.scene.tweens.add({ targets: this.keeper, y: this.keeper.y - 20, duration: 150, yoyo: true, repeat: 1 });
  }

  async intro() {
    // On arrival the helper turns to the child, waves and asks right away.
    if (this.keeper) wiggle(this.scene, this.keeper, { angle: 8, repeat: 3 });
    this.keeperSay('helper.hello');
    const kinds = Object.keys(this.params.far);
    this.keeperSay(kinds.length > 1 ? 'balance.askMixed' : { key: 'balance.ask', params: { items: { key: `item.${kinds[0]}.many` } } }, {
      point: () => [this.nearBasketPoint(), this.farBasketPoint()],
    });
    this.scene.tweens.add({ targets: this.beam, angle: this.beam.angle + 3, duration: 300, yoyo: true, repeat: 2 });
    await this.wait(2200);
    this.buildPile();
    await this.wait(600);
  }

  activate() {
    super.activate();
    ring(this.scene, this.nearBasketWorld().x, this.nearBasketWorld().y + 20, { repeat: 1 }).setScale(1.6);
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

  succeed() {
    if (this.solved) return;
    this.solved = true;
    this.busy = true;
    sfx.chime();
    this.pile.filter((e) => !e.inBasket).forEach((e) => this.scene.tweens.add({ targets: e.obj, scale: 0, duration: 250 }));
    this.scene.tweens.add({ targets: this.beam, y: this.pivot.y - 12, duration: 160, yoyo: true, repeat: 1 });
    this.keeperSay(this.lines.thanks, { flush: true });
    // The child and Piko walk over the beam now: draw it below them.
    this.beam.setDepth(this.pivot.y - 40);
    this.rock.setDepth(this.pivot.y - 41);
    this.scene.time.delayedCall(1400, () => this.ctx.onSolved({ mistakes: this.mistakes }));
  }

  // ---------- help ----------

  help(level) {
    if (this.solved || this.busy) return;
    if (level === 1) {
      this.keeperSay('balance.hint', { point: () => [this.farBasketPoint(), this.nearBasketPoint()] });
      this.countFar();
      pulse(this.scene, this.beam, { scale: 1.03 });
    } else if (level === 2) {
      // Simplify: the other kind goes away, and too many come back out.
      this.pile.filter((e) => !e.inBasket && !balanceBridge.fits(this.params, e.id)).forEach((e) => {
        e.obj.disableInteractive();
        this.scene.tweens.add({ targets: e.obj, scale: 0, alpha: 0, duration: 300 });
      });
      this.pile = this.pile.filter((e) => e.inBasket || balanceBridge.fits(this.params, e.id));
      this.extras().forEach((e) => {
        this.takeOut(e);
        this.goHome(e, true);
      });
      this.countFar();
    } else if (level === 3) {
      this.demonstrate();
    }
  }

  /** Items in the near basket beyond what the far side has of their kind. */
  extras() {
    const seen = {};
    return this.near.filter((e) => {
      seen[e.id] = (seen[e.id] ?? 0) + 1;
      return seen[e.id] > (this.params.far[e.id] ?? 0);
    });
  }

  /** Piko helps: items go in one by one, counted, and the last one is left for the child. */
  async demonstrate() {
    this.busy = true;
    this.ctx.piko.say('piko.together');
    this.extras().forEach((e) => {
      this.takeOut(e);
      this.goHome(e, true);
    });
    // Per kind, as many as are still missing; the very last one is left for the child.
    const todo = [];
    for (const [id, n] of Object.entries(this.params.far)) {
      const missing = n - this.near.filter((e) => e.id === id).length;
      todo.push(...this.pile.filter((e) => !e.inBasket && e.id === id).slice(0, missing));
    }
    todo.pop();
    for (const e of todo) {
      const b = this.nearBasketWorld();
      await new Promise((resolve) => this.scene.tweens.add({ targets: e.obj, x: b.x, y: b.y, duration: 500, onComplete: resolve }));
      this.putIn(e);
      await this.wait(400);
    }
    const last = this.pile.find((e) => !e.inBasket && this.near.filter((n) => n.id === e.id).length < (this.params.far[e.id] ?? 0));
    if (last) wiggle(this.scene, last.obj, { repeat: 4 });
    this.busy = false;
  }
}
