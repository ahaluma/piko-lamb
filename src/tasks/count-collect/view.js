import { TaskView } from '../TaskView.js';
import { countCollect } from './logic.js';
import { drawItem, drawSource, makeHit, wiggle, pulse, ring, dotRows } from '../../view/draw.js';
import { speakNumber, digits } from '../../core/i18n.js';
import { sfx } from '../../core/sfx.js';

const SLOT = 84;
const ROW = 62;
const ITEM_R = 24;
const HANDOVER_PAUSE_MS = 2000;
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
 * Count and collect, scene view: the helper asks for N items, the tree appears, and the child
 * drags items onto the tray. Plays at any place; the helper's speech bubble shows the amount.
 *
 * The same view serves two more task types (see logic.js):
 * - `prefilled` (complete): some items already lie on the tray; the child brings the rest.
 * - `numeral` (digit and amount): the bubble shows the digit with its dots below.
 */
export class CountCollectView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H, area } = this;
    this.slots = this.params.slots;
    this.helper = ctx.helper;
    this.treePos = { x: area.x0 + W * 0.16, y: H * 0.84 };
    this.trayPos = { x: W * 0.42, y: H * 0.92 };

    this.buildBubble();
    this.buildTray();
    this.items = [];
    this.buildPrefilled();
    this.setInput(false);
  }

  // ---------- building ----------

  /** Speech bubble above the helper: it shows the wanted amount as dots. */
  buildBubble() {
    const { scene } = this;
    this.bubble = scene.add.container(this.helper.x - 30, this.H * 0.27).setDepth(5000);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.1);
    g.fillRoundedRect(-102, -78, 212, 162, 30);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(-106, -84, 212, 160, 30);
    g.fillTriangle(10, 70, 50, 70, 46, 112);
    this.bubble.add(g);
    if (this.params.numeral) {
      // The digit, big, with its dots below it (a number is always shown with its dots).
      this.digit = scene.add
        .text(0, -30, digits(this.params.count), { fontFamily: FONT, fontSize: '96px', fontStyle: 'bold', color: '#5d4037' })
        .setOrigin(0.5);
      this.bubble.add(this.digit);
      this.dots = dotRows(this.params.count, { cy: 46, gap: 24 }).map((p) => {
        const d = scene.add.circle(p.x, p.y, 9, 0x5d4037);
        this.bubble.add(d);
        return d;
      });
    } else {
      this.dots = (DOT_POS[this.params.count] ?? DOT_POS[6]).map(([dx, dy]) => {
        const d = scene.add.circle(dx * 44, -4 + dy * 40, 19, 0x5d4037);
        this.bubble.add(d);
        return d;
      });
    }
    this.bubble.setScale(0);
  }

  buildTray() {
    const { scene } = this;
    this.tray?.destroy();
    const n = this.params.count;
    const slot = n >= 5 ? SLOT - 10 : SLOT;
    const w = this.slots ? n * slot + 30 : Math.max(4, Math.min(this.params.items + (this.params.prefilled ?? 0), n + 2)) * ROW + 40;
    this.trayW = w;
    // Keep a long tray clear of the tree on the left and of the place on the right.
    const minX = this.treePos.x + 170 + w / 2;
    const maxX = this.area.floorX1 - w / 2;
    this.trayPos.x = Math.max(Math.min(this.W * 0.42, maxX), Math.min(minX, maxX));
    this.tray = scene.add.container(this.trayPos.x, this.trayPos.y).setDepth(this.trayPos.y - 20);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(0, 30, w + 20, 36);
    g.fillStyle(0xa1887f, 1);
    g.fillRoundedRect(-w / 2, -40, w, 80, 24);
    g.fillStyle(0xd7ccc8, 1);
    g.fillRoundedRect(-w / 2 + 8, -32, w - 16, 64, 18);
    this.tray.add(g);
    this.slotSpots = [];
    if (this.slots) {
      // Clearly visible places with their number, 1 to N, from left to right.
      for (let i = 0; i < n; i++) {
        const sx = -w / 2 + 15 + slot / 2 + i * slot;
        this.tray.add(scene.add.circle(sx, 0, 30, 0xfffbf0, 1).setStrokeStyle(5, 0x6d4c41, 1));
        this.tray.add(
          scene.add
            .text(sx, -7, digits(i + 1), { fontFamily: 'Arial Rounded MT Bold, Arial, sans-serif', fontSize: '26px', fontStyle: 'bold', color: '#6d4c41' })
            .setOrigin(0.5),
        );
        // ... with its dots under the digit
        const dots = scene.add.graphics();
        dots.fillStyle(0x6d4c41, 1);
        for (const p of dotRows(i + 1, { cx: sx, cy: 15, gap: 7 })) dots.fillCircle(p.x, p.y, 2.6);
        this.tray.add(dots);
        this.slotSpots.push({ x: this.trayPos.x + sx, y: this.trayPos.y });
      }
    }
  }

  /** Items that already lie on the tray (complete). They stay there; the child adds the rest. */
  buildPrefilled() {
    const k = this.params.prefilled ?? 0;
    for (let i = 0; i < k; i++) {
      const spot = this.slots ? this.slotSpots[i] : this.rowSpot(i);
      const obj = drawItem(this.scene, spot.x, spot.y, this.params.item, ITEM_R).setDepth(this.trayPos.y + 1).setScale(0);
      this.items.push({ obj, home: spot, slot: this.slots ? i : -1, inTray: true, fixed: true });
    }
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
      const obj = drawItem(scene, home.x, home.y, this.params.item, ITEM_R).setDepth(T.y + 10).setScale(0);
      makeHit(obj, 44, { draggable: true });
      const item = { obj, home, slot: -1, inTray: false };
      obj.on('dragstart', () => this.onDragStart(item));
      obj.on('drag', (_p, x, y) => item.dragging && obj.setPosition(x, y));
      obj.on('dragend', () => item.dragging && this.onDrop(item));
      scene.tweens.add({ targets: obj, scale: 1, duration: 300, delay: 500 + i * 80, ease: 'Back.easeOut' });
      this.items.push(item);
    }
  }

  // ---------- flow ----------

  async intro() {
    this.scene.tweens.add({ targets: this.bubble, scale: 1, duration: 400, ease: 'Back.easeOut' });
    this.helperSay(this.requestLine(), { point: () => (this.params.numeral ? [this.bubblePoint()] : [this.bubblePoint(), this.trayPoint()]) });
    await this.wait(2400);
    const fixed = this.items.filter((i) => i.fixed);
    if (fixed.length) {
      // The items on the tray appear and are counted, so the child can count on from there.
      await this.sequence(
        fixed.map((it, i) => () => {
          this.scene.tweens.add({ targets: it.obj, scale: 1, duration: 250, ease: 'Back.easeOut' });
          speakNumber(i + 1);
        }),
        650,
      );
      this.updateDots();
      this.helperSay('count.completeRest', { point: () => [this.trayPoint()] });
      await this.wait(600);
    }
    this.showTree();
    await this.wait(1100);
  }

  /** The first request. With a digit (numeral) the number is only said on the easiest level. */
  requestLine() {
    if (this.params.numeral && !this.params.sayNumber) {
      return { key: 'count.requestNumeral', params: { items: { key: `item.${this.params.item.id}.many` } } };
    }
    if (this.params.prefilled) return this.helperLine('count.requestComplete', 'count.requestOne');
    return this.helperLine('count.request', 'count.requestOne');
  }

  activate() {
    super.activate();
    this.setInput(true);
    this.dots.forEach((d) => pulse(this.scene, d, { scale: 1.3, repeat: 0 }));
  }

  /**
   * A helper sentence with the amount and the right word form: "einen Apfel", "fünf Äpfel",
   * "eine Beere", "drei Beeren". `oneKey` is the sentence used for exactly one item.
   */
  helperLine(manyKey, oneKey) {
    const id = this.params.item.id;
    const n = this.params.count;
    if (n === 1) return { key: oneKey, params: { item: { key: `item.${id}.one` } } };
    return { key: manyKey, params: { n: { key: `number.${n}` }, items: { key: `item.${id}.many` } } };
  }

  // ---------- state helpers ----------

  /** What the pointer shows: the amount in the bubble, the tray. */
  bubblePoint() {
    return { x: this.bubble.x, y: this.bubble.y, r: 80 };
  }

  trayPoint() {
    return { x: this.trayPos.x, y: this.trayPos.y, r: 40 };
  }

  trayItems() {
    return this.items.filter((i) => i.inTray);
  }

  setInput(on) {
    for (const it of this.items) if (it.obj.input && !it.fixed) it.obj.input.enabled = on && !this.solved;
  }

  freeSlot() {
    const used = new Set(this.trayItems().map((i) => i.slot));
    return this.slotSpots.findIndex((_, i) => !used.has(i));
  }

  rowSpot(index) {
    return { x: this.trayPos.x - this.trayW / 2 + 20 + ROW / 2 + index * ROW, y: this.trayPos.y };
  }

  moveTo(item, p, dur = 220) {
    this.scene.tweens.add({ targets: item.obj, x: p.x, y: p.y, duration: dur, ease: 'Back.easeOut' });
  }

  sendHome(item, bounce = false) {
    if (item.fixed) return;
    item.inTray = false;
    item.slot = -1;
    item.obj.setDepth(this.treePos.y + 10);
    if (bounce) {
      sfx.boing();
      this.scene.tweens.add({ targets: item.obj, x: item.home.x, y: item.home.y, duration: 550, ease: 'Bounce.easeOut' });
    } else this.moveTo(item, item.home, 300);
    this.reflowRow();
  }

  placeInTray(item) {
    let spot;
    if (this.slots) {
      const s = this.freeSlot();
      if (s < 0) return false;
      item.slot = s;
      spot = this.slotSpots[s];
    } else {
      if (this.trayItems().length >= Math.floor((this.trayW - 40) / ROW)) return false;
      spot = this.rowSpot(this.trayItems().length);
    }
    item.inTray = true;
    item.obj.setDepth(this.trayPos.y + 1);
    this.moveTo(item, spot);
    sfx.pop();
    this.updateDots();
    return true;
  }

  reflowRow() {
    this.updateDots();
    if (this.slots) return;
    this.trayItems().forEach((it, i) => this.moveTo(it, this.rowSpot(i), 200));
  }

  /** One dot in the speech bubble lights up per item on the tray, so the amount is always visible. */
  updateDots() {
    const n = this.trayItems().length;
    this.dots?.forEach((d, i) => d.setFillStyle(i < n ? 0x66bb6a : 0x5d4037));
  }

  // ---------- interaction ----------

  onDragStart(item) {
    item.dragging = this.active && !this.busy && !this.solved;
    if (!item.dragging) return;
    this.cancelHandover();
    this.ctx.onActivity();
    item.obj.setDepth(9000);
    this.scene.tweens.add({ targets: item.obj, scale: 1.2, duration: 100 });
    if (item.inTray) {
      item.inTray = false;
      item.slot = -1;
      this.reflowRow();
    }
  }

  onDrop(item) {
    item.dragging = false;
    this.ctx.onActivity();
    this.scene.tweens.add({ targets: item.obj, scale: 1, duration: 100 });
    const pad = 70;
    const inTray = Math.abs(item.obj.x - this.trayPos.x) < this.trayW / 2 + pad && Math.abs(item.obj.y - this.trayPos.y) < 40 + pad;
    if (inTray && this.placeInTray(item)) {
      // Piko counts along.
      speakNumber(this.trayItems().length);
      if (this.slots && this.trayItems().length === this.params.count) this.checkTray();
      else if (!this.slots) this.scheduleHandover();
      return;
    }
    // Doesn't fit or dropped elsewhere: it simply goes back. No penalty.
    this.sendHome(item, inTray);
  }

  /** Without slots, the helper takes the tray when the child pauses. Tapping the helper does it right away. */
  scheduleHandover() {
    this.cancelHandover();
    if (!this.trayItems().length) return;
    this.handoverTimer = this.scene.time.delayedCall(HANDOVER_PAUSE_MS, () => {
      this.handoverTimer = null;
      if (this.active && !this.busy && !this.solved && this.trayItems().length) this.checkTray();
    });
  }

  cancelHandover() {
    this.handoverTimer?.remove();
    this.handoverTimer = null;
  }

  onHelperTap() {
    if (!this.active || this.busy || this.solved) return;
    this.ctx.onActivity();
    if (!this.trayItems().length) {
      this.helper.wiggle();
      this.dots.forEach((d) => pulse(this.scene, d));
      this.helperSay(this.helperLine('count.want', 'count.wantOne'), { point: () => [this.bubblePoint(), this.trayPoint()] });
      return;
    }
    this.checkTray();
  }

  /**
   * The helper looks at the tray: the items hop one after another, without counting aloud
   * (they were already counted when they were put on the tray, so nothing is counted twice).
   */
  async checkTray() {
    this.cancelHandover();
    this.busy = true;
    const given = this.trayItems();
    await this.wait(700); // let the last spoken number finish
    await this.sequence(
      given.map((it) => () => pulse(this.scene, it.obj, { scale: 1.3, repeat: 0 })),
      180,
    );
    const result = countCollect.check(this.params, given.length);
    if (result === 'ok') {
      this.succeed();
      return;
    }
    this.mistake();
    if (result === 'less') {
      // Too many: the extra items jump back to the tree.
      this.helperSay(this.helperLine('count.less', 'count.lessOne'), { point: () => [this.trayPoint()] });
      given.slice(this.params.count).forEach((it) => this.sendHome(it, true));
    } else {
      // Too few: the dots that are still dark blink.
      this.helperSay(this.helperLine('count.more', 'count.want'), { point: () => [this.trayPoint()] });
      this.dots.slice(given.length).forEach((d) => pulse(this.scene, d, { scale: 1.5, repeat: 2 }));
    }
    this.scene.time.delayedCall(800, () => (this.busy = false));
  }

  /** Solved: the items go to the helper. No line here; the place says thank you (rule 6). */
  succeed() {
    this.solved = true;
    this.busy = false;
    this.setInput(false);
    sfx.chime();
    const h = this.helper;
    for (const it of this.trayItems()) {
      this.scene.tweens.add({ targets: it.obj, x: h.x, y: h.y - 100, scale: 0.2, alpha: 0, duration: 600, onComplete: () => it.obj.setVisible(false) });
    }
    this.scene.tweens.add({ targets: this.bubble, scale: 0, duration: 300, delay: 400 });
    this.scene.time.delayedCall(700, () => this.ctx.onSolved({ mistakes: this.mistakes }));
  }

  // ---------- help ----------

  help(level) {
    if (this.solved || this.busy) return;
    const loose = this.items.filter((i) => !i.inTray);
    if (level === 1) {
      // Digit: its dots light up as well (they are always shown).
      if (this.params.numeral) this.dots.forEach((d, i) => this.scene.tweens.add({ targets: d, alpha: 1, duration: 200, delay: i * 120 }));
      loose.forEach((it, i) => this.scene.time.delayedCall(i * 90, () => wiggle(this.scene, it.obj)));
      this.dots.forEach((d) => pulse(this.scene, d, { scale: 1.4 }));
      ring(this.scene, this.trayPos.x, this.trayPos.y + 10, { repeat: 2 }).setScale(2);
      this.helperSay(this.helperLine('count.want', 'count.wantOne'), { point: () => [this.bubblePoint(), this.trayPoint()] });
    } else if (level === 2) {
      if (!this.slots) {
        // Simplify: the tray gets exactly as many slots as the helper wants.
        this.slots = true;
        const inTray = this.trayItems();
        inTray.forEach((it) => {
          it.inTray = false;
          it.slot = -1;
        });
        this.buildTray();
        inTray.forEach((it) => (this.placeInTray(it) ? null : this.sendHome(it, true)));
        pulse(this.scene, this.tray, { scale: 1.1 });
        if (this.trayItems().length === this.params.count) this.checkTray();
      } else {
        // Simplify: half of the work is already done.
        this.autoPlace(Math.floor(this.params.count / 2));
      }
    } else if (level === 3) {
      this.demonstrate();
    }
  }

  async autoPlace(target, gapMs = 700) {
    this.busy = true;
    const steps = [];
    let n = this.trayItems().length;
    for (const it of this.items.filter((i) => !i.inTray)) {
      if (n >= target) break;
      n += 1;
      const count = n;
      steps.push(() => {
        this.placeInTray(it);
        speakNumber(count);
      });
    }
    await this.sequence(steps, gapMs);
    this.busy = false;
  }

  /** Piko shows it: too many go back, then items are placed one by one with counting, the last one is left for the child. */
  async demonstrate() {
    this.ctx.piko.say('piko.together');
    this.trayItems().slice(this.params.count).forEach((it) => this.sendHome(it, true));
    await this.autoPlace(this.params.count - 1, 850);
    const last = this.items.find((i) => !i.inTray);
    if (last) {
      wiggle(this.scene, last.obj, { repeat: 4 });
      ring(this.scene, this.trayPos.x, this.trayPos.y + 10).setScale(2);
    }
  }
}
