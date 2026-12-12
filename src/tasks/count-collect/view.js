import { TaskView } from '../TaskView.js';
import { countCollect } from './logic.js';
import { drawItem, drawSource, wiggle, pulse, ring, dotRows, tapHand, dragHand } from '../../view/draw.js';
import { draggable, target } from '../../view/drag.js';
import { guessAmount } from '../../core/piko.js';
import { speakNumber, digits } from '../../core/i18n.js';
import { highlight } from '../../view/highlight.js';
import { sfx } from '../../core/sfx.js';

const ROW = 62;
const PER_ROW = 6;
const ITEM_R = 24;
const DOT_POS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

const FONT = 'Arial Rounded MT Bold, Arial, sans-serif';

/**
 * Count and collect, scene view: a hungry animal wants an exact amount of fruit.
 *
 * The animal says it is hungry and what it wants ("Bring me five apples, and I'll open the
 * gate."); its thought bubble shows the amount as the fruit itself (or as a digit with the fruit).
 * The child walks to the tree, picks into the basket, walks back and hands the basket over (drags
 * it to the animal). The animal takes it only when the amount is exactly right: it eats and says
 * thank you. Otherwise it says what it wants and that it is too many or too few, and the child
 * goes back to the tree to pick more or to put some back.
 *
 * Nobody helps at the start and nobody counts along: the child counts. Only after a pause or
 * mistakes does Piko show the next step (help, rule 13).
 *
 * The same view serves two more task types (see logic.js):
 * - `prefilled` (complete): some fruit already lies in the basket; the child brings the rest.
 * - `numeral` (digit and amount): the bubble shows the digit with the fruit below it.
 */
export class CountCollectView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H, area } = this;
    this.slots = this.params.slots;
    // Counting is played on the place's hungry animal (fixture 'animal').
    if (!ctx.animal) throw new Error('count tasks are played on an animal (a place whose fixture is "animal")');
    this.animal = ctx.animal;
    // The tree stands a little away from the animal, so picking and handing over are two
    // places: the child walks to the tree, picks into the basket, and walks back. The basket goes
    // along with the child.
    this.treePos = { x: area.x0 + W * 0.1, y: H * 0.66 };
    this.spots = { animal: ctx.standSpot ?? { x: W * 0.48, y: H * 0.8 }, tree: { x: this.treePos.x + W * 0.15, y: H * 0.8 } };
    this.at = 'animal'; // where the child stands: 'animal', 'tree', or 'walking'
    this.bagPos = { x: 0, y: H * 0.86 };
    this.items = [];

    this.buildDisplay();
    this.buildBag();
    this.buildPrefilled();
    this.setInput(false);
  }

  // ---------- building ----------

  /**
   * The animal's thought bubble shows the wanted amount as the very things it wants (three
   * apples, not three dots), or the digit with those things below it (rule 27).
   */
  buildDisplay() {
    const { scene } = this;
    const bubble = this.animal.bubble;
    const icon = (x, y, r) => {
      const it = drawItem(scene, x, y, this.params.item, r);
      bubble.add(it);
      return it;
    };
    if (this.params.numeral) {
      this.digit = scene.add
        .text(0, -30, digits(this.params.count), { fontFamily: FONT, fontSize: '84px', fontStyle: 'bold', color: '#5d4037' })
        .setOrigin(0.5);
      bubble.add(this.digit);
      this.wanted = dotRows(this.params.count, { cy: 48, gap: 34 }).map((p) => icon(p.x, p.y, 15));
    } else {
      this.wanted = (DOT_POS[this.params.count] ?? DOT_POS[6]).map(([dx, dy]) => icon(dx * 54, dy * 46, 27));
    }
  }

  /** How many fit in the basket: all there are, so picking too many is possible. */
  capacity() {
    return this.params.items + (this.params.prefilled ?? 0);
  }

  /**
   * The child's basket, on the ground. Fruit lies in it in rows, so it can be counted. With
   * `slots` (the lower levels) its places are numbered 1, 2, 3, ... with their dots; there are
   * more places than wanted, so the amount is still the child's choice. The whole basket is
   * dragged to the animal to hand it over.
   */
  buildBag() {
    const { scene } = this;
    this.bag?.destroy();
    const cap = this.capacity();
    const rows = Math.ceil(cap / PER_ROW);
    const w = Math.min(cap, PER_ROW) * ROW + 40;
    const h = rows * ROW + 40;
    this.bagW = w;
    this.bagH = h;
    this.bagPos.x = this.bagXAt(this.at === 'tree' ? 'tree' : 'animal');
    this.bagPos.y = Math.min(this.H * 0.88, this.H - h / 2 - 10);
    const { x, y } = this.bagPos;
    this.bag = scene.add.container(x, y).setDepth(y - 40);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(0, h / 2 + 4, w + 20, 30);
    // handle, woven body, rim
    g.lineStyle(10, 0x8d6e63, 1);
    g.beginPath();
    g.arc(0, -h / 2 + 4, Math.min(w / 2 - 20, 120), Math.PI, 0, false);
    g.strokePath();
    g.fillStyle(0xc8a165, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 26);
    g.lineStyle(3, 0xa47d45, 1);
    for (let lx = -w / 2 + 22; lx < w / 2 - 10; lx += 22) g.lineBetween(lx, -h / 2 + 6, lx, h / 2 - 6);
    g.fillStyle(0xf3e0bc, 1);
    g.fillRoundedRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 18);
    g.fillStyle(0x8d6e63, 1);
    g.fillRoundedRect(-w / 2 - 6, -h / 2 - 8, w + 12, 18, 9);
    this.bag.add(g);
    this.bagSpots = [];
    for (let i = 0; i < cap; i++) {
      const r = Math.floor(i / PER_ROW);
      const c = i % PER_ROW;
      const inRow = Math.min(PER_ROW, cap - r * PER_ROW);
      const lx = (c - (inRow - 1) / 2) * ROW;
      const ly = -h / 2 + 20 + ROW / 2 + r * ROW;
      this.bagSpots.push({ x: x + lx, y: y + ly });
    }
    if (this.slots) {
      // Numbered places, 1 to the capacity, with their dots (rule 4, rule 27).
      for (let i = 0; i < cap; i++) {
        const p = this.bagSpots[i];
        const lx = p.x - x;
        const ly = p.y - y;
        this.bag.add(scene.add.circle(lx, ly, 27, 0xfffbf0, 1).setStrokeStyle(4, 0x8d6e63, 1));
        this.bag.add(
          scene.add.text(lx, ly - 7, digits(i + 1), { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#6d4c41' }).setOrigin(0.5),
        );
        const dots = scene.add.graphics();
        dots.fillStyle(0x6d4c41, 1);
        for (const d of dotRows(i + 1, { cx: lx, cy: ly + 14, gap: 6 })) dots.fillCircle(d.x, d.y, 2.3);
        this.bag.add(dots);
      }
    }
    // The basket can be dragged to the tree (the child walks there with it) or to the animal (the
    // child walks there if needed, and hands it over). Tapping the tree or the animal works too.
    this.basket = draggable(this, this.bag, {}, {
      radius: Math.max(w, h) / 2,
      canDrag: () => this.at !== 'walking',
      onMove: () => this.followBag(),
      targets: () => [target.circle('animal', () => this.animal.takePoint(), 170), target.box('tree', () => ({ x: this.treePos.x, y: this.treePos.y - 200, w: 320, h: 460 }))],
      onDrop: (_e, t) => this.onBasketDrop(t?.id),
    });
    this.reflowBag(0);
  }

  /** While the basket is carried, the fruit in it goes along. */
  followBag() {
    const dx = this.bag.x - this.bagPos.x;
    const dy = this.bag.y - this.bagPos.y;
    this.inBag().forEach((it, i) => {
      const p = this.bagSpots[i];
      it.obj.setPosition(p.x + dx, p.y + dy).setDepth(9001);
    });
  }

  /** The basket was dropped on the tree, on the animal, or somewhere else. */
  async onBasketDrop(at) {
    if (at === 'tree' && this.at !== 'tree') {
      this.basketBack(150);
      await this.wait(160);
      await this.goTo('tree');
    } else if (at === 'animal' && this.inBag().length) {
      if (this.at !== 'animal') {
        this.basketBack(150);
        await this.wait(160);
        await this.goTo('animal');
      }
      await this.handOver();
    } else this.basketBack();
  }

  /** The basket goes back to the ground in front of the child. */
  basketBack(dur = 300) {
    this.bag.setDepth(this.bagPos.y - 40);
    this.scene.tweens.add({ targets: this.bag, x: this.bagPos.x, y: this.bagPos.y, duration: dur, ease: 'Back.easeOut', onUpdate: () => this.followBag(), onComplete: () => this.reflowBag(0) });
  }

  /** Where the basket stands when the child stands at `where` ('tree' or 'animal'). */
  bagXAt(where) {
    const spot = this.spots[where];
    return Math.max(this.bagW / 2 + 20, spot.x + 40 - this.bagW / 2);
  }

  /** The basket (with what is in it) moves to x. */
  setBagX(x) {
    const dx = x - this.bagPos.x;
    if (!dx) return;
    this.bagPos.x = x;
    this.bag.x = x;
    this.bagSpots.forEach((p) => (p.x += dx));
    for (const it of this.inBag()) if (!it.dragging) it.obj.x += dx;
  }

  /** The child walks to the tree or back to the animal (a tap on it), Piko follows, and the basket goes along. */
  async goTo(where) {
    if (this.at === where || this.at === 'walking' || this.solved) return;
    this.ctx.onActivity();
    this.at = 'walking';
    this.setInput(false);
    const from = this.bagPos.x;
    const to = this.bagXAt(where);
    const walk = this.ctx.walk ? this.ctx.walk(this.spots[where]) : Promise.resolve();
    const proxy = { t: 0 };
    const dist = Math.abs(this.spots[where].x - (this.ctx.hero?.x ?? this.spots[where].x));
    this.scene.tweens.add({ targets: proxy, t: 1, duration: Math.max(300, dist / 0.35), onUpdate: () => this.setBagX(from + (to - from) * proxy.t) });
    await walk;
    this.setBagX(to);
    this.at = where;
    this.setInput(this.active);
  }

  /**
   * Piko shows the next step with his hand (help only, never at the start): walk to the tree,
   * pick into the basket, walk back, hand the basket over. It shows the action, never the
   * answer: how many to pick is the child's to find.
   */
  showNextStep() {
    if (!this.active || this.solved || this.busy) return;
    const { scene } = this;
    const picked = this.inBag().some((i) => !i.fixed);
    // The animal just said no to this basket: the next step is the tree, not the animal again.
    const refused = this.refusedWith === this.inBag().length;
    this.ctx.piko?.hop?.();
    highlight(scene, () => [this.bubblePoint()]);
    if (this.at === 'animal' && (!picked || refused)) {
      const t = this.treePoint();
      tapHand(scene, t.x, t.y + 40, { taps: 2 });
    } else if (this.at === 'tree' && !picked) {
      const it = this.items.find((i) => i.where === 'tree');
      if (it) dragHand(scene, { x: it.obj.x, y: it.obj.y }, this.bagSpots[this.inBag().length] ?? this.bagSpots[0]);
    } else if (this.at === 'tree' && !refused) {
      dragHand(scene, { x: this.bagPos.x, y: this.bagPos.y }, this.animal.takePoint());
    } else if (this.at === 'tree') {
      // Back at the tree after a no: pick or put back, the hand shows the basket and the tree.
      highlight(scene, () => [this.treePoint(), this.bagPoint()]);
    } else {
      dragHand(scene, { x: this.bagPos.x, y: this.bagPos.y }, this.animal.takePoint());
    }
  }

  /** Taps on the tree or on the animal walk the child there. */
  buildWalkTargets() {
    const { scene } = this;
    const zone = (x, y, w, h, where) => {
      const z = scene.add.zone(x, y, w, h).setDepth(-1);
      z.setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => this.active && !this.busy && this.goTo(where));
      return z;
    };
    this.treeZone = zone(this.treePos.x, this.treePos.y - 180, 300, 420, 'tree');
    const a = this.animal;
    this.animalZone = zone(a.x, a.y - 170 * a.scale, 240, 360 * a.scale, 'animal');
  }

  /** Fruit that already lies in the basket (complete). The child brings the rest. */
  buildPrefilled() {
    const k = this.params.prefilled ?? 0;
    for (let i = 0; i < k; i++) {
      const item = this.makeItem(this.bagSpots[i], 'bag');
      item.obj.setScale(0);
      item.fixed = true;
    }
  }

  makeItem(home, where) {
    const { scene } = this;
    const obj = drawItem(scene, home.x, home.y, this.params.item, ITEM_R);
    const item = draggable(this, obj, { home, where }, {
      radius: 44,
      lift: 1.2,
      // Picking and putting back only at the tree.
      canDrag: (it) => it.where !== 'gone' && this.at === 'tree' && !it.fixed,
      targets: () => this.dropTargets(),
      onDrop: (it, t) => this.onDrop(it, t),
    });
    this.items.push(item);
    this.place(item);
    return item;
  }

  /** The tree (or bush) grows in, with the fruit on it. */
  showTree() {
    const { scene, treePos: T } = this;
    const source = this.ctx.region.source;
    this.tree = drawSource(scene, T.x, T.y, source).setScale(0).setDepth(T.y - 100);
    scene.tweens.add({ targets: this.tree, scale: 2, duration: 700, ease: 'Back.easeOut' });
    const tree = source.kind === 'tree';
    const cy = tree ? T.y - 215 : T.y - 85;
    const rx = tree ? 105 : 95;
    const ry = tree ? 70 : 45;
    const n = this.params.items;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3;
      const r = i % 2 ? 0.5 : 1;
      const home = { x: T.x + Math.cos(a) * rx * r, y: cy + Math.sin(a) * ry * r };
      const item = this.makeItem(home, 'tree');
      item.obj.setScale(0);
      scene.tweens.add({ targets: item.obj, scale: 1, duration: 300, delay: 500 + i * 80, ease: 'Back.easeOut' });
    }
    if (!this.treeZone) this.buildWalkTargets();
    this.setInput(this.active);
  }

  // ---------- flow ----------

  /** The animal says it is hungry and what it wants. Nothing else: no hand, no counting. */
  async intro() {
    this.showTree();
    const fixed = this.items.filter((i) => i.fixed);
    fixed.forEach((it, i) => this.scene.tweens.add({ targets: it.obj, scale: 1, duration: 250, delay: 300 + i * 120, ease: 'Back.easeOut' }));
    await this.animal.say('count.hungry');
    await this.animal.say(this.requestLine(), { point: () => [this.bubblePoint()] });
  }

  /** The request. With a digit (numeral) the number is only said on the easiest level. */
  requestLine() {
    if (this.params.numeral && !this.params.sayNumber) {
      return { key: 'count.requestNumeral', params: { items: { key: `item.${this.params.item.id}.many` } } };
    }
    return this.amountLine('count.request', 'count.requestOne');
  }

  activate() {
    super.activate();
    this.setInput(true);
  }

  /**
   * A sentence with the amount and the right word form: "einen Apfel", "fünf Äpfel",
   * "eine Beere", "drei Beeren". `oneKey` is the sentence used for exactly one item.
   */
  amountLine(manyKey, oneKey) {
    const id = this.params.item.id;
    const n = this.params.count;
    if (n === 1) return { key: oneKey, params: { item: { key: `item.${id}.one` } } };
    return { key: manyKey, params: { n: { key: `number.${n}` }, items: { key: `item.${id}.many` } } };
  }

  // ---------- state helpers ----------

  /** What lights up: the animal's bubble, the basket, the tree. */
  bubblePoint() {
    return this.animal.bubblePoint();
  }

  bagPoint() {
    return { x: this.bagPos.x, y: this.bagPos.y, r: Math.max(this.bagW, this.bagH) / 2 };
  }

  treePoint() {
    return { x: this.treePos.x, y: this.treePos.y - 150, r: 90 };
  }

  inBag() {
    return this.items.filter((i) => i.where === 'bag');
  }

  /** Fruit can be picked or put back only at the tree; the basket can be dragged whenever the child is not walking. */
  setInput(on) {
    const live = on && !this.solved && !this.busy;
    for (const it of this.items) if (it.obj.input) it.obj.input.enabled = live && this.at === 'tree' && it.where !== 'gone' && !it.fixed;
    if (this.bag?.input) this.bag.input.enabled = live && this.at !== 'walking';
  }

  /** Puts an item where it belongs (tree: its place on the tree; bag: the next free place). */
  place(item, dur = 0) {
    if (item.where === 'bag') return this.reflowBag(dur);
    item.obj.setDepth(this.treePos.y + 10);
    if (dur) this.scene.tweens.add({ targets: item.obj, x: item.home.x, y: item.home.y, duration: dur, ease: 'Back.easeOut' });
    else item.obj.setPosition(item.home.x, item.home.y);
  }

  /** The fruit in the basket lies in order, from the first place on. */
  reflowBag(dur = 200) {
    this.inBag().forEach((it, i) => {
      const p = this.bagSpots[i];
      it.obj.setDepth(this.bagPos.y + 1);
      if (it.dragging) return;
      if (dur) this.scene.tweens.add({ targets: it.obj, x: p.x, y: p.y, duration: dur, ease: 'Back.easeOut' });
      else it.obj.setPosition(p.x, p.y);
    });
  }

  /** Where a fruit can go at the tree: into the basket, or back onto the tree. */
  dropTargets() {
    const bag = target.box('bag', () => ({ x: this.bagPos.x, y: this.bagPos.y, w: this.bagW + 100, h: this.bagH + 120 }));
    return [bag, target.box('tree', () => ({ x: this.treePos.x, y: this.treePos.y - 200, w: 300, h: 440 }))];
  }

  // ---------- interaction ----------

  /** At the tree: from the tree into the basket (nobody counts along), or back onto the tree. */
  onDrop(item, to) {
    const at = to?.id;
    if (item.where === 'tree' && at === 'bag' && this.inBag().length < this.capacity()) {
      item.where = 'bag';
      sfx.pop();
      this.reflowBag();
      return;
    }
    if (item.where === 'bag' && at === 'tree') {
      item.where = 'tree';
      this.place(item, 300);
      this.reflowBag();
      return;
    }
    if (item.where === 'tree') this.place(item, 300);
    else this.reflowBag();
  }

  /**
   * The basket is handed to the animal. Exactly right: it eats and says thank you. Too many or
   * too few: it shakes its head, says what it wants and that it is too many or too few, and the
   * basket comes back. This is where the counting is measured.
   */
  async handOver() {
    this.busy = true;
    this.setInput(false);
    const given = this.inBag().length;
    const result = countCollect.check(this.params, given);
    const p = this.animal.takePoint();
    await new Promise((resolve) =>
      this.scene.tweens.add({ targets: this.bag, x: p.x - 40, y: p.y + 60, duration: 250, onUpdate: () => this.followBag(), onComplete: resolve }),
    );
    if (result === 'ok') {
      await this.feed();
      return;
    }
    this.refusedWith = given;
    this.mistake();
    this.animal.refuse();
    sfx.boing();
    const line = result === 'less' ? this.amountLine('count.tooMany', 'count.tooManyOne') : this.amountLine('count.tooFew', 'count.tooFewOne');
    const said = this.animal.say(line, { point: () => [this.bubblePoint(), this.bagPoint()] });
    await this.wait(500);
    this.basketBack(400);
    await said;
    this.busy = false;
    this.setInput(this.active);
  }

  /** The animal eats the fruit one by one (nobody counts), is happy and says thank you. */
  async feed() {
    const mouth = this.animal.mouthPoint();
    for (const it of this.inBag()) {
      it.where = 'gone';
      if (it.obj.input) it.obj.input.enabled = false;
      this.scene.tweens.add({ targets: it.obj, x: mouth.x, y: mouth.y, scale: 0.3, duration: 260, onComplete: () => it.obj.setVisible(false) });
      this.animal.bite();
      sfx.pop();
      await this.wait(280);
    }
    this.animal.hideBubble();
    this.animal.happy();
    sfx.chime();
    this.scene.tweens.add({ targets: this.bag, alpha: 0, duration: 400 });
    await this.animal.say('count.thanks');
    this.succeed();
  }

  /** Solved: the animal has what it wanted. Piko says nothing (rule 6). */
  succeed() {
    this.solved = true;
    this.busy = false;
    this.setInput(false);
    this.scene.time.delayedCall(300, () => this.ctx.onSolved({ mistakes: this.mistakes }));
  }

  // ---------- help ----------

  /**
   * Help comes only after a pause or mistakes, never at the start.
   * 1: Piko shows *where* with his hand (tree, basket, animal), and the bubble glows. No words.
   * 2: Piko's try: he fills the basket to his own guess, counting aloud. He is right only about
   *    half the time (core/piko.js); the child has to check it before handing it over.
   * 3: the emergency solution (only where no other way is left): the basket gets exactly the
   *    right amount and goes to the animal by itself. Always right; not Piko's skill.
   */
  help(level) {
    if (this.solved || this.busy) return;
    if (level === 1) this.showNextStep();
    else if (level === 2) this.pikoTry();
    else if (level === 3) this.solve();
  }

  /** Piko has a go: "Let me try!", then he fills the basket to his guess, counting aloud. */
  async pikoTry() {
    const guess = guessAmount(this.params.count, { max: this.capacity() });
    this.ctx.piko.say('piko.myTry');
    await this.fillTo(guess, { count: true });
  }

  /**
   * The emergency solution: exactly the right amount goes into the basket, and the basket goes
   * to the animal by itself, so the game goes on. Nobody says it is Piko's.
   */
  async solve() {
    await this.fillTo(this.params.count, { gapMs: 350 });
    await this.goTo('animal');
    await this.handOver();
  }

  /**
   * The basket gets `target` fruit: extras go back to the tree, missing ones are picked. With
   * `count`, each picked one is counted aloud (from what is in the basket).
   */
  async fillTo(target, { count = false, gapMs = 850 } = {}) {
    await this.goTo('tree');
    this.busy = true;
    this.setInput(false);
    const extra = this.inBag().filter((it) => !it.fixed).slice(Math.max(0, target - this.inBag().filter((it) => it.fixed).length));
    for (const it of extra) {
      it.where = 'tree';
      sfx.boing();
      this.place(it, 450);
    }
    this.reflowBag();
    const steps = [];
    let n = this.inBag().length;
    for (const it of this.items.filter((i) => i.where === 'tree' && !extra.includes(i))) {
      if (n >= target) break;
      n += 1;
      const said = n;
      steps.push(() => {
        it.where = 'bag';
        sfx.pop();
        this.reflowBag(300);
        if (count) speakNumber(said);
      });
    }
    await this.sequence(steps, gapMs);
    this.busy = false;
    this.setInput(this.active);
  }
}
