import Phaser from 'phaser';
import { TaskView } from '../TaskView.js';
import { countCollect } from './logic.js';
import { drawGuard, drawItem, makeHit, wiggle, pulse, ring, heart } from '../../view/draw.js';
import { speak, speakNumber } from '../../core/i18n.js';
import { sfx } from '../../core/sfx.js';

const SLOT = 58;
const HANDOVER_PAUSE_MS = 2000;
const DOT_POS = {
  1: [[0, 0]],
  2: [[-1, -1], [1, 1]],
  3: [[-1, -1], [0, 0], [1, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

/** Count and collect: drag items from the source into the tray, the guard counts them. */
export class CountCollectView extends TaskView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { node, mission, region } = ctx;
    this.slots = this.params.slots;
    this.S = ctx.pos(node.id);
    this.sourceNode = mission.nodes.find((n) => n.belongsTo === node.id);
    this.T = ctx.pos(this.sourceNode.id);
    const guardDef = region.guards.find((g) => g.id === node.guard) ?? region.guards[0];

    this.buildGate();
    this.guard = drawGuard(scene, this.S.x + 78, this.S.y + 6, guardDef).setDepth(this.S.y + 6);
    makeHit(this.guard, 55, { offsetY: -50 });
    this.guard.on('pointerdown', () => this.onGuardTap());
    this.buildSign();

    // The tray goes in front of the gate, unless that is in the water.
    const offsets = [[-10, 78], [-190, 10], [170, 70], [-10, -170]];
    const own = [node.id, this.sourceNode.id];
    const fits = ([dx, dy]) => [-90, 0, 90].every((ox) => ctx.isFree({ x: this.S.x + dx + ox, y: this.S.y + dy }, own));
    const [tx, ty] = offsets.find(fits) ?? offsets[0];
    this.trayPos = { x: this.S.x + tx, y: this.S.y + ty };
    this.buildTray();

    this.items = [];
    const crown = this.crownSpots(this.params.items);
    crown.forEach((p) => {
      const obj = drawItem(scene, p.x, p.y, this.params.item).setDepth(this.itemDepth());
      makeHit(obj, 30, { draggable: true });
      const item = { obj, home: p, slot: -1, inTray: false };
      obj.on('dragstart', () => this.onDragStart(item));
      obj.on('drag', (_p, x, y) => item.dragging && obj.setPosition(x, y));
      obj.on('dragend', () => item.dragging && this.onDrop(item));
      this.items.push(item);
    });
    this.setInput(false);
  }

  zone() {
    return [this.ctx.node.id, this.sourceNode.id];
  }

  /** Items on the tree are drawn above the tree, the guard and the sign. */
  itemDepth() {
    return Math.max(this.T.y, this.S.y + 10) + 2;
  }

  reservedSpots() {
    return [this.trayPos, { x: this.trayPos.x - 70, y: this.trayPos.y }, { x: this.trayPos.x + 70, y: this.trayPos.y }, { x: this.sign.x, y: this.sign.y + 40 }];
  }

  focusBounds() {
    const treeTop = this.ctx.region.source.kind === 'tree' ? 175 : 95;
    const xs = [this.S.x - 60, this.S.x + 120, this.sign.x - 45, this.sign.x + 45, this.T.x - 90, this.T.x + 90, this.trayPos.x - this.trayW / 2, this.trayPos.x + this.trayW / 2];
    const ys = [this.S.y - 110, this.sign.y - 45, this.T.y - treeTop, this.T.y + 15, this.trayPos.y + 40];
    return rect(xs, ys);
  }

  // ---------- building ----------

  buildGate() {
    const { scene, S } = this;
    this.gate = scene.add.container(S.x, S.y).setDepth(S.y - 2);
    const g = scene.add.graphics();
    g.fillStyle(0x8d6e63, 1);
    g.fillRoundedRect(-50, -80, 12, 84, 4);
    g.fillRoundedRect(38, -80, 12, 84, 4);
    g.fillStyle(0x6d4c41, 1);
    g.fillCircle(-44, -82, 9);
    g.fillCircle(44, -82, 9);
    this.bar = scene.add.graphics({ x: -44, y: -50 });
    this.bar.fillStyle(0xef5350, 1);
    this.bar.fillRoundedRect(0, -7, 90, 14, 6);
    this.bar.fillStyle(0xffffff, 1);
    for (let i = 0; i < 3; i++) this.bar.fillRect(14 + i * 26, -7, 10, 14);
    this.gate.add([g, this.bar]);
  }

  buildSign() {
    const { scene } = this;
    // Beside the guard on dry land; above the guard's head if both sides are taken.
    const own = [this.ctx.node.id, this.sourceNode.id];
    const spots = [[160, -60], [-160, -60], [78, -170]];
    const clearOfSource = (x, y) => Math.hypot(x - this.T.x, y - (this.T.y - 60)) > 150;
    const [dx, dy] =
      spots.find(([sx, sy]) => this.ctx.isFree({ x: this.S.x + sx, y: this.S.y + sy + 44 }, own) && clearOfSource(this.S.x + sx, this.S.y + sy)) ?? spots[2];
    const x = this.S.x + dx;
    const y = this.S.y + dy;
    this.sign = scene.add.container(x, y).setDepth(this.S.y + 7);
    const g = scene.add.graphics();
    g.fillStyle(0x8d6e63, 1);
    g.fillRect(-3, 20, 6, 24);
    g.fillStyle(0xfff8e1, 1);
    g.lineStyle(4, 0x8d6e63, 1);
    g.fillRoundedRect(-36, -36, 72, 60, 10);
    g.strokeRoundedRect(-36, -36, 72, 60, 10);
    this.sign.add(g);
    this.dots = (DOT_POS[this.params.count] ?? DOT_POS[6]).map(([dx, dy]) => {
      const d = scene.add.circle(dx * 18, -6 + dy * 16, 8, 0x5d4037);
      this.sign.add(d);
      return d;
    });
  }

  buildTray() {
    const { scene } = this;
    this.tray?.destroy();
    const n = this.params.count;
    const w = this.slots ? n * SLOT + 24 : Math.max(4, Math.min(this.params.items, n + 2)) * 46 + 30;
    this.trayW = w;
    this.tray = scene.add.container(this.trayPos.x, this.trayPos.y).setDepth(this.trayPos.y - 5);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(0, 18, w + 10, 24);
    g.fillStyle(0xa1887f, 1);
    g.fillRoundedRect(-w / 2, -28, w, 56, 16);
    g.fillStyle(0xd7ccc8, 1);
    g.fillRoundedRect(-w / 2 + 6, -22, w - 12, 44, 12);
    this.tray.add(g);
    this.slotSpots = [];
    if (this.slots) {
      for (let i = 0; i < n; i++) {
        const sx = -w / 2 + 12 + SLOT / 2 + i * SLOT;
        this.tray.add(scene.add.circle(sx, 0, 20, 0x8d6e63, 0.35).setStrokeStyle(3, 0x8d6e63, 0.6));
        this.slotSpots.push({ x: this.trayPos.x + sx, y: this.trayPos.y });
      }
    }
  }

  crownSpots(n) {
    const kind = this.ctx.region.source.kind;
    const cy = kind === 'tree' ? this.T.y - 104 : this.T.y - 40;
    const spots = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.4;
      const r = i % 2 ? 26 : 50;
      spots.push({ x: this.T.x + Math.cos(a) * r * 1.1, y: cy + Math.sin(a) * r * 0.75 });
    }
    return spots;
  }

  // ---------- state helpers ----------

  trayItems() {
    return this.items.filter((i) => i.inTray);
  }

  setInput(on) {
    for (const it of this.items) if (it.obj.input) it.obj.input.enabled = on && !this.solved;
    if (this.guard.input) this.guard.input.enabled = on && !this.solved;
  }

  freeSlot() {
    const used = new Set(this.trayItems().map((i) => i.slot));
    return this.slotSpots.findIndex((_, i) => !used.has(i));
  }

  rowSpot(index) {
    return { x: this.trayPos.x - this.trayW / 2 + 38 + index * 46, y: this.trayPos.y };
  }

  moveTo(item, p, dur = 220) {
    this.scene.tweens.add({ targets: item.obj, x: p.x, y: p.y, duration: dur, ease: 'Back.easeOut' });
  }

  sendHome(item, bounce = false) {
    item.inTray = false;
    item.slot = -1;
    item.obj.setDepth(this.itemDepth());
    if (bounce) {
      sfx.boing();
      this.scene.tweens.add({ targets: item.obj, x: item.home.x, y: item.home.y, duration: 500, ease: 'Bounce.easeOut' });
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
      if (this.trayItems().length >= Math.floor((this.trayW - 30) / 46)) return false;
      spot = this.rowSpot(this.trayItems().length);
    }
    item.inTray = true;
    item.obj.setDepth(this.trayPos.y + 1);
    this.moveTo(item, spot);
    sfx.pop();
    return true;
  }

  reflowRow() {
    if (this.slots) return;
    this.trayItems().forEach((it, i) => this.moveTo(it, this.rowSpot(i), 200));
  }

  // ---------- interaction ----------

  onDragStart(item) {
    item.dragging = this.active && !this.busy && !this.solved;
    if (!item.dragging) return;
    this.cancelHandover();
    this.ctx.onActivity();
    item.obj.setDepth(9000);
    if (item.inTray) {
      item.inTray = false;
      item.slot = -1;
      this.reflowRow();
    }
  }

  onDrop(item) {
    item.dragging = false;
    this.ctx.onActivity();
    const pad = 50;
    const inTray =
      Math.abs(item.obj.x - this.trayPos.x) < this.trayW / 2 + pad && Math.abs(item.obj.y - this.trayPos.y) < 28 + pad;
    if (inTray && this.placeInTray(item)) {
      // Piko counts along.
      speakNumber(this.trayItems().length);
      if (this.slots && this.trayItems().length === this.params.count) this.guardCounts();
      else if (!this.slots) this.scheduleHandover();
      return;
    }
    // Doesn't fit or dropped elsewhere: it simply goes back. No penalty.
    this.sendHome(item, inTray);
  }

  /**
   * Without slots the child doesn't have to find a "done" button: when the child pauses
   * after putting items on the tray, the guard takes the tray and counts. Tapping the
   * guard does the same right away.
   */
  scheduleHandover() {
    this.cancelHandover();
    if (!this.trayItems().length) return;
    this.handoverTimer = this.scene.time.delayedCall(HANDOVER_PAUSE_MS, () => {
      this.handoverTimer = null;
      if (this.active && !this.busy && !this.solved && this.trayItems().length) this.guardCounts();
    });
  }

  cancelHandover() {
    this.handoverTimer?.remove();
    this.handoverTimer = null;
  }

  onGuardTap() {
    if (!this.active || this.busy || this.solved) return;
    this.ctx.onActivity();
    if (!this.trayItems().length) {
      wiggle(this.scene, this.guard);
      this.dots.forEach((d) => pulse(this.scene, d));
      speakNumber(this.params.count);
      return;
    }
    this.guardCounts();
  }

  /** The guard counts what is in the tray, lighting one dot per item. The result is visible. */
  async guardCounts() {
    this.cancelHandover();
    this.busy = true;
    const given = this.trayItems();
    this.dots.forEach((d) => d.setFillStyle(0x5d4037));
    await this.sequence(
      given.map((it, i) => () => {
        pulse(this.scene, it.obj, { scale: 1.35, repeat: 0 });
        speakNumber(i + 1);
        if (this.dots[i]) this.dots[i].setFillStyle(0x66bb6a);
      }),
      700,
    );
    const result = countCollect.check(this.params, given.length);
    if (result === 'ok') {
      this.succeed();
      return;
    }
    this.mistake();
    if (result === 'less') {
      // Too many: the extra items jump back to the tree.
      speak('piko.oops');
      given.slice(this.params.count).forEach((it) => this.sendHome(it, true));
    } else {
      // Too few: the dots that are still dark blink.
      speak('guard.more');
      this.dots.slice(given.length).forEach((d) => pulse(this.scene, d, { scale: 1.5, repeat: 2 }));
    }
    this.scene.time.delayedCall(600, () => (this.busy = false));
  }

  succeed() {
    this.solved = true;
    this.busy = false;
    this.setInput(false);
    sfx.chime();
    speak('guard.thanks');
    for (const it of this.trayItems()) {
      this.scene.tweens.add({ targets: it.obj, x: this.guard.x, y: this.guard.y - 40, scale: 0.2, alpha: 0, duration: 500, onComplete: () => it.obj.setVisible(false) });
    }
    this.scene.tweens.add({ targets: this.guard, y: this.guard.y - 24, duration: 180, yoyo: true, repeat: 2 });
    for (let i = 0; i < 3; i++) {
      const h = heart(this.scene, this.guard.x + (i - 1) * 24, this.guard.y - 100).setDepth(9500);
      this.scene.tweens.add({ targets: h, y: h.y - 60, alpha: 0, delay: i * 120, duration: 900, onComplete: () => h.destroy() });
    }
    this.scene.tweens.add({ targets: this.bar, angle: -80, duration: 600, delay: 400, ease: 'Back.easeOut' });
    this.scene.tweens.add({ targets: this.sign, alpha: 0, duration: 400, delay: 600 });
    this.scene.time.delayedCall(1100, () => this.ctx.onSolved({ mistakes: this.mistakes }));
  }

  showSolved() {
    super.showSolved();
    this.bar.setAngle(-80);
    this.sign.setVisible(false);
    this.items.forEach((it) => it.obj.setVisible(false));
    this.setInput(false);
  }

  activate(fromNodeId) {
    super.activate(fromNodeId);
    if (this.solved) return;
    this.setInput(true);
    wiggle(this.scene, this.guard, { angle: 6 });
    this.dots.forEach((d) => pulse(this.scene, d, { scale: 1.3, repeat: 0 }));
    this.scene.time.delayedCall(400, () => speakNumber(this.params.count));
  }

  deactivate() {
    super.deactivate();
    this.cancelHandover();
    if (this.solved) return;
    this.setInput(false);
    this.trayItems().forEach((it) => this.sendHome(it));
    this.dots.forEach((d) => d.setFillStyle(0x5d4037));
  }

  // ---------- help ----------

  help(level) {
    if (this.solved || this.busy) return;
    const loose = this.items.filter((i) => !i.inTray);
    if (level === 1) {
      loose.forEach((it, i) => this.scene.time.delayedCall(i * 90, () => wiggle(this.scene, it.obj)));
      this.dots.forEach((d) => pulse(this.scene, d, { scale: 1.4 }));
      ring(this.scene, this.trayPos.x, this.trayPos.y + 10);
      speakNumber(this.params.count);
    } else if (level === 2) {
      if (!this.slots) {
        // Simplify: the tray gets exactly as many slots as the guard wants.
        this.slots = true;
        const inTray = this.trayItems();
        inTray.forEach((it) => {
          it.inTray = false;
          it.slot = -1;
        });
        this.buildTray();
        inTray.forEach((it) => (this.placeInTray(it) ? null : this.sendHome(it, true)));
        pulse(this.scene, this.tray, { scale: 1.1 });
        if (this.trayItems().length === this.params.count) this.guardCounts();
      } else {
        // Simplify: half of the work is already done.
        const target = Math.floor(this.params.count / 2);
        this.autoPlace(target);
      }
    } else if (level === 3) {
      this.demonstrate();
    }
  }

  async autoPlace(target, gapMs = 650) {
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
    const extra = this.trayItems().slice(this.params.count);
    extra.forEach((it) => this.sendHome(it, true));
    await this.autoPlace(this.params.count - 1, 800);
    const last = this.items.find((i) => !i.inTray);
    if (last) {
      wiggle(this.scene, last.obj, { repeat: 4 });
      ring(this.scene, this.trayPos.x, this.trayPos.y + 10);
    }
  }
}

function rect(xs, ys) {
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
