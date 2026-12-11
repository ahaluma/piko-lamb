import Phaser from 'phaser';
import { app } from '../app.js';
import { Graph } from '../core/graph.js';
import { RIVER } from '../core/generator.js';
import { completeMission } from '../core/learner.js';
import { createRng } from '../core/random.js';
import { speak, stopSpeech } from '../core/i18n.js';
import { introLines, END_LINES } from '../core/story.js';
import { sfx } from '../core/sfx.js';
import { ensureFullscreen } from '../view/screen.js';
import { drawHero, HERO_FACE } from '../view/hero.js';
import { Follower } from '../view/follow.js';
import { toScreen, toGrid, TILE_W, TILE_H } from '../view/iso.js';
import { drawSheep, drawSource, drawSignpost, drawGuard, drawToken, heart, ring, wiggle, pulse, tapHand } from '../view/draw.js';

const WALK_SPEED = 0.2; // px per ms
const IDLE_HINT_MS = 9000;
const ZOOM_MS = 650; // the map camera moving in on a place, and out again
const ZOOM_IN = 2.4;
const GATE_STEP = 64; // px: stand this far in front of a closed gate, and go this far through it

/**
 * The map view of a round: Piko wandered off, the child brings him back to his parents.
 * The whole map is visible, so the child sees where the parents are. The child taps the
 * next place and Piko walks there. At a gate or a broken bridge the scene view opens
 * (EncounterScene); after the task the map comes back with the way open.
 */
export class MissionScene extends Phaser.Scene {
  constructor() {
    super('Mission');
  }

  /** The child's character wears their profile picture: load it as a texture (new on every start). */
  preload() {
    if (!app.hero?.fresh) return;
    app.hero.fresh = false;
    if (this.textures.exists(HERO_FACE)) this.textures.remove(HERO_FACE);
    if (app.hero.face) this.load.image(HERO_FACE, app.hero.face);
  }

  create() {
    this.mission = app.newMission();
    this.graph = new Graph(this.mission);
    this.solved = new Set(this.mission.state.solved);
    this.region = app.regions[this.mission.regionId];
    this.pikoAt = this.mission.state.pikoAt;
    this.target = null;
    this.walking = false;
    this.inEncounter = false;
    this.idle = 0;
    this.finished = false;
    this.homeRun = false; // the scene object is reused for the next round
    this.wantBridge = null; // a bridge the child tapped (or a place next to it)
    this.crossed = null; // a bridge they already crossed in the scene

    // The camera is kept when the scene starts again (next round): clear the fade and zoom.
    this.cameras.main.resetFX();
    this.cameras.main.fadeIn(450, 255, 255, 255);

    this.computeRivers();
    this.drawWorld();
    this.createMarkers();
    this.createPiko();
    this.fitCamera();
    // Turning the device (or resizing the window) changes the game size: fit the whole map again.
    const onResize = () => this.fitCamera();
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));

    this.input.on('pointerdown', () => (this.idle = 0));
    // If the child left fullscreen (for example with a system gesture), the next tap brings it back.
    this.input.on('pointerup', () => {
      ensureFullscreen();
    });

    this.scene.launch('Hud');
    this.scene.bringToTop('Hud');
    this.time.delayedCall(500, () => this.arrive(null));
    this.time.delayedCall(1200, () => this.intro());
  }

  // ---------- intro ----------

  /**
   * Start of a round, in few words (see core/story.js): the story and the controls only in the
   * first rounds of a child, later one short line. The
   * pictures show the rest: Piko looks around, the parents glow, a hand shows where to tap.
   * A tap ends the intro.
   */
  intro() {
    if (this.finished || this.inEncounter || this.walking) return;
    const next = this.nextPlace();
    const lines = introLines({ missionsCompleted: app.learner.missionsCompleted });
    const steps = lines.map((key) => {
      if (key === 'intro.lost') return (done) => this.introLost(done);
      if (key === 'intro.tap') return (done) => this.introTap(key, done, next);
      return (done) => this.introParents(key, done);
    });
    if (!lines.length) steps.push((done) => this.introParents(null, done));
    steps.push((done) => {
      this.idle = 0; // the idle hint starts counting after the intro
      done();
    });
    this.stopIntro = this.sequence(steps);
  }

  /**
   * Runs spoken steps one after another. Each step gets a callback for when its speech has
   * ended; after at most 7 s the next step starts anyway (some devices have no voice).
   * Returns a function that stops the remaining steps.
   */
  sequence(steps, { gap = 400 } = {}) {
    let stopped = false;
    const run = (i) => {
      if (stopped || i >= steps.length) return;
      let done = false;
      const next = () => {
        if (done || stopped) return;
        done = true;
        fallback.remove();
        this.time.delayedCall(gap, () => run(i + 1));
      };
      const fallback = this.time.delayedCall(7000, next);
      steps[i](next);
    };
    run(0);
    return () => (stopped = true);
  }

  introLost(onEnd) {
    speak('intro.lost', { onEnd });
    // Piko looks left and right.
    const s = Math.abs(this.piko.scaleX);
    this.tweens.add({ targets: this.piko, scaleX: { from: s, to: -s }, duration: 160, yoyo: true, repeat: 2, hold: 350, onComplete: () => (this.piko.scaleX = s) });
    wiggle(this, this.piko, { angle: 6, repeat: 3 });
  }

  introParents(key, onEnd) {
    if (key) speak(key, { onEnd });
    else this.time.delayedCall(1200, onEnd);
    const g = this.pos(this.mission.goal);
    ring(this, g.x, g.y, { color: 0xffffff, repeat: 3 });
    this.parents.forEach((p) => pulse(this, p, { scale: 1.12, repeat: 2 }));
    this.time.delayedCall(400, () => heart(this, g.x, g.y - 90).setDepth(9000));
  }

  introTap(key, onEnd, next) {
    if (key) speak(key, { onEnd });
    else onEnd();
    if (next) tapHand(this, next.x, next.y, { taps: key ? 3 : 2 });
  }

  /** Screen position of the next place on the way to the goal. */
  nextPlace() {
    const path = this.graph.findPath(this.pikoAt, this.mission.goal, { solved: this.solved });
    return path && path.length > 1 ? this.pos(path[1]) : null;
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

  /** A river crosses every bridge. */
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
      const { half, width: w } = RIVER; // same size the generator keeps clear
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
      const nearStation = this.mission.nodes.some((n) => n.type === 'station' && Math.hypot(this.pos(n.id).x + 50 - p.x, this.pos(n.id).y - p.y) < 110);
      if (nearEdge || nearNode || inRiver || nearStation) continue;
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

  /** Map markers for tasks: a closed gate with its guard, or a bridge with missing planks. */
  createMarkers() {
    this.markers = new Map();
    for (const task of Object.values(this.mission.tasks)) {
      const node = this.mission.nodes.find((n) => n.taskId === task.id);
      const edge = this.mission.edges.find((e) => e.taskId === task.id);
      if (node) this.markers.set(task.id, this.gateMarker(node));
      else if (edge) this.markers.set(task.id, this.bridgeMarker(edge, task));
      if (this.solved.has(task.id)) this.markers.get(task.id).open(false);
    }
  }

  gateMarker(node) {
    const p = this.pos(node.id);
    const c = this.add.container(p.x, p.y).setDepth(p.y - 2);
    const g = this.add.graphics();
    g.fillStyle(0x8d6e63, 1);
    g.fillRoundedRect(-44, -70, 10, 74, 4);
    g.fillRoundedRect(34, -70, 10, 74, 4);
    const bar = this.add.graphics({ x: -39, y: -44 });
    bar.fillStyle(0xef5350, 1);
    bar.fillRoundedRect(0, -6, 80, 12, 5);
    bar.fillStyle(0xffffff, 1);
    for (let i = 0; i < 3; i++) bar.fillRect(12 + i * 24, -6, 9, 12);
    c.add([g, bar]);
    const def = this.region.guards.find((x) => x.id === node.guard) ?? this.region.guards[0];
    const guard = drawGuard(this, p.x + 66, p.y + 4, def).setScale(0.8).setDepth(p.y + 4);
    return {
      open: (animate = true) => {
        if (animate) {
          this.tweens.add({ targets: bar, angle: -80, duration: 600, ease: 'Back.easeOut' });
          this.tweens.add({ targets: guard, y: guard.y - 16, duration: 160, yoyo: true, repeat: 2 });
        } else bar.setAngle(-80);
      },
    };
  }

  bridgeMarker(edge, task) {
    const a = this.pos(edge.from);
    const b = this.pos(edge.to);
    const seq = task.params.sequence ?? [];
    const gaps = new Set(task.params.gaps ?? []);
    const tokens = task.params.tokens;
    const holes = [];
    // A seesaw bridge (no planks to fill): a tilted beam that lies level once it is solved.
    let beam = null;
    if (!task.params.sequence) {
      const len = Math.hypot(b.x - a.x, b.y - a.y) * 0.76;
      const angle = Math.atan2(b.y - a.y, b.x - a.x);
      beam = this.add.rectangle((a.x + b.x) / 2, (a.y + b.y) / 2, len, 14, 0x8d6e63).setStrokeStyle(3, 0x6d4c41).setDepth((a.y + b.y) / 2);
      beam.setRotation(angle + 0.18);
      beam.level = angle;
    }
    seq.forEach((tok, i) => {
      const t = 0.12 + (0.76 * i) / (seq.length - 1);
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      if (gaps.has(i)) {
        holes.push({ x, y, tok, mark: this.add.rectangle(x, y, 22, 22, 0x1a237e, 0.25).setStrokeStyle(2, 0xffffff, 0.8).setDepth(y) });
      } else drawToken(this, x, y, tokens[tok], 22).setDepth(y);
    });
    // The bridge keeper sits next to the bridge on the map too.
    let keeper = null;
    if (this.region.bridgeKeeper) {
      const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const nx = -(b.y - a.y) / len;
      const ny = (b.x - a.x) / len;
      const side = ny >= 0 ? 1 : -1; // in front of the bridge, so it isn't hidden
      // On the bank at the near end of the bridge (where the child arrives), beside the path.
      const kx = a.x + (b.x - a.x) * 0.1 + nx * side * 60;
      const ky = a.y + (b.y - a.y) * 0.1 + ny * side * 60;
      keeper = drawGuard(this, kx, ky, this.region.bridgeKeeper).setScale(0.6).setDepth(ky);
    }
    // The bridge itself can be tapped too.
    const zone = this.add.zone((a.x + b.x) / 2, (a.y + b.y) / 2, 110, 110).setDepth(Math.min(a.y, b.y) - 100);
    zone.setInteractive({ hitArea: new Phaser.Geom.Circle(55, 55, 55), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true });
    zone.on('pointerdown', () => this.onBridgeTap(edge));
    return {
      open: (animate = true) => {
        if (animate && keeper) this.tweens.add({ targets: keeper, y: keeper.y - 14, duration: 160, yoyo: true, repeat: 2 });
        if (beam) {
          if (animate) this.tweens.add({ targets: beam, rotation: beam.level, duration: 600, ease: 'Back.easeOut' });
          else beam.setRotation(beam.level);
        }
        holes.forEach((h, i) => {
          h.mark.destroy();
          const plank = drawToken(this, h.x, h.y, tokens[h.tok], 22).setDepth(h.y);
          if (animate) {
            plank.setScale(0);
            this.tweens.add({ targets: plank, scale: 1, duration: 300, delay: i * 120, ease: 'Back.easeOut' });
          }
        });
      },
    };
  }

  // ---------- Piko ----------

  /** The child's character stands on the place; Piko stands behind and follows it everywhere. */
  createPiko() {
    const p = this.pos(this.pikoAt);
    this.hero = drawHero(this, p.x, p.y + 4, { scale: 0.95, color: app.hero?.color }).setDepth(p.y + 4);
    this.piko = drawSheep(this, p.x, p.y + 4, { scale: 0.85 });
    const next = this.nextPlace();
    const behind = next ? { x: p.x - next.x, y: p.y - next.y } : { x: -1, y: 0.5 };
    this.follower = new Follower(this.hero, this.piko, { gap: 58, behind });
    if (next) this.hero.scaleX = Math.abs(this.hero.scaleX) * (next.x >= p.x ? 1 : -1);
  }

  pikoSay(key) {
    speak(key);
    this.tweens.add({ targets: this.piko.body, y: -14, duration: 140, yoyo: true });
  }

  // ---------- movement ----------

  onPlaceTap(id, bridgeTask = null) {
    if (this.finished || this.inEncounter || this.homeRun) return;
    this.stopIntro?.();
    sfx.tap();
    // A place at either end of a broken bridge: the bridge opens once Piko is there (rule 25).
    this.wantBridge = bridgeTask ?? this.bridgeAt(id)?.taskId ?? null;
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
    this.walking = true;
    const from = { x: this.hero.x, y: this.hero.y - 4 };
    let to = this.pos(next);
    // At a closed gate the two stop in front of it; they go through once it opens (rule 24).
    if (this.unsolvedTaskAt(next)) to = this.besideNode(next, this.pos(this.pikoAt), GATE_STEP);
    const dist = Math.hypot(to.x - from.x, to.y - from.y);
    const facing = to.x >= from.x ? 1 : -1;
    this.hero.scaleX = Math.abs(this.hero.scaleX) * facing;
    const body = this.hero.body;
    this.tweens.add({ targets: body, y: -6, duration: 140, yoyo: true, repeat: Math.max(1, Math.round(dist / WALK_SPEED / 280)) });
    sfx.step();
    this.tweens.add({
      targets: this.hero,
      x: to.x,
      y: to.y + 4,
      duration: dist / WALK_SPEED,
      onUpdate: () => this.hero.setDepth(this.hero.y),
      onComplete: () => {
        body.y = 0;
        this.pikoAt = next;
        this.mission.state.pikoAt = next;
        if (next === this.mission.goal) {
          this.finish();
          return;
        }
        if (this.startHomeRun()) return;
        // An unsolved gate on the way always opens its scene.
        if (this.unsolvedTaskAt(next)) {
          this.walking = false;
          this.arrive(null);
          return;
        }
        this.step();
      },
    });
  }

  /**
   * The last stretch: once nothing stands between the child and the parents (and at least one
   * task is solved), the rest of the way is walked by itself. Piko runs ahead, hopping, to his
   * parents; the child's character follows. Returns true when it started.
   */
  startHomeRun() {
    if (this.homeRun || this.finished || this.solved.size === 0) return false;
    const path = this.graph.freePath(this.pikoAt, this.mission.goal, this.solved);
    if (!path || path.length < 2) return false;
    this.homeRun = true;
    this.follower = null; // Piko does not follow any more, he runs ahead
    const points = path.slice(1).map((id) => this.pos(id));
    const goal = points[points.length - 1];
    points[points.length - 1] = { x: goal.x - 34, y: goal.y + 6 }; // next to the parents
    let at = { x: this.piko.x, y: this.piko.y };
    const run = (i) => {
      if (i >= points.length) return;
      const to = points[i];
      const dist = Math.hypot(to.x - at.x, to.y - at.y);
      const duration = Math.max(200, dist / (WALK_SPEED * 2.2));
      this.piko.scaleX = Math.abs(this.piko.scaleX) * (to.x >= at.x ? 1 : -1);
      this.tweens.add({ targets: this.piko.body, y: -22, duration: 150, yoyo: true, repeat: Math.max(1, Math.round(duration / 300)) });
      this.tweens.add({
        targets: this.piko,
        x: to.x,
        y: to.y,
        duration,
        onUpdate: () => this.piko.setDepth(this.piko.y + 1),
        onComplete: () => {
          at = to;
          run(i + 1);
        },
      });
    };
    run(0);
    this.target = this.mission.goal;
    this.walking = false;
    this.time.delayedCall(250, () => this.step());
    return true;
  }

  /** An unsolved bridge (a task on an edge) that starts or ends at this place, or null. */
  bridgeAt(nodeId) {
    return this.mission.edges.find((e) => e.taskId && !this.solved.has(e.taskId) && (e.from === nodeId || e.to === nodeId)) ?? null;
  }

  /** A tap on the bridge itself: go to the nearer end, and the bridge opens there. */
  onBridgeTap(edge) {
    if (this.finished || this.inEncounter || this.homeRun || this.solved.has(edge.taskId)) return;
    // Steps to an end over open ways only (the broken bridge itself is not open).
    const steps = (id) => {
      const path = this.graph.findPath(this.pikoAt, id, { solved: this.solved });
      const open = path && this.graph.walkable(path, this.solved).walk.length === path.length;
      return open ? path.length : Infinity;
    };
    const end = steps(edge.from) <= steps(edge.to) ? edge.from : edge.to;
    this.onPlaceTap(end, edge.taskId);
  }

  unsolvedTaskAt(nodeId) {
    const node = this.graph.node(nodeId);
    return node.taskId && !this.solved.has(node.taskId) ? node.taskId : null;
  }

  /** Piko stopped. If a gate is here, or a task blocks the way, the scene view opens. */
  arrive(blockedBy) {
    if (this.finished) return;
    if (this.pikoAt === this.mission.goal) {
      this.finish();
      return;
    }
    let taskId = this.unsolvedTaskAt(this.pikoAt);
    if (!taskId && blockedBy) taskId = blockedBy.requires.find((t) => !this.solved.has(t)) ?? null;
    // The child tapped a place next to a broken bridge (or the bridge): open it from this side too.
    if (!taskId && this.wantBridge && this.bridgeAt(this.pikoAt)?.taskId === this.wantBridge) taskId = this.wantBridge;
    if (taskId) this.openEncounter(taskId);
  }

  // ---------- scene view ----------

  openEncounter(taskId) {
    if (this.inEncounter) return;
    this.inEncounter = true;
    this.wantBridge = null;
    const task = this.mission.tasks[taskId];
    const node = this.mission.nodes.find((n) => n.taskId === taskId);
    const edge = this.mission.edges.find((e) => e.taskId === taskId);
    // A little "something is here" moment on the map, then the scene opens.
    this.tweens.add({ targets: this.piko.body, y: -14, duration: 140, yoyo: true }); // a little hop instead of a word
    // The map camera moves in on the place, then the picture goes dark and the scene opens.
    const cam = this.cameras.main;
    const focus = this.taskFocus(taskId);
    cam.pan(focus.x, focus.y, ZOOM_MS, 'Sine.easeInOut');
    cam.zoomTo(cam.zoom * ZOOM_IN, ZOOM_MS, 'Sine.easeIn');
    this.time.delayedCall(ZOOM_MS - 250, () => cam.fadeOut(250, 38, 50, 56));
    cam.once('camerafadeoutcomplete', () => {
      this.scene.sleep();
      this.scene.launch('Encounter', {
        task,
        node,
        edge,
        region: this.region,
        progress: this.mission.state.progress[taskId],
        hasDetour: !!this.detourAround(taskId),
        onProgress: (p) => {
          this.mission.state.progress[taskId] = p;
        },
        onClose: (result) => this.closeEncounter(taskId, result),
      });
      this.scene.bringToTop('Hud');
    });
  }

  /** The middle of a task's place on the map: the gate, or the middle of the bridge. */
  taskFocus(taskId) {
    const node = this.mission.nodes.find((n) => n.taskId === taskId);
    if (node) return this.pos(node.id);
    const e = this.mission.edges.find((x) => x.taskId === taskId);
    const a = this.pos(e.from);
    const b = this.pos(e.to);
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  }

  closeEncounter(taskId, { solved }) {
    this.scene.stop('Encounter');
    this.scene.wake();
    this.inEncounter = false;
    // Back on the map close to the place, then the camera moves out to the whole map again.
    const cam = this.cameras.main;
    const focus = this.taskFocus(taskId);
    const base = this.baseView;
    cam.setZoom(base.zoom * ZOOM_IN);
    cam.centerOn(focus.x, focus.y);
    cam.fadeIn(300, 38, 50, 56);
    this.time.delayedCall(250, () => {
      cam.pan(base.x, base.y, ZOOM_MS + 150, 'Sine.easeInOut');
      cam.zoomTo(base.zoom, ZOOM_MS + 150, 'Sine.easeOut');
    });
    if (solved) {
      this.solved.add(taskId);
      this.mission.state.solved = [...this.solved];
      this.time.delayedCall(450, () => {
        this.markers.get(taskId)?.open(true);
        sfx.chime();
      });
      // A bridge: they already crossed it in the scene, so the map shows them on the far bank.
      this.landAcross(taskId);
      // Through the opened gate, then on to where the child wanted to go.
      this.time.delayedCall(1200, () =>
        this.passThrough(taskId, () => {
          if (this.startHomeRun()) return;
          if (this.target && this.target !== this.pikoAt) this.step();
        }),
      );
    } else {
      // The child chose another way (help level 4): show where it starts.
      this.target = null;
      const alt = this.detourAround(taskId);
      if (alt) this.time.delayedCall(500, () => {
        const p = this.pos(alt);
        ring(this, p.x, p.y, { color: 0xffffff, repeat: 3 });
        this.pikoSay('piko.thisWay');
      });
    }
  }

  /** A point `d` pixels from node `id`, on the line towards the point `toward`. */
  besideNode(id, toward, d) {
    const p = this.pos(id);
    const dx = toward.x - p.x;
    const dy = toward.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    return { x: p.x + (dx / len) * d, y: p.y + (dy / len) * d };
  }

  /**
   * Rule 24: once a task is solved, the child and Piko go through. At a gate they walk through it
   * to its far side (towards where they are heading); at a bridge they cross to the other bank.
   */
  passThrough(taskId, done) {
    const node = this.mission.nodes.find((n) => n.taskId === taskId);
    const edge = this.mission.edges.find((e) => e.taskId === taskId);
    let to = null;
    let reach = null; // the node reached when crossing a bridge
    if (node && node.id === this.pikoAt) {
      const path = this.graph.findPath(this.pikoAt, this.target ?? this.mission.goal, { solved: this.solved });
      const next = path && path.length > 1 ? path[1] : null;
      if (next) to = this.besideNode(this.pikoAt, this.pos(next), GATE_STEP);
      else to = this.pos(this.pikoAt);
    } else if (edge && this.crossed === taskId) {
      // Already on the far bank (landAcross).
      this.crossed = null;
      if (this.pikoAt === this.mission.goal) return this.finish();
      return done();
    } else if (edge && (edge.from === this.pikoAt || edge.to === this.pikoAt)) {
      reach = edge.from === this.pikoAt ? edge.to : edge.from;
      to = this.pos(reach);
    }
    if (!to) return done();
    this.walking = true;
    const dist = Math.hypot(to.x - this.hero.x, to.y + 4 - this.hero.y);
    this.hero.scaleX = Math.abs(this.hero.scaleX) * (to.x >= this.hero.x ? 1 : -1);
    const body = this.hero.body;
    this.tweens.add({ targets: body, y: -6, duration: 140, yoyo: true, repeat: Math.max(1, Math.round(dist / WALK_SPEED / 280)) });
    this.tweens.add({
      targets: this.hero,
      x: to.x,
      y: to.y + 4,
      duration: Math.max(200, dist / WALK_SPEED),
      onUpdate: () => this.hero.setDepth(this.hero.y),
      onComplete: () => {
        body.y = 0;
        this.walking = false;
        if (reach) {
          this.pikoAt = reach;
          this.mission.state.pikoAt = reach;
          if (reach === this.mission.goal) return this.finish();
          if (this.target === reach) this.target = null;
        }
        done();
      },
    });
  }

  /**
   * After a mended bridge the child and Piko are already on the other bank, as in the scene:
   * the map does not show them in front of the bridge again.
   */
  landAcross(taskId) {
    const edge = this.mission.edges.find((e) => e.taskId === taskId);
    if (!edge || (edge.from !== this.pikoAt && edge.to !== this.pikoAt)) return;
    const near = this.pos(this.pikoAt);
    const reach = edge.from === this.pikoAt ? edge.to : edge.from;
    const far = this.pos(reach);
    this.hero.setPosition(far.x, far.y + 4).setDepth(far.y + 4);
    this.hero.scaleX = Math.abs(this.hero.scaleX) * (far.x >= near.x ? 1 : -1);
    // Piko stands right behind, on the side of the bridge they came over.
    this.follower.reset({ x: near.x - far.x, y: near.y - far.y });
    this.pikoAt = reach;
    this.mission.state.pikoAt = reach;
    this.crossed = taskId;
    if (this.target === reach) this.target = null;
  }

  /** First node of a route to the goal that does not need this task, or null. */
  detourAround(taskId) {
    const alt = this.graph.findPath(this.pikoAt, this.mission.goal, { solved: this.solved, avoidTask: taskId });
    return alt && alt.length > 1 ? alt[1] : null;
  }

  // ---------- end of the round ----------

  /** Piko is home: joy, the parents and Piko say thank you, everybody waves goodbye. */
  finish() {
    if (this.finished) return;
    this.finished = true;
    this.walking = false;
    this.stopIntro?.();
    completeMission(app.learner);
    app.saveLearner();
    this.mission.state.done = true;
    app.clearMission();
    sfx.fanfare();
    const g = this.pos(this.mission.goal);
    this.cameras.main.pan(g.x, g.y - 50, 900, 'Sine.easeInOut');
    this.cameras.main.zoomTo(Math.min(2, this.cameras.main.zoom * 2), 900, 'Sine.easeInOut');
    const family = [...this.parents, this.piko, this.hero];
    const jump = (targets, repeat = 3) =>
      targets.forEach((t, i) => this.tweens.add({ targets: t.body, y: -30, duration: 220, delay: i * 90, yoyo: true, repeat }));
    const hearts = (n = 9) => {
      for (let i = 0; i < n; i++) {
        const h = heart(this, g.x + (i - (n - 1) / 2) * 22, g.y - 90).setDepth(9999);
        this.tweens.add({ targets: h, y: h.y - 120 - (i % 3) * 30, alpha: 0, delay: i * 150, duration: 1400, onComplete: () => h.destroy() });
      }
    };
    // Reunited: everybody hops for joy, hearts fly, and the parents only say thank you.
    this.sequence(
      [
        (done) => {
          jump(family, 5);
          hearts();
          this.time.delayedCall(1600, done);
        },
        (done) => {
          speak(END_LINES, { onEnd: done });
          this.parents.forEach((p) => pulse(this, p, { scale: 1.1, repeat: 2 }));
          jump([this.piko, this.hero], 3);
          hearts(5);
        },
        (done) => {
          family.forEach((t, i) => this.tweens.add({ targets: t, angle: { from: -10, to: 10 }, duration: 260, delay: i * 80, yoyo: true, repeat: 3, onComplete: () => (t.angle = 0) }));
          jump(family, 2);
          this.time.delayedCall(1800, done);
        },
        () => {
          // The daily limit is only checked here, at the end of a round: Piko gets sleepy.
          // Otherwise the map stays, and a big "next" button starts a new round.
          if (app.timeUp()) return this.sleepyEnd();
          // The whole map again, with the family at home, and the button.
          const v = this.baseView;
          this.cameras.main.pan(v.x, v.y, 800, 'Sine.easeInOut');
          this.cameras.main.zoomTo(v.zoom, 800, 'Sine.easeInOut');
          this.time.delayedCall(800, () => this.scene.get('Hud').showNext(() => this.nextRound()));
        },
      ],
      { gap: 200 },
    );
  }

  /** A new round on a new map, without going back to the start page. */
  nextRound() {
    stopSpeech();
    this.cameras.main.fadeOut(450, 255, 255, 255);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.restart());
  }

  goHome() {
    if (this.scene.isActive('Encounter')) this.scene.stop('Encounter');
    stopSpeech();
    app.onExit();
  }

  // ---------- camera ----------

  /** The whole map is visible, so the child always sees where the parents are. */
  fitCamera() {
    const pts = this.mission.nodes.map((n) => this.pos(n.id));
    const minX = Math.min(...pts.map((p) => p.x)) - 90;
    const maxX = Math.max(...pts.map((p) => p.x)) + 110;
    const minY = Math.min(...pts.map((p) => p.y)) - 170;
    const maxY = Math.max(...pts.map((p) => p.y)) + 70;
    const { width: W, height: H } = this.scale;
    const cam = this.cameras.main;
    this.baseView = { zoom: Math.min(1.4, W / (maxX - minX + 60), H / (maxY - minY + 60)), x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    cam.setZoom(this.baseView.zoom);
    cam.centerOn(this.baseView.x, this.baseView.y);
  }

  // ---------- loop ----------

  /** At the end of a round the daily play time is used up: Piko gets sleepy and the game ends. */
  sleepyEnd() {
    this.finished = true;
    this.stopIntro?.();
    this.target = null;
    this.pikoSay('piko.sleepy');
    this.tweens.add({ targets: this.piko, scaleY: this.piko.scaleY * 0.8, duration: 600, yoyo: true, repeat: 1 });
    const z = this.add.text(this.piko.x + 20, this.piko.y - 70, 'z z z', { fontFamily: 'sans-serif', fontSize: '28px', color: '#ffffff', stroke: '#5c6bc0', strokeThickness: 5 }).setDepth(9999);
    this.tweens.add({ targets: z, y: z.y - 40, alpha: 0.3, duration: 1500, yoyo: true, repeat: 1 });
    this.time.delayedCall(4500, () => this.goHome());
  }

  update(_time, delta) {
    this.follower?.update(delta);
    // The daily limit is not checked during a round, only at its end (see finish()).
    if (this.finished || this.walking || this.inEncounter) return;
    // After a while without a tap, show where to go next.
    this.idle += delta;
    if (this.idle > IDLE_HINT_MS) {
      this.idle = 0;
      const path = this.graph.findPath(this.pikoAt, this.mission.goal, { solved: this.solved });
      if (path && path.length > 1) {
        const p = this.pos(path[1]);
        ring(this, p.x, p.y);
        wiggle(this, this.hero, { angle: 5 });
      }
    }
  }
}
