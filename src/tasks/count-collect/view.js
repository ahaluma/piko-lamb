import { TaskView } from '../TaskView.js';
import { countCollect } from './logic.js';
import { drawItem, drawSource, wiggle, pulse, dotRows, dragHand } from '../../view/draw.js';
import { draggable, target } from '../../view/drag.js';
import { settle } from '../../view/settle.js';
import { pointer } from '../../view/pointer.js';
import { guessAmount } from '../../core/piko.js';
import { speakNumber, digits } from '../../core/i18n.js';
import { highlight } from '../../view/highlight.js';
import { sfx } from '../../core/sfx.js';

const ROW = 58;
const PER_ROW = 5;
const ITEM_R = 23;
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
 * Count and collect, scene view: a hungry bear sits in the way and wants an exact amount of fruit.
 *
 * The bear says it is hungry and what it wants ("Bring me five apples, and I'll let you
 * through."); its thought bubble shows the amount as the fruit itself (or as a digit with the
 * fruit). The tree grows right next to it, and the child drags fruit straight from the tree onto
 * the bear's plate (or onto the bear: it lands on the plate). Fruit can go back onto the tree.
 * There is nothing to carry and no walking: what small children try anyway is the way to play.
 *
 * The bear checks once the child stops (view/settle.js): when nothing was put on or taken off for
 * a few seconds, it matches the fruit on the plate to the fruit in its bubble, one pair after the
 * other. Exactly right, it eats and says thank you. Too few: the bubble's fruit without a partner
 * wiggle, it says it wants more, and waits. Too many: the fruit on the plate without a place
 * wiggle, it shakes its head and says so. The child sees what was missing or too much, and the
 * refusal counts as a mistake. This is where the counting is measured.
 *
 * Nobody helps at the start and nobody counts along: the child counts. Only after a pause or
 * mistakes does Piko show the next step (help, rule 13).
 *
 * The same view serves two more task types (see logic.js):
 * - `prefilled` (complete): some fruit already lies on the plate; the child brings the rest.
 * - `numeral` (digit and amount): the bubble shows the digit with the fruit below it.
 */
export class CountCollectView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { H, area } = this;
    this.slots = this.params.slots;
    // Counting is played on the place's hungry animal (obstacle 'animal').
    if (!ctx.animal) throw new Error('count tasks are played on an animal (a place whose obstacle is "animal")');
    this.animal = ctx.animal;
    // The tree grows right beside the bear: picking and giving are one short drag.
    this.treePos = { x: (area.x0 + area.x1) / 2, y: H * 0.62 };
    this.items = [];
    // While the bear waits for the child to stop, thought dots show that it is about to look.
    this.settle = settle(scene, () => this.check(), { onArm: (ms) => this.animal.ponder(ms), onCancel: () => this.animal.stopPondering() });
    this.dirty = false; // the plate changed since the bear last looked
    this.byPiko = false; // what lies there is Piko's try, untouched by the child
    this.refused = null; // what the bear said last: 'more' (too few) or 'less' (too many)

    this.buildDisplay();
    this.buildPlate();
    this.buildPrefilled();
    this.setInput(false);
  }

  // ---------- building ----------

  /**
   * The animal's thought bubble shows the wanted amount as the very things it wants (three
   * apples, not three dots), or the digit with those things below it (rule 27). These are the
   * places the bear matches the plate to.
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

  /** How many fit on the plate: all there are, so giving too many is possible. */
  capacity() {
    return this.params.items + (this.params.prefilled ?? 0);
  }

  /**
   * The bear's plate, on the ground in front of it. Fruit lies on it in rows, so it can be
   * counted. With `slots` (the lower levels) its places are numbered 1, 2, 3, ... with their dots;
   * there are more places than wanted, so the amount is still the child's choice.
   */
  buildPlate() {
    const { scene } = this;
    const cap = this.capacity();
    const rows = Math.ceil(cap / PER_ROW);
    const w = Math.min(cap, PER_ROW) * ROW + 44;
    const h = rows * ROW + 34;
    const at = this.animal.plate();
    this.plateW = w;
    this.plateH = h;
    this.platePos = { x: at.x, y: Math.max(at.y, Math.min(this.H - h / 2 - 8, at.y + h / 2)) };
    const { x, y } = this.platePos;
    this.plate = scene.add.container(x, y).setDepth(this.animal.y + 5);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(0, h / 2 + 2, w + 24, 26);
    g.fillStyle(0xe0e0e0, 1);
    g.fillRoundedRect(-w / 2 - 8, -h / 2 - 8, w + 16, h + 16, 40);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(-w / 2, -h / 2, w, h, 34);
    g.lineStyle(4, 0x90caf9, 1);
    g.strokeRoundedRect(-w / 2 + 10, -h / 2 + 10, w - 20, h - 20, 26);
    this.plate.add(g);
    this.spots = [];
    for (let i = 0; i < cap; i++) {
      const r = Math.floor(i / PER_ROW);
      const c = i % PER_ROW;
      const inRow = Math.min(PER_ROW, cap - r * PER_ROW);
      const lx = (c - (inRow - 1) / 2) * ROW;
      const ly = -h / 2 + 17 + ROW / 2 + r * ROW;
      this.spots.push({ x: x + lx, y: y + ly });
      if (!this.slots) continue;
      // Numbered places, 1 to the capacity, with their dots (rule 4, rule 27).
      this.plate.add(scene.add.circle(lx, ly, 25, 0xf5f5f5, 1).setStrokeStyle(3, 0xb0bec5, 1));
      this.plate.add(scene.add.text(lx, ly - 7, digits(i + 1), { fontFamily: FONT, fontSize: '20px', fontStyle: 'bold', color: '#607d8b' }).setOrigin(0.5));
      const dots = scene.add.graphics();
      dots.fillStyle(0x607d8b, 1);
      for (const d of dotRows(i + 1, { cx: lx, cy: ly + 13, gap: 6 })) dots.fillCircle(d.x, d.y, 2.2);
      this.plate.add(dots);
    }
  }

  /** Fruit that already lies on the plate (complete). The child brings the rest. */
  buildPrefilled() {
    const k = this.params.prefilled ?? 0;
    for (let i = 0; i < k; i++) {
      const item = this.makeItem(this.spots[i], 'plate');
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
      canDrag: (it) => it.where !== 'gone' && !it.fixed,
      // A child still busy is never interrupted: the bear waits until they stop.
      onStart: () => this.settle.cancel(),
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
    this.setInput(this.active);
  }

  // ---------- flow ----------

  /**
   * The animal says it is hungry and what it wants; while it says it, its bubble and then its
   * plate glow, and an arrow stays at the plate (where the fruit goes). That shows the question,
   * never the answer (rule 30): no hand, no counting.
   */
  async intro() {
    this.showTree();
    const fixed = this.items.filter((i) => i.fixed);
    fixed.forEach((it, i) => this.scene.tweens.add({ targets: it.obj, scale: 1, duration: 250, delay: 300 + i * 120, ease: 'Back.easeOut' }));
    await this.animal.say('count.hungry');
    await this.animal.say(this.requestLine(), { point: () => [this.bubblePoint(), this.platePoint()] });
    this.arrow = pointer(this.scene, () => ({ ...this.platePos, r: this.plateW / 2 + 8 }), { from: 'right' });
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

  /** What lights up: the animal's bubble, the plate, the tree. */
  bubblePoint() {
    return this.animal.bubblePoint();
  }

  platePoint() {
    return { x: this.platePos.x, y: this.platePos.y, r: Math.max(this.plateW, this.plateH) / 2 };
  }

  treePoint() {
    return { x: this.treePos.x, y: this.treePos.y - 150, r: 90 };
  }

  onPlate() {
    return this.items.filter((i) => i.where === 'plate');
  }

  setInput(on) {
    const live = on && !this.solved && !this.busy;
    for (const it of this.items) if (it.obj.input) it.obj.input.enabled = live && it.where !== 'gone' && !it.fixed;
  }

  /** Puts an item where it belongs (tree: its place on the tree; plate: the next free place). */
  place(item, dur = 0) {
    if (item.where === 'plate') return this.reflow(dur);
    item.obj.setDepth(this.treePos.y + 10);
    if (dur) this.scene.tweens.add({ targets: item.obj, x: item.home.x, y: item.home.y, duration: dur, ease: 'Back.easeOut' });
    else item.obj.setPosition(item.home.x, item.home.y);
  }

  /** The fruit on the plate lies in order, from the first place on. */
  reflow(dur = 200) {
    this.onPlate().forEach((it, i) => {
      const p = this.spots[i];
      it.obj.setDepth(this.plate.depth + 1);
      if (it.dragging) return;
      if (dur) this.scene.tweens.add({ targets: it.obj, x: p.x, y: p.y, duration: dur, ease: 'Back.easeOut' });
      else it.obj.setPosition(p.x, p.y);
    });
  }

  /** Where a fruit can go: onto the plate (or the bear, which means the plate), or back onto the tree. */
  dropTargets() {
    return [
      target.box('plate', () => ({ x: this.platePos.x, y: this.platePos.y, w: this.plateW + 90, h: this.plateH + 90 })),
      target.circle('plate', () => this.animal.bodyPoint(), 150),
      target.box('tree', () => ({ x: this.treePos.x, y: this.treePos.y - 200, w: 300, h: 440 })),
    ];
  }

  // ---------- interaction ----------

  /** From the tree onto the plate (nobody counts along), or back onto the tree. */
  onDrop(item, to) {
    const at = to?.id;
    if (item.where === 'tree' && at === 'plate' && this.onPlate().length < this.capacity()) {
      item.where = 'plate';
      sfx.pop();
      this.changed();
      this.reflow();
      return;
    }
    if (item.where === 'plate' && at === 'tree') {
      item.where = 'tree';
      this.changed();
      this.place(item, 300);
      this.reflow();
      return;
    }
    if (item.where === 'tree') this.place(item, 300);
    else this.reflow();
    if (this.dirty) this.settle.arm();
  }

  /** The child changed what lies on the plate: the bear will look once they stop. */
  changed() {
    this.dirty = true;
    this.byPiko = false;
    this.settle.arm();
  }

  /**
   * The child stopped: the bear matches the plate to its bubble, one pair after the other.
   * Exactly right: it eats and says thank you. Too few or too many: what has no partner wiggles,
   * it shakes its head and says what it wants and whether that is too many or too few. This is
   * where the counting is measured.
   */
  async check() {
    if (this.busy || this.solved || !this.dirty || !this.onPlate().length) return;
    this.busy = true;
    this.dirty = false;
    this.setInput(false);
    const plate = this.onPlate();
    const given = plate.length;
    const result = countCollect.check(this.params, given);
    const pairs = Math.min(given, this.params.count);
    for (let i = 0; i < pairs; i++) {
      pulse(this.scene, plate[i].obj, { scale: 1.25, repeat: 0 });
      pulse(this.scene, this.wanted[i], { scale: 1.25, repeat: 0 });
      sfx.tap();
      await this.wait(330);
    }
    if (result === 'ok') {
      await this.feed();
      return;
    }
    // What has no partner wiggles: the bubble's fruit (too few), or the plate's (too many).
    const single = result === 'more' ? this.wanted.slice(given) : plate.slice(this.params.count).map((it) => it.obj);
    for (const o of single) wiggle(this.scene, o, { angle: 14, repeat: 3 });
    this.refused = result;
    // Piko's own try, untouched by the child, is not the child's mistake.
    if (!this.byPiko) this.mistake();
    this.animal.refuse();
    sfx.boing();
    const line = result === 'less' ? this.amountLine('count.tooMany', 'count.tooManyOne') : this.amountLine('count.tooFew', 'count.tooFewOne');
    await this.animal.say(line, { point: () => [this.bubblePoint(), this.platePoint()] });
    this.busy = false;
    this.setInput(this.active);
  }

  /** The animal eats the fruit one by one (nobody counts), is happy and says thank you. */
  async feed() {
    const mouth = this.animal.mouthPoint();
    for (const it of this.onPlate()) {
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
    this.scene.tweens.add({ targets: this.plate, alpha: 0, duration: 400 });
    await this.animal.say('count.thanks');
    this.succeed();
  }

  /** Solved: the animal has what it wanted. Piko says nothing (rule 6). */
  succeed() {
    this.solved = true;
    this.busy = false;
    this.settle.cancel();
    this.arrow?.stop();
    this.setInput(false);
    this.scene.time.delayedCall(300, () => this.ctx.onSolved({ mistakes: this.mistakes }));
  }

  // ---------- help ----------

  /**
   * Help comes only after a pause or mistakes, never at the start.
   * 1: Piko shows *where* with his hand (from the tree to the plate, or back), and the bubble
   *    glows. No words.
   * 2: Piko's try: he fills the plate to his own guess, counting aloud. He is right only about
   *    half the time (core/piko.js); the child can still change it before the bear looks.
   * 3: the emergency solution (only where no other way is left): the plate gets exactly the
   *    right amount, and the bear looks at once. Always right; not Piko's skill.
   */
  help(level) {
    if (this.solved || this.busy) return;
    if (level === 1) this.showNextStep();
    else if (level === 2) this.pikoTry();
    else if (level === 3) this.solve();
  }

  /**
   * Piko shows the next step with his hand: a fruit from the tree onto the plate, or (after "too
   * many") one from the plate back onto the tree. It shows the action, never the answer: how
   * many is the child's to find.
   */
  showNextStep() {
    if (!this.active || this.solved || this.busy) return;
    const { scene } = this;
    this.ctx.piko?.hop?.();
    highlight(scene, () => [this.bubblePoint(), this.platePoint()]);
    const plate = this.onPlate();
    if (this.refused === 'less' && plate.some((i) => !i.fixed)) {
      const it = [...plate].reverse().find((i) => !i.fixed);
      dragHand(scene, { x: it.obj.x, y: it.obj.y }, this.treePoint());
      return;
    }
    const it = this.items.find((i) => i.where === 'tree');
    if (it) dragHand(scene, { x: it.obj.x, y: it.obj.y }, this.spots[plate.length] ?? this.spots[0]);
  }

  /** Piko has a go: "Let me try!", then he fills the plate to his guess, counting aloud. */
  async pikoTry() {
    const guess = guessAmount(this.params.count, { max: this.capacity() });
    this.ctx.piko.say('piko.myTry');
    await this.fillTo(guess, { count: true });
    this.dirty = true;
    this.byPiko = true;
    this.settle.arm();
  }

  /** The emergency solution: exactly the right amount on the plate, and the bear looks at once. Nobody says it is Piko's. */
  async solve() {
    await this.fillTo(this.params.count, { gapMs: 350 });
    this.settle.cancel();
    this.dirty = true;
    this.byPiko = true;
    await this.check();
  }

  /**
   * The plate gets `target` fruit: extras go back to the tree, missing ones come from the tree.
   * With `count`, each one put on is counted aloud (from what is on the plate).
   */
  async fillTo(target, { count = false, gapMs = 850 } = {}) {
    this.busy = true;
    this.settle.cancel();
    this.setInput(false);
    const fixed = this.onPlate().filter((it) => it.fixed).length;
    const extra = this.onPlate().filter((it) => !it.fixed).slice(Math.max(0, target - fixed));
    for (const it of extra) {
      it.where = 'tree';
      sfx.boing();
      this.place(it, 450);
    }
    this.reflow();
    const steps = [];
    let n = this.onPlate().length;
    for (const it of this.items.filter((i) => i.where === 'tree' && !extra.includes(i))) {
      if (n >= target) break;
      n += 1;
      const said = n;
      steps.push(() => {
        it.where = 'plate';
        sfx.pop();
        this.reflow(300);
        if (count) speakNumber(said);
      });
    }
    await this.sequence(steps, gapMs);
    this.busy = false;
    this.setInput(this.active);
  }
}
