import Phaser from 'phaser';
import { app } from '../app.js';
import { Graph } from '../core/graph.js';
import { HelpLadder, HELP } from '../core/help.js';
import { recordTask, completeMission } from '../core/learner.js';
import { getTaskType } from '../core/tasks.js';
import { createRng } from '../core/random.js';
import { speak } from '../core/i18n.js';
import { sfx } from '../core/sfx.js';
import { ensureFullscreen } from '../view/screen.js';
import { toScreen, toGrid, TILE_W, TILE_H } from '../view/iso.js';
import { drawSheep, drawSource, drawSignpost, heart, ring, wiggle } from '../view/draw.js';

const WALK_SPEED = 0.2; // px per ms
const MIN_TASK_ZOOM = 1.3;
const MAX_TASK_ZOOM = 2.6;
const CAMERA_SMOOTH_MS = 280;
const IDLE_HINT_MS = 9000;

/** One round: Piko wandered off, the child brings him back to his parents. */
export class MissionScene extends Phaser.Scene {
  constructor() {
    super('Mission');
  }

  create() {
    this.mission = app.currentMission();
    this.graph = new Graph(this.mission);
    this.solved = new Set(this.mission.state.solved);
    this.region = app.regions[this.mission.regionId];
    this.pikoAt = this.mission.state.pikoAt;
    this.target = null;
    this.walking = false;
    this.activeView = null;
    this.ladder = null;
    this.idle = 0;
    this.finished = false;

    this.computeRivers();
    this.createTaskViews();
    this.drawWorld();
    this.createPiko();
    this.finishFocus = null;
    this.updateCamera(0, true);

    this.input.on('pointerdown', () => {
      this.idle = 0;
      this.ladder?.activity();
    });
    // If the child left fullscreen (for example with a system gesture), the next tap brings it back.
    this.input.on('pointerup', () => {
      if (!this.scale.isFullscreen) ensureFullscreen(this);
    });

    this.scene.launch('Hud');
    this.scene.bringToTop('Hud');
    this.time.delayedCall(500, () => this.arrive(null));
  }

  pos(id) {
    const n = this.graph.node(id);
    return toScreen(n.x, n.y);
  }

  // ---------- world ----------

  drawWorld() {
    const rng = createRng(this.mission.seed + 7);
    const xs = this.mission.nodes.map((n) => n.x);
    const ys = this.mission.nodes.map((n) => n.y);
    const minX = Math.floor(Math.min(...xs)) - 7;
    const maxX = Math.ceil(Math.max(...xs)) + 7;
    const minY = Math.floor(Math.min(...ys)) - 7;
    const maxY = Math.ceil(Math.max(...ys)) + 7;

    const ground = this.add.graphics().setDepth(-10000);
    for (let gx = minX; gx <= maxX; gx++) {
      for (let gy = minY; gy <= maxY; gy++) {
        const c = toScreen(gx, gy);
        ground.fillStyle(this.region.ground[(gx + gy) & 1], 1);
        ground.fillPoints(
          [
            { x: c.x, y: c.y - TILE_H / 2 },
            { x: c.x + TILE_W / 2, y: c.y },
            { x: c.x, y: c.y + TILE_H / 2 },
            { x: c.x - TILE_W / 2, y: c.y },
          ],
          true,
        );
      }
    }

    // Rivers under bridges.
    const water = this.add.graphics().setDepth(-9000);
    for (const r of this.rivers) {
      water.fillStyle(this.region.water, 1);
      water.fillPoints(r.pts, true);
      water.lineStyle(4, 0xffffff, 0.35);
      water.strokePoints(r.pts, true);
    }

    // Paths and bridge rails.
    const paths = this.add.graphics().setDepth(-8000);
    for (const e of this.mission.edges) {
      const a = this.pos(e.from);
      const b = this.pos(e.to);
      if (e.type === 'bridge') {
        const len = Math.hypot(b.x - a.x, b.y - a.y);
        const nx = (-(b.y - a.y) / len) * 24;
        const ny = ((b.x - a.x) / len) * 24;
        paths.lineStyle(8, 0x6d4c41, 1);
        paths.lineBetween(a.x + nx, a.y + ny, b.x + nx, b.y + ny);
        paths.lineBetween(a.x - nx, a.y - ny, b.x - nx, b.y - ny);
      } else {
        paths.lineStyle(38, this.region.path, 1);
        paths.lineBetween(a.x, a.y, b.x, b.y);
      }
    }
    for (const n of this.mission.nodes) {
      const p = this.pos(n.id);
      paths.fillStyle(this.region.path, 1);
      paths.fillEllipse(p.x, p.y, 90, 48);
    }

    this.decorate(rng, minX, maxX, minY, maxY);
    this.drawNodes();
  }

  /** A river crosses every bridge. Computed first, so task views can keep their props out of the water. */
  computeRivers() {
    this.rivers = [];
    for (const e of this.mission.edges.filter((e) => e.type === 'bridge')) {
      const a = this.graph.node(e.from);
      const b = this.graph.node(e.to);
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const len = Math.hypot(b.x - a.x, b.y - a.y);
      const dx = (b.x - a.x) / len;
      const dy = (b.y - a.y) / len;
      const half = 1.7;
      const w = 0.75;
      const pts = [];
      const at = (i, side) => {
        const s = -half + (2 * half * i) / 12;
        const wob = Math.sin(i * 0.9) * 0.15;
        const off = side > 0 ? w + wob : -(w - wob);
        return toScreen(mx - dy * s + dx * off, my + dx * s + dy * off);
      };
      for (let i = 0; i <= 12; i++) pts.push(at(i, 1));
      for (let i = 12; i >= 0; i--) pts.push(at(i, -1));
      this.rivers.push({ mx, my, dx, dy, w, half, pts });
    }
  }

  /** True if a screen point is on dry land (not in a river). */
  isDry(p, margin = 0.35) {
    const g = toGrid(p.x, p.y);
    return !this.rivers.some((r) => {
      const along = Math.abs((g.x - r.mx) * r.dx + (g.y - r.my) * r.dy);
      const across = Math.abs(-(g.x - r.mx) * r.dy + (g.y - r.my) * r.dx);
      return along < r.w + margin && across < r.half + margin;
    });
  }

  /** Dry land and not on top of another place. */
  isFree(p, ignore = []) {
    if (!this.isDry(p)) return false;
    return this.mission.nodes.every((n) => {
      if (ignore.includes(n.id)) return true;
      const q = this.pos(n.id);
      if (Math.hypot(q.x - p.x, q.y - p.y) <= 80) return false;
      // A station also has a guard and a sign to its right.
      if (n.type === 'station' && Math.hypot(q.x + 100 - p.x, q.y - 40 - p.y) <= 150) return false;
      return true;
    });
  }

  /** Random decoration that keeps clear of paths, nodes and rivers. */
  decorate(rng, minX, maxX, minY, maxY) {
    const segDist = (px, py, a, b) => {
      const vx = b.x - a.x;
      const vy = b.y - a.y;
      const t = Math.max(0, Math.min(1, ((px - a.x) * vx + (py - a.y) * vy) / (vx * vx + vy * vy)));
      return Math.hypot(px - a.x - t * vx, py - a.y - t * vy);
    };
    let placed = 0;
    for (let tries = 0; tries < 900 && placed < 90; tries++) {
      const x = rng.range(minX + 1, maxX - 1);
      const y = rng.range(minY + 1, maxY - 1);
      const deco = rng.pick(this.region.decorations);
      // Tall things must not hide places that lie behind them on screen.
      const clear = deco.kind === 'tree' ? 1.6 : 0.9;
      const nearEdge = this.mission.edges.some((e) => segDist(x, y, this.graph.node(e.from), this.graph.node(e.to)) < clear);
      const nearNode = this.mission.nodes.some((n) => Math.hypot(n.x - x, n.y - y) < clear + 0.8);
      const inRiver = !this.isDry(toScreen(x, y), 0.4);
      const p = toScreen(x, y);
      const reserved = [...this.views.values()].some((v) => v.reservedSpots().some((r) => Math.hypot(r.x - p.x, r.y - p.y) < 90));
      if (nearEdge || nearNode || inRiver || reserved) continue;
      placed++;
      const color = rng.pick(deco.colors);
      const g = this.add.graphics({ x: p.x, y: p.y }).setDepth(p.y);
      if (deco.kind === 'flower') {
        g.fillStyle(0x558b2f, 1);
        g.fillRect(-1, -14, 2, 14);
        g.fillStyle(color, 1);
        for (let i = 0; i < 5; i++) g.fillCircle(Math.cos(i * 1.256) * 5, -16 + Math.sin(i * 1.256) * 5, 4);
        g.fillStyle(0xffeb3b, 1);
        g.fillCircle(0, -16, 3);
      } else if (deco.kind === 'bush') {
        g.fillStyle(color, 1);
        g.fillCircle(-12, -14, 14);
        g.fillCircle(12, -14, 14);
        g.fillCircle(0, -24, 16);
      } else if (deco.kind === 'tree') {
        g.fillStyle(0x6d4c41, 1);
        g.fillRect(-5, -30, 10, 30);
        g.fillStyle(color, 1);
        g.fillTriangle(-32, -26, 32, -26, 0, -96);
        g.fillTriangle(-26, -56, 26, -56, 0, -116);
      } else if (deco.kind === 'mushroom') {
        g.fillStyle(0xfff8e1, 1);
        g.fillRect(-4, -12, 8, 12);
        g.fillStyle(color, 1);
        g.fillEllipse(0, -14, 26, 14);
        g.fillStyle(0xffffff, 1);
        g.fillCircle(-5, -16, 2);
        g.fillCircle(5, -15, 2);
      }
    }
  }

  drawNodes() {
    for (const n of this.mission.nodes) {
      const p = this.pos(n.id);
      if (n.type === 'start') {
        const g = this.add.graphics({ x: p.x, y: p.y }).setDepth(p.y - 50);
        g.fillStyle(0xffe082, 1);
        g.fillEllipse(0, 0, 80, 36);
        g.fillStyle(0xffca28, 1);
        for (let i = 0; i < 9; i++) g.fillRect(-34 + i * 8, -6 + (i % 3) * 3, 14, 3);
      } else if (n.type === 'goal') {
        this.parents = [
          drawSheep(this, p.x - 34, p.y - 6, { scale: 1.35 }).setDepth(p.y - 6),
          drawSheep(this, p.x + 34, p.y + 8, { scale: 1.25, wool: 0xfafafa }).setDepth(p.y + 8),
        ];
        this.parents[1].scaleX *= -1;
        this.parents.forEach((s, i) =>
          this.tweens.add({ targets: s, y: s.y - 6, duration: 900 + i * 200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' }),
        );
      } else if (n.type === 'source') {
        drawSource(this, p.x, p.y, this.region.source).setDepth(p.y);
      } else if (n.type === 'crossing') {
        const dirs = this.graph.edgesOf(n.id).slice(0, 3).map((e, i) => {
          const o = this.pos(this.graph.other(e, n.id));
          return { dx: o.x - p.x, dy: o.y - p.y, color: [0x42a5f5, 0xffa726, 0xab47bc][i] };
        });
        drawSignpost(this, p.x + 30, p.y - 10, dirs).setDepth(p.y - 10);
      } else if (n.type === 'junction') {
        const g = this.add.graphics({ x: p.x, y: p.y }).setDepth(p.y - 50);
        g.fillStyle(0xbdbdbd, 1);
        g.fillCircle(-26, 8, 7);
        g.fillCircle(28, -4, 6);
      }
      // Big invisible tap target for every place.
      const zone = this.add.zone(p.x, p.y - 20, 130, 130).setDepth(p.y - 100);
      zone.setInteractive({ hitArea: new Phaser.Geom.Circle(65, 65, 65), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true });
      zone.on('pointerdown', () => this.onPlaceTap(n.id));
    }
  }

  createTaskViews() {
    this.views = new Map();
    for (const task of Object.values(this.mission.tasks)) {
      const node = this.mission.nodes.find((n) => n.taskId === task.id);
      const edge = this.mission.edges.find((e) => e.taskId === task.id);
      const View = getTaskType(task.type).View;
      const view = new View(this, {
        task,
        node,
        edge,
        mission: this.mission,
        region: this.region,
        pos: (id) => this.pos(id),
        isFree: (p, ignore = []) => this.isFree(p, ignore),
        piko: this.pikoApi(),
        progress: this.mission.state.progress[task.id],
        onActivity: () => {
          this.idle = 0;
          this.ladder?.activity();
        },
        onMistake: () => this.ladder?.mistake(),
        onProgress: (p) => {
          this.mission.state.progress[task.id] = p;
          this.save();
        },
        onSolved: (result) => this.onTaskSolved(task, result),
      });
      if (this.solved.has(task.id)) view.showSolved();
      this.views.set(task.id, view);
    }
  }

  // ---------- Piko ----------

  createPiko() {
    const p = this.pos(this.pikoAt);
    this.piko = drawSheep(this, p.x, p.y + 4, { scale: 0.95 }).setDepth(p.y + 4);
  }

  pikoApi() {
    return {
      say: (key) => {
        speak(key);
        this.tweens.add({ targets: this.piko, y: this.piko.y - 14, duration: 140, yoyo: true });
      },
    };
  }

  // ---------- movement ----------

  onPlaceTap(id) {
    if (this.finished) return;
    sfx.tap();
    if (id === this.pikoAt && !this.walking) {
      this.arrive(null);
      return;
    }
    this.target = id;
    if (!this.walking) this.step();
  }

  step() {
    if (this.pikoAt === this.target || !this.target) {
      this.walking = false;
      this.target = null;
      this.arrive(null);
      return;
    }
    const path = this.graph.findPath(this.pikoAt, this.target, { solved: this.solved });
    const { walk, blockedBy } = this.graph.walkable(path, this.solved);
    if (walk.length < 2) {
      this.walking = false;
      this.arrive(blockedBy);
      return;
    }
    const next = walk[1];
    if (this.activeView && !this.activeView.zone().includes(next)) this.deactivateTask();
    this.walking = true;
    const from = this.pos(this.pikoAt);
    const to = this.pos(next);
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const facing = to.x >= from.x ? 1 : -1;
    this.piko.scaleX = Math.abs(this.piko.scaleX) * facing;
    const body = this.piko.body;
    this.tweens.add({ targets: body, y: -6, duration: 140, yoyo: true, repeat: Math.max(1, Math.round(dist / WALK_SPEED / 280)) });
    sfx.step();
    this.tweens.add({
      targets: this.piko,
      x: to.x,
      y: to.y + 4,
      duration: dist / WALK_SPEED,
      onUpdate: () => this.piko.setDepth(this.piko.y),
      onComplete: () => {
        body.y = 0;
        this.pikoAt = next;
        this.mission.state.pikoAt = next;
        this.save();
        if (next === this.mission.goal) {
          this.finish();
          return;
        }
        // Stop at an unsolved station on the way, so its task gets attention.
        const station = this.unsolvedStationAt(next);
        if (station && !station.zone().includes(this.target) && !this.isZoneOfActive(next)) {
          this.walking = false;
          this.arrive(null);
          return;
        }
        this.step();
      },
    });
  }

  isZoneOfActive(id) {
    return this.activeView && this.activeView.zone().includes(id);
  }

  unsolvedStationAt(id) {
    for (const [taskId, view] of this.views) {
      if (this.solved.has(taskId) || !view.ctx.node) continue;
      if (view.ctx.node.id === id) return view;
    }
    return null;
  }

  /** Piko stopped. Activate the task here, or the one blocking the way. */
  arrive(blockedBy) {
    if (this.finished) return;
    if (this.pikoAt === this.mission.goal) {
      this.finish();
      return;
    }
    let view = null;
    for (const [taskId, v] of this.views) {
      if (!this.solved.has(taskId) && v.ctx.node && v.zone().includes(this.pikoAt)) view = v;
    }
    if (!view && blockedBy?.taskId && !this.solved.has(blockedBy.taskId)) view = this.views.get(blockedBy.taskId);
    if (!view && blockedBy) {
      const gate = blockedBy.requires.find((t) => !this.solved.has(t));
      if (gate) view = this.views.get(gate);
    }
    if (view) this.activateTask(view);
  }

  // ---------- tasks and help ----------

  activateTask(view) {
    if (this.activeView === view) {
      view.help(HELP.HINT);
      return;
    }
    if (this.activeView) this.deactivateTask();
    this.activeView = view;
    this.maxHelp = 0;
    this.ladder = new HelpLadder({
      onLevel: (level) => {
        this.maxHelp = Math.max(this.maxHelp, level);
        if (level < HELP.AVOID) view.help(level);
        else this.suggestDetour(view);
      },
    });
    view.activate(this.pikoAt);
  }

  deactivateTask() {
    const view = this.activeView;
    if (!view) return;
    if (!view.solved && this.maxHelp >= HELP.SIMPLIFY) {
      recordTask(app.learner, app.skills, { skill: view.task.skill, taskType: view.task.type, difficulty: view.task.difficulty, solved: false, mistakes: view.mistakes, maxHelp: this.maxHelp });
      app.saveLearner();
    }
    view.deactivate();
    this.activeView = null;
    this.ladder = null;
  }

  /** Help level 4: another route exists, so Piko suggests it. The task comes back later, easier. */
  suggestDetour(view) {
    const alt = this.graph.findPath(this.pikoAt, this.mission.goal, { solved: this.solved, avoidTask: view.task.id });
    if (!alt || alt.length < 2) {
      view.help(HELP.DEMONSTRATE);
      return;
    }
    const p = this.pos(alt[1]);
    ring(this, p.x, p.y, { color: 0xffffff, repeat: 3 });
    this.pikoApi().say('piko.thisWay');
    this.piko.scaleX = Math.abs(this.piko.scaleX) * (p.x >= this.piko.x ? 1 : -1);
  }

  onTaskSolved(task, { mistakes }) {
    this.solved.add(task.id);
    this.mission.state.solved = [...this.solved];
    recordTask(app.learner, app.skills, { skill: task.skill, taskType: task.type, difficulty: task.difficulty, solved: true, mistakes, maxHelp: this.maxHelp ?? 0 });
    app.saveLearner();
    this.save();
    this.activeView = null;
    this.ladder = null;
    this.pikoApi().say('piko.yay');
    // Continue to where the child wanted to go.
    if (this.target && this.target !== this.pikoAt) this.time.delayedCall(700, () => !this.walking && this.step());
  }

  // ---------- end of the round ----------

  finish() {
    if (this.finished) return;
    this.finished = true;
    this.walking = false;
    if (this.activeView) this.deactivateTask();
    completeMission(app.learner);
    app.saveLearner();
    app.clearMission();
    sfx.fanfare();
    speak(['piko.parents', 'piko.yay']);
    const g = this.pos(this.mission.goal);
    this.finishFocus = { x: g.x, y: g.y - 50, zoom: 2 };
    [...this.parents, this.piko].forEach((s, i) => this.tweens.add({ targets: s, y: s.y - 30, duration: 220, delay: i * 90, yoyo: true, repeat: 5 }));
    for (let i = 0; i < 9; i++) {
      const h = heart(this, g.x + (i - 4) * 22, g.y - 90).setDepth(9999);
      this.tweens.add({ targets: h, y: h.y - 120 - (i % 3) * 30, alpha: 0, delay: i * 150, duration: 1400, onComplete: () => h.destroy() });
    }
    this.time.delayedCall(4500, () => this.goHome());
  }

  goHome() {
    if (!this.finished) this.save();
    if (this.activeView) {
      this.activeView.deactivate();
      this.activeView = null;
    }
    globalThis.speechSynthesis?.cancel();
    this.scene.stop('Hud');
    this.scene.start('Start');
  }

  save() {
    if (!this.finished) app.saveMission(this.mission);
  }

  // ---------- camera ----------

  /**
   * The camera stays close so everything is big enough for small fingers:
   * - walking: it follows Piko and keeps the next place on his way in view
   * - a task is active: it zooms in until the task's interactive parts fill the screen
   */
  cameraGoal() {
    const { width: W, height: H } = this.scale;
    if (this.finishFocus) return this.finishFocus;
    const v = this.activeView;
    if (v && !v.solved) {
      const b = v.focusBounds();
      const zoom = Math.max(MIN_TASK_ZOOM, Math.min(MAX_TASK_ZOOM, W / (b.w + 60), H / (b.h + 100)));
      return { x: b.x + b.w / 2, y: b.y + b.h / 2, zoom };
    }
    const p = { x: this.piko.x, y: this.piko.y - 30 };
    const route = this.graph.findPath(this.pikoAt, this.target ?? this.mission.goal, { solved: this.solved });
    const nextId = route?.[1];
    if (!nextId) return { x: p.x, y: p.y, zoom: 1.6 };
    const n = this.pos(nextId);
    const dx = Math.abs(n.x - p.x);
    const dy = Math.abs(n.y - p.y);
    const zoom = Math.max(1.0, Math.min(1.7, W / (dx + 520), H / (dy + 420)));
    return { x: p.x + (n.x - p.x) * 0.45, y: p.y + (n.y - p.y) * 0.45, zoom };
  }

  updateCamera(delta, instant = false) {
    const cam = this.cameras.main;
    const goal = this.cameraGoal();
    const k = instant ? 1 : 1 - Math.exp(-delta / CAMERA_SMOOTH_MS);
    const cx = cam.midPoint.x + (goal.x - cam.midPoint.x) * k;
    const cy = cam.midPoint.y + (goal.y - cam.midPoint.y) * k;
    cam.setZoom(cam.zoom + (goal.zoom - cam.zoom) * k);
    cam.centerOn(cx, cy);
  }

  // ---------- loop ----------

  update(_time, delta) {
    this.updateCamera(delta);
    if (this.finished || this.walking) return;
    const v = this.activeView;
    if (v) {
      if (!v.busy && !v.solved) this.ladder?.tick(delta);
      return;
    }
    // No task here: after a while, show where to go next.
    this.idle += delta;
    if (this.idle > IDLE_HINT_MS) {
      this.idle = 0;
      const path = this.graph.findPath(this.pikoAt, this.mission.goal, { solved: this.solved });
      if (path && path.length > 1) {
        const p = this.pos(path[1]);
        ring(this, p.x, p.y);
        wiggle(this, this.piko, { angle: 5 });
      }
    }
  }
}
