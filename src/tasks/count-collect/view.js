import { TaskView } from '../TaskView.js';
import { countCollect } from './logic.js';
import { drawItem, drawSource, wiggle, pulse, ring, dotRows, tapHand, dragHand } from '../../view/draw.js';
import { draggable, target } from '../../view/drag.js';
import { speakNumber, digits } from '../../core/i18n.js';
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
const PALE = 0.35; // the things on the screen the machine still wants

/**
 * Count and collect, scene view, in two steps like with a real ticket machine:
 *
 * 1. Pick: the machine's screen shows how many items it wants (dots, or a digit with dots). The
 *    child drags items from the tree into the backpack; Piko counts along. This is where the
 *    child counts, so this is where a mistake can happen.
 * 2. Put in: the child drags the items from the backpack into the machine's slot, one by one.
 *    The machine lights one dot per item and, with the last one, it is done (at a gate it prints
 *    the ticket). Too few: the backpack runs empty and the child goes back to the tree. Too many:
 *    they stay in the backpack at the end.
 *
 * At a gate the machine is the gate's ticket machine; elsewhere the task puts up its own.
 * The same view serves two more task types (see logic.js):
 * - `prefilled` (complete): some items already lie in the backpack; the child brings the rest.
 * - `numeral` (digit and amount): the screen shows the digit with its dots below.
 */
export class CountCollectView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H, area } = this;
    this.slots = this.params.slots;
    // The tree stands a little away from the machine, so picking and paying are two places: the
    // child walks to the tree, picks into the backpack, and walks back to the machine. The
    // backpack goes along with the child.
    this.treePos = { x: area.x0 + W * 0.1, y: H * 0.66 };
    this.spots = { machine: ctx.standSpot ?? { x: W * 0.48, y: H * 0.8 }, tree: { x: this.treePos.x + W * 0.15, y: H * 0.8 } };
    this.at = 'machine'; // where the child stands: 'machine', 'tree', or 'walking'
    this.bagPos = { x: 0, y: H * 0.86 };
    // Counting is played on the place's ticket machine (fixture 'machine'); it brings none of its own.
    if (!ctx.panel) throw new Error('count tasks are played on a machine (a place whose fixture is "machine")');
    this.panel = ctx.panel;
    this.inserted = 0; // items the machine has taken
    this.tripChecked = false; // the picking of this trip has been measured
    this.items = [];

    this.buildDisplay();
    this.buildBag();
    this.buildPrefilled();
    this.setInput(false);
  }

  // ---------- building ----------

  /**
   * The machine's screen shows the wanted amount as the very things it wants (three apples, not
   * three dots), or the digit with those things below it. They are pale until the machine has
   * taken one, then they light up one by one.
   */
  buildDisplay() {
    const { scene } = this;
    const screen = this.panel.screen;
    const icon = (x, y, r) => {
      const it = drawItem(scene, x, y, this.params.item, r).setAlpha(PALE);
      screen.add(it);
      return it;
    };
    if (this.params.numeral) {
      // The digit, big, with its things below it (a number is always shown with its amount).
      this.digit = scene.add
        .text(0, -30, digits(this.params.count), { fontFamily: FONT, fontSize: '84px', fontStyle: 'bold', color: '#5d4037' })
        .setOrigin(0.5);
      screen.add(this.digit);
      this.dots = dotRows(this.params.count, { cy: 48, gap: 34 }).map((p) => icon(p.x, p.y, 15));
    } else {
      this.dots = (DOT_POS[this.params.count] ?? DOT_POS[6]).map(([dx, dy]) => icon(dx * 54, dy * 46, 27));
    }
  }

  /** One thing on the screen lights up: the machine has taken it. */
  lightDot(i) {
    const d = this.dots[i];
    if (!d) return;
    d.setAlpha(1);
    pulse(this.scene, d, { scale: 1.3, repeat: 0 });
  }

  /** How many items fit in the backpack: all there are, so picking too many is possible. */
  capacity() {
    return this.params.items + (this.params.prefilled ?? 0);
  }

  /**
   * The child's backpack, open, on the ground. Items lie in it in rows, so they can be counted.
   * With `slots` (the lower levels) its places are numbered 1, 2, 3, ... with their dots; there
   * are more places than wanted, so the number of items is still the child's choice.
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
    // On the ground in front of the child, to the child's left (clear of the machine).
    this.bagPos.x = this.bagXAt(this.at === 'tree' ? 'tree' : 'machine');
    this.bagPos.y = Math.min(this.H * 0.88, this.H - h / 2 - 10);
    const { x, y } = this.bagPos;
    this.bag = scene.add.container(x, y).setDepth(y - 40);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(0, h / 2 + 4, w + 20, 30);
    // straps, body, open top, front pocket
    g.lineStyle(10, 0xbf360c, 1);
    g.strokeRoundedRect(-w / 2 + 30, -h / 2 - 34, 50, 60, 20);
    g.strokeRoundedRect(w / 2 - 80, -h / 2 - 34, 50, 60, 20);
    g.fillStyle(0xef6c00, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 26);
    g.fillStyle(0xffcc80, 1);
    g.fillRoundedRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 18);
    g.fillStyle(0xe65100, 1);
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
        this.bag.add(scene.add.circle(lx, ly, 27, 0xfffbf0, 1).setStrokeStyle(4, 0xbf360c, 1));
        this.bag.add(
          scene.add.text(lx, ly - 7, digits(i + 1), { fontFamily: FONT, fontSize: '22px', fontStyle: 'bold', color: '#bf360c' }).setOrigin(0.5),
        );
        const dots = scene.add.graphics();
        dots.fillStyle(0xbf360c, 1);
        for (const d of dotRows(i + 1, { cx: lx, cy: ly + 14, gap: 6 })) dots.fillCircle(d.x, d.y, 2.3);
        this.bag.add(dots);
      }
    }
    this.reflowBag();
  }

  /** Where the backpack lies when the child stands at `where` ('tree' or 'machine'). */
  bagXAt(where) {
    const spot = this.spots[where];
    return Math.max(this.bagW / 2 + 20, spot.x + 40 - this.bagW / 2);
  }

  /** The backpack (with what is in it) moves to x. */
  setBagX(x) {
    const dx = x - this.bagPos.x;
    if (!dx) return;
    this.bagPos.x = x;
    this.bag.x = x;
    this.bagSpots.forEach((p) => (p.x += dx));
    for (const it of this.inBag()) if (!it.dragging) it.obj.x += dx;
  }

  /**
   * The child walks to the tree or back to the machine (a tap on it), Piko follows, and the
   * backpack goes along.
   */
  async goTo(where) {
    if (this.at === where || this.at === 'walking' || this.solved) return;
    this.ctx.onActivity();
    this.at = 'walking';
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
    this.showNextStep();
  }

  /**
   * Piko shows the next step with his hand, when it becomes the next step: walk to the tree,
   * pick into the backpack, put into the hole. It shows the action, never the answer: how many
   * to pick is still the child's choice, and going back to the machine is the child's decision.
   */
  showNextStep() {
    if (!this.active || this.solved || this.busy) return;
    const { scene } = this;
    const empty = !this.inBag().length;
    const hint = () => this.ctx.piko?.hop?.();
    if (this.at === 'machine' && empty) {
      const t = this.treePoint();
      tapHand(scene, t.x, t.y + 40, { taps: 2 });
      hint();
    } else if (this.at === 'tree' && empty) {
      const it = this.items.find((i) => i.where === 'tree');
      if (it) dragHand(scene, { x: it.obj.x, y: it.obj.y }, this.bagSpots[0]);
      hint();
    } else if (this.at === 'machine' && !empty) {
      const it = this.inBag()[0];
      dragHand(scene, { x: it.obj.x, y: it.obj.y }, this.panel.inputPoint());
      hint();
    }
  }

  /** Taps on the tree or on the machine walk the child there. */
  buildWalkTargets() {
    const { scene } = this;
    const zone = (x, y, w, h, where) => {
      const z = scene.add.zone(x, y, w, h).setDepth(-1);
      z.setInteractive({ useHandCursor: true });
      z.on('pointerdown', () => this.active && !this.busy && this.goTo(where));
      return z;
    };
    this.treeZone = zone(this.treePos.x, this.treePos.y - 180, 300, 420, 'tree');
    const m = this.panel;
    this.machineZone = zone(m.x, m.y - 170 * (m.scale ?? 1), 260, 360, 'machine');
  }

  /** Items that already lie in the backpack (complete). The child brings the rest. */
  buildPrefilled() {
    const k = this.params.prefilled ?? 0;
    for (let i = 0; i < k; i++) {
      const spot = this.bagSpots[i];
      const item = this.makeItem(spot, 'bag');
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
      // Picking only at the tree, paying only at the machine; a backpack item can go back onto
      // the tree while the child stands there.
      canDrag: (it) => it.where !== 'gone' && this.at !== 'walking' && (it.where === 'bag' || this.at === 'tree'),
      targets: () => this.dropTargets(),
      onDrop: (it, t) => this.onDrop(it, t),
    });
    // A tap on a far apple walks the child to the tree.
    obj.on('pointerdown', () => item.where === 'tree' && this.at === 'machine' && this.active && !this.busy && this.goTo('tree'));
    this.items.push(item);
    this.place(item);
    return item;
  }

  /** The tree (or bush) grows in, with the items on it. */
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

  async intro() {
    pulse(this.scene, this.panel.screen, { scale: 1.08, repeat: 1 });
    this.showTree();
    // Piko says the price and shows where the tree stands.
    this.say(this.requestLine(), { point: () => [this.screenPoint(), this.treePoint()] });
    await this.wait(2400);
    const fixed = this.items.filter((i) => i.fixed);
    if (fixed.length) {
      // The items in the backpack appear and are counted, so the child can count on from there.
      await this.sequence(
        fixed.map((it, i) => () => {
          this.scene.tweens.add({ targets: it.obj, scale: 1, duration: 250, ease: 'Back.easeOut' });
          speakNumber(i + 1);
        }),
        650,
      );
      this.say('count.completeRest', { point: () => [this.bagPoint()] });
      await this.wait(600);
    }
    await this.wait(1100);
  }

  /** The first request. With a digit (numeral) the number is only said on the easiest level. */
  requestLine() {
    if (this.params.numeral && !this.params.sayNumber) {
      return { key: 'count.requestNumeral', params: { items: { key: `item.${this.params.item.id}.many` } } };
    }
    if (this.params.prefilled) return this.amountLine('count.requestComplete', 'count.requestOne');
    return this.amountLine('count.request', 'count.requestOne');
  }

  activate() {
    super.activate();
    this.setInput(true);
    this.dots.forEach((d) => pulse(this.scene, d, { scale: 1.3, repeat: 0 }));
    // Piko shows the first step: walk to the tree.
    this.showNextStep();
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

  /** What lights up while a line is said: the machine's screen, the backpack, the tree. */
  screenPoint() {
    return this.panel.screenPoint();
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

  /** Items still wanted by the machine. */
  stillWanted() {
    return this.params.count - this.inserted;
  }

  setInput(on) {
    for (const it of this.items) if (it.obj.input) it.obj.input.enabled = on && !this.solved && it.where !== 'gone';
  }

  /** Puts an item where it belongs (tree: its place on the tree; bag: the next free place). */
  place(item, dur = 0) {
    if (item.where === 'bag') return this.reflowBag(dur);
    item.obj.setDepth(this.treePos.y + 10);
    if (dur) this.scene.tweens.add({ targets: item.obj, x: item.home.x, y: item.home.y, duration: dur, ease: 'Back.easeOut' });
    else item.obj.setPosition(item.home.x, item.home.y);
  }

  /** The items in the backpack lie in order, from the first place on. */
  reflowBag(dur = 200) {
    this.inBag().forEach((it, i) => {
      const p = this.bagSpots[i];
      it.obj.setDepth(this.bagPos.y + 1);
      if (it.dragging) return;
      if (dur) this.scene.tweens.add({ targets: it.obj, x: p.x, y: p.y, duration: dur, ease: 'Back.easeOut' });
      else it.obj.setPosition(p.x, p.y);
    });
  }

  /** Where an item can go: the backpack, the machine's slot, back onto the tree. */
  dropTargets() {
    const bag = target.box('bag', () => ({ x: this.bagPos.x, y: this.bagPos.y, w: this.bagW + 100, h: this.bagH + 120 }));
    if (this.at === 'tree') return [bag, target.box('tree', () => ({ x: this.treePos.x, y: this.treePos.y - 200, w: 300, h: 440 }))];
    return [bag, target.circle('slot', () => this.panel.inputPoint(), 110)];
  }

  // ---------- interaction ----------

  onDrop(item, to) {
    const at = to?.id;
    if (item.where === 'tree') {
      // Step 1: from the tree into the backpack. Piko counts along.
      if (at === 'bag' && this.inBag().length < this.capacity()) {
        item.where = 'bag';
        sfx.pop();
        this.reflowBag();
        speakNumber(this.inBag().length);
        return;
      }
      this.place(item, 300);
      return;
    }
    // Step 2: from the backpack into the machine, one by one.
    if (at === 'slot') {
      this.insert(item);
      return;
    }
    // Back onto the tree, or back into the backpack.
    if (at === 'tree' && !item.fixed) {
      item.where = 'tree';
      this.place(item, 300);
      this.reflowBag();
      return;
    }
    this.reflowBag();
  }

  /**
   * One item goes into the machine. The first one of a trip measures the picking: as many as the
   * machine still wants is right; fewer or more is a mistake (the machine itself cannot tell too
   * many, it is simply done with the last one it needs). The machine lights one dot per item,
   * without counting aloud (rule 14: every item is counted once, when it is picked).
   */
  insert(item) {
    if (!this.tripChecked) {
      this.tripChecked = true;
      if (countCollect.check({ count: this.stillWanted() }, this.inBag().length) !== 'ok') this.mistake();
    }
    item.where = 'gone';
    if (item.obj.input) item.obj.input.enabled = false;
    const p = this.panel.inputPoint();
    this.scene.tweens.add({ targets: item.obj, x: p.x, y: p.y, scale: 0.3, alpha: 0, duration: 250, onComplete: () => item.obj.setVisible(false) });
    sfx.pop();
    this.panel.swallow();
    this.inserted += 1;
    this.lightDot(this.inserted - 1);
    this.reflowBag();
    if (this.inserted >= this.params.count) {
      this.succeed();
      return;
    }
    if (!this.inBag().length) {
      // The backpack is empty, the machine still wants more: back to the tree.
      this.tripChecked = false;
      this.scene.time.delayedCall(500, () => {
        this.dots.slice(this.inserted).forEach((d) => pulse(this.scene, d, { scale: 1.5, repeat: 2 }));
        this.say(this.amountLine('count.more', 'count.want'), { point: () => [this.screenPoint(), this.treePoint()] });
        this.scene.time.delayedCall(1500, () => this.showNextStep());
      });
    }
  }

  /** Solved: the machine has all it wants. What is left stays in the backpack. No words (rule 6). */
  succeed() {
    this.solved = true;
    this.busy = false;
    this.setInput(false);
    this.dots.forEach((d, i) => d.alpha < 1 && this.lightDot(i));
    this.scene.time.delayedCall(500, () => this.ctx.onSolved({ mistakes: this.mistakes }));
  }

  // ---------- help ----------

  help(level) {
    if (this.solved || this.busy) return;
    const onTree = this.items.filter((i) => i.where === 'tree');
    if (level === 1) {
      this.dots.forEach((d) => pulse(this.scene, d, { scale: 1.4 }));
      this.say(this.amountLine('count.want', 'count.wantOne'), { point: () => [this.screenPoint(), this.bagPoint()] });
      // Something in the backpack: the machine's slot shows where it goes. Otherwise the tree.
      if (this.inBag().length && this.at !== 'tree') this.panel.invite();
      else if (this.inBag().length) {
        // At the tree with something in the backpack: the way back to the machine.
        pulse(this.scene, this.panel.screen, { scale: 1.1 });
        tapHand(this.scene, this.panel.x, this.panel.y - 120, { taps: 2 });
      } else onTree.forEach((it, i) => this.scene.time.delayedCall(i * 90, () => wiggle(this.scene, it.obj)));
      this.scene.time.delayedCall(1200, () => this.showNextStep());
    } else if (level === 2) {
      if (!this.slots) {
        // Simplify: the backpack gets numbered places.
        this.slots = true;
        this.buildBag();
        pulse(this.scene, this.bag, { scale: 1.06 });
      } else {
        // Simplify: Piko picks half of what is still missing.
        this.autoPick(this.inBag().length + Math.floor((this.stillWanted() - this.inBag().length) / 2));
      }
    } else if (level === 3) {
      this.demonstrate();
    }
  }

  /** Piko picks items from the tree into the backpack, counting, until it holds `target`. */
  async autoPick(target, gapMs = 700) {
    await this.goTo('tree');
    this.busy = true;
    const steps = [];
    let n = this.inBag().length;
    for (const it of this.items.filter((i) => i.where === 'tree')) {
      if (n >= target) break;
      n += 1;
      const count = n;
      steps.push(() => {
        it.where = 'bag';
        sfx.pop();
        this.reflowBag(300);
        speakNumber(count);
      });
    }
    await this.sequence(steps, gapMs);
    this.busy = false;
  }

  /** Piko shows it: too many go back to the tree, then he picks with counting; the last one is left for the child. */
  async demonstrate() {
    this.ctx.piko.say('piko.together');
    const want = this.stillWanted();
    this.inBag()
      .filter((it) => !it.fixed)
      .slice(Math.max(0, want - this.inBag().filter((it) => it.fixed).length))
      .forEach((it) => {
        it.where = 'tree';
        sfx.boing();
        this.place(it, 550);
      });
    this.reflowBag();
    await this.autoPick(want - 1, 850);
    const last = this.items.find((i) => i.where === 'tree');
    if (last) {
      wiggle(this.scene, last.obj, { repeat: 4 });
      ring(this.scene, this.bagPos.x, this.bagPos.y).setScale(2.5);
    }
  }
}
