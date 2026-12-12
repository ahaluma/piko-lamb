import Phaser from 'phaser';
import { app } from '../app.js';
import { director } from '../game.js';
import { Round } from '../core/round.js';
import { createRng } from '../core/random.js';
import { speak } from '../core/i18n.js';
import { sfx } from '../core/sfx.js';
import { introLines, END_LINES, TUTORIAL_ROUNDS } from '../core/story.js';
import { placeOf, wayPoints, routePoints, lengthOf, pointAt, riverOf, frameOf, viewOf, clearance } from '../core/maplayout.js';
import * as paint from '../view/paint.js';
import { shirtColor } from '../view/face.js';
import { makeTextures, FINE } from '../view/svg.js';
import { planksTextures } from '../view/planksart.js';
import { doorTextures } from '../view/doorart.js';
import { slideTextures } from '../view/slideart.js';

const WALK = 300; // pixels per second on the map
const RUN = 430;
const FOLLOW = 78; // how far Piko stays behind (or runs ahead on the way home)
const MARGIN_X = 500; // how far the scenery reaches beyond the network
const MARGIN_Y = 300;
// Things that stand are drawn back to front by their y, which can be far below zero.
const GROUND = -1e6;
const TAP = 96; // tap radius of a place, in world pixels

/** The obstacles that have a close-up: its scene, and the pictures its task needs besides the shared ones. */
const CLOSE_UPS = {
  door: { scene: 'Door', pictures: () => ({}) },
  planks: { scene: 'Planks', pictures: (task) => planksTextures(task.params) },
};

/**
 * The map: the whole round at a glance. It shows the ways, the villages with their doors (lamp
 * red: closed, green: open), the bridges (broken or whole) and home, and nothing of the tasks.
 * The child taps where to go; the figure walks there and Piko follows.
 *
 * The scene draws and animates; what is allowed and what comes next is asked from the round
 * (core/round.js), and everything that plays in a row goes through the director.
 */
export class MapScene extends Phaser.Scene {
  constructor() {
    super('Map');
  }

  /** `seed` picks the round (the play tests ask for one with a certain bridge); without it every round is new. */
  init(data) {
    this.seed = data?.seed;
  }

  create() {
    this.mission = app.newMission(this.seed);
    this.round = new Round(this.mission);
    this.byId = Object.fromEntries(this.mission.nodes.map((n) => [n.id, n]));
    this.markers = {}; // task id -> the thing on the map that shows open or closed
    this.signs = []; // glow and hand of the greeting
    this.standIns = new Set(); // results of obstacles that opened by themselves: not for the learner model
    this.drawWorld();
    this.placeFigures();
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);
    this.closing = false;
    this.events.once('shutdown', () => {
      this.closing = true; // steps that are cut off now must not touch the scene any more
      this.scale.off('resize', this.fitCamera, this);
      director.clear();
    });
    this.input.on('pointerdown', (pointer) => this.tap(pointer.worldX, pointer.worldY));
    this.greet();
  }

  // ---------- drawing ----------

  drawWorld() {
    const m = this.mission;
    const frame = frameOf(m);
    // The meadow reaches far beyond the frame, so every screen shape is filled.
    const ground = this.add.graphics().setDepth(GROUND);
    ground.fillGradientStyle(0xb4e283, 0xb4e283, 0x6fc25a, 0x6fc25a, 1);
    ground.fillRect(frame.x - 3000, frame.y - 3000, frame.width + 6000, frame.height + 6000);
    const rng = createRng(m.seed + 1);
    // Everything flat on the ground is drawn once and then kept as one picture.
    const flat = this.add.graphics().setDepth(GROUND + 1);
    for (let i = 0; i < 9; i++) {
      flat.fillStyle(i % 2 ? 0xc6ec98 : 0x5fb552, i % 2 ? 0.4 : 0.22);
      flat.fillEllipse(rng.range(frame.x, frame.x + frame.width), rng.range(frame.y, frame.y + frame.height), rng.range(420, 700), rng.range(180, 300), 40);
    }
    const bridges = m.edges.filter((e) => e.type === 'bridge');
    for (const e of bridges) {
      const r = riverOf(m, e);
      // The pond lies at the end that points away from the detour (the detour goes round the other).
      paint.river(flat, r.from, r.to, r.width);
    }
    this.ways = m.edges.map((e) => wayPoints(m, e));
    m.edges.forEach((e, i) => {
      const points = this.ways[i];
      if (e.type !== 'bridge') return paint.road(flat, points);
      // On a bridge the sand stops at the banks.
      const r = riverOf(m, e);
      const gap = r.width / 2 + 34;
      paint.road(flat, points.filter((p) => Math.hypot(p.x - r.x, p.y - r.y) > gap && Math.hypot(p.x - points[0].x, p.y - points[0].y) < Math.hypot(r.x - points[0].x, r.y - points[0].y)));
      paint.road(flat, points.filter((p) => Math.hypot(p.x - r.x, p.y - r.y) > gap && Math.hypot(p.x - points[0].x, p.y - points[0].y) > Math.hypot(r.x - points[0].x, r.y - points[0].y)));
    });
    for (const n of m.nodes) if (['start', 'crossing', 'junction'].includes(n.type)) paint.plaza(flat, n.x * 170, n.y * 170);

    this.scatter(frame, rng, flat);
    paint.bake(this, flat, { x: frame.x - MARGIN_X, y: frame.y - MARGIN_Y, width: frame.width + 2 * MARGIN_X, height: frame.height + 2 * MARGIN_Y }, 'map-ground');

    for (const e of bridges) {
      const r = riverOf(m, e);
      const marker = paint.bridge(this, r.x, r.y, { length: r.width + 96 }).setRotation(r.angle).setDepth(r.y - 40);
      this.markers[e.obstacle.taskId] = { open: (v) => marker.setWhole(v) };
      const far = placeOf(this.byId[e.to]);
      this.stand(paint.bankSlide(this, r.x + (far.x - r.x) * 0.62, r.y + (far.y - r.y) * 0.62 - 52, e.id.length));
    }
    let look = 0;
    for (const n of m.nodes) {
      const p = placeOf(n);
      if (n.type === 'village') {
        const marker = this.stand(paint.village(this, p.x, p.y - 6, { look: look++ }));
        for (const o of n.obstacles) this.markers[o.taskId] = { open: (v) => marker.setOpen(v) };
      } else if (n.type === 'start') this.stand(paint.signpost(this, p.x - 52, p.y - 34));
      else if (n.type === 'goal') {
        this.stand(paint.home(this, p.x - 30, p.y - 52));
        this.mum = this.stand(paint.sheep(this, p.x + 44, p.y - 6, { scale: 0.44, bow: 0xff8fb3, collar: null }), 20);
        this.dad = this.stand(paint.sheep(this, p.x + 124, p.y + 14, { scale: 0.5, collar: 0x4e8fd9 }), 20);
        this.mum.scaleX *= -1;
        this.dad.scaleX *= -1;
      }
    }
  }

  /** Things that stand on the meadow are drawn back to front. */
  stand(thing, extra = 0) {
    return thing.setDepth(thing.y + extra);
  }

  /** Trees, bushes and flowers, where they are in nobody's way. */
  scatter(frame, rng, flat) {
    const m = this.mission;
    const free = (p, room) => clearance(m, p, this.ways) > room && m.nodes.every((n) => Math.hypot(n.x * 170 - p.x, n.y * 170 - 40 - p.y) > room + 110);
    const spot = () => ({ x: rng.range(frame.x - MARGIN_X + 20, frame.x + frame.width + MARGIN_X - 20), y: rng.range(frame.y - MARGIN_Y + 20, frame.y + frame.height + MARGIN_Y - 20) });
    const count = Math.round((frame.width * frame.height) / 52000);
    for (let i = 0; i < count; i++) {
      const p = spot();
      if (!free(p, 120)) continue;
      const kind = rng.pick(['tree', 'tree', 'pine', 'bush']);
      this.stand(paint[kind](this, p.x, p.y, rng.range(0.6, 0.95)));
    }
    for (let i = 0; i < count * 3; i++) {
      const p = spot();
      if (free(p, 50)) paint.flower(flat, p.x, p.y, rng.pick(paint.C.flowers));
    }
  }

  placeFigures() {
    const start = placeOf(this.byId[this.mission.start]);
    this.trail = [{ x: start.x - FOLLOW, y: start.y + 6 }, start];
    this.child = paint.child(this, start.x, start.y, { shirt: shirtColor(app.guest ? null : app.profile?.avatar) });
    this.piko = paint.sheep(this, start.x - FOLLOW, start.y + 6, { scale: 0.4 });
    this.child.setDepth(start.y + 30);
    this.piko.setDepth(start.y + 31);
  }

  /** A small round fits the screen as a whole; in a big round the camera follows the child. */
  fitCamera() {
    const { zoom, bounds, follows } = viewOf(frameOf(this.mission), this.scale.width, this.scale.height);
    const cam = this.cameras.main;
    cam.setZoom(zoom);
    cam.setBounds(bounds.x, bounds.y, bounds.width, bounds.height);
    this.follows = follows;
    if (follows) cam.startFollow(this.child, false, 0.08, 0.08);
    else {
      cam.stopFollow();
      cam.centerOn(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    }
  }

  // ---------- the greeting ----------

  greet() {
    const first = app.learner.missionsCompleted < TUTORIAL_ROUNDS;
    const goal = placeOf(this.byId[this.mission.goal]);
    const steps = this.follows ? [this.showHomeFirst()] : [this.wait(500)];
    for (const key of introLines({ missionsCompleted: app.learner.missionsCompleted })) {
      if (key === 'intro.parents') steps.push(() => this.signs.push(paint.glow(this, goal.x + 30, goal.y - 30).setDepth(GROUND + 2)));
      if (key === 'intro.tap') steps.push(() => this.pointAtNext());
      steps.push(this.say(key));
    }
    steps.push(() => {
      if (first && !this.signs.some((s) => s.isHand)) this.pointAtNext();
      this.round.begin();
    });
    director.play(steps);
  }

  /** Piko's hand shows the next place on the way (only in a child's first rounds). */
  pointAtNext() {
    const path = this.round.graph.findPath(this.round.at, this.mission.goal, { solved: this.round.solved });
    const p = placeOf(this.byId[path[1]]);
    const h = paint.hand(this, p.x, p.y - 70).setDepth(9000);
    h.isHand = true;
    this.signs.push(h);
  }

  /** The hand shows the next place on a way that does not need the task the child left. */
  pointAround(taskId) {
    const path = this.round.graph.findPath(this.round.at, this.mission.goal, { solved: this.round.solved, avoidTask: taskId });
    if (!path?.[1]) return;
    const p = placeOf(this.byId[path[1]]);
    const h = paint.hand(this, p.x, p.y - 70).setDepth(9000);
    h.isHand = true;
    this.signs.push(h);
  }

  clearSigns() {
    for (const s of this.signs.splice(0)) {
      this.tweens.killTweensOf(s);
      s.destroy();
    }
  }

  /**
   * In a big round home is not on the screen at the start. So the round opens at home, where
   * Mum and Dad wait, and the camera travels the way back to the child.
   */
  showHomeFirst() {
    return {
      name: 'show home first',
      limit: 12000,
      run: (signal) =>
        new Promise((resolve) => {
          const cam = this.cameras.main;
          const goal = placeOf(this.byId[this.mission.goal]);
          // Whatever happens on the way, the camera ends with the child.
          const follow = () => {
            if (this.follows && !this.closing) cam.startFollow(this.child, false, 0.08, 0.08);
            resolve();
          };
          signal.addEventListener('abort', follow);
          cam.stopFollow();
          cam.centerOn(goal.x, goal.y - 60);
          this.time.delayedCall(900, () => {
            cam.pan(this.child.x, this.child.y, 2200, 'Sine.easeInOut', true, (c, progress) => progress === 1 && follow());
          });
        }),
    };
  }

  // ---------- tapping and walking ----------

  /** What the child tapped: a place, or a bridge. */
  tap(x, y) {
    if (this.round.phase !== 'map') return;
    let best = null;
    for (const n of this.mission.nodes) {
      const p = placeOf(n);
      const d = Math.hypot(p.x - x, p.y - 30 - y);
      if (d < TAP * 1.25 && (!best || d < best.d)) best = { d, route: () => this.round.walkTo(n.id) };
    }
    for (const e of this.mission.edges.filter((b) => b.type === 'bridge')) {
      const r = riverOf(this.mission, e);
      const d = Math.hypot(r.x - x, r.y - y);
      if (d < TAP && (!best || d < best.d)) best = { d, route: () => this.round.walkToBridge(e.id) };
    }
    const route = best?.route();
    if (!route) return;
    sfx.tap();
    this.clearSigns();
    director.play([this.walk(routePoints(this.mission, route.path), WALK), () => this.arrived()]);
  }

  arrived() {
    if (this.round.arrive() === 'obstacle') this.atObstacle();
    else this.goHomeIfFree();
  }

  /**
   * The child stands in front of a closed obstacle: its close-up opens. A village has the
   * automatic door, a bridge its planks. The seesaw gets its close-up next; until then it
   * levels itself after a moment, and nothing about it is recorded for the child.
   */
  atObstacle() {
    const { obstacle, task, to } = this.round.active;
    const closeUp = CLOSE_UPS[obstacle.kind];
    if (closeUp) return this.openCloseUp(closeUp, obstacle, task);
    director.play([
      this.wait(700),
      () => {
        this.standIns.add(this.round.solve());
        this.markers[task.id].open(true);
        sfx.chime();
      },
      this.wait(500),
      this.walk(routePoints(this.mission, [this.round.at, to]), WALK),
      () => {
        this.round.rewarded();
        this.goHomeIfFree();
      },
    ]);
  }

  /** The map sleeps while the close-up of the obstacle plays, and wakes with the way open. */
  openCloseUp(closeUp, obstacle, task) {
    const { edge, to } = this.round.active;
    const pictures = { ...doorTextures(), ...slideTextures(obstacle.slide ?? 'wave'), ...closeUp.pictures(task) };
    director.play([
      { name: 'close-up pictures', limit: 15000, run: () => makeTextures(this.textures, pictures, FINE) },
      () => {
        this.scene.launch(closeUp.scene, {
          task,
          obstacle,
          round: this.round,
          onDone: () => {
            this.scene.wake();
            this.markers[task.id].open(true);
            const from = this.round.at;
            this.round.rewarded();
            if (!edge) return this.goHomeIfFree();
            // Over a bridge the two slid down on the far bank: from there they walk on to the next place.
            const points = routePoints(this.mission, [from, to]);
            const river = riverOf(this.mission, this.mission.edges.find((e) => e.id === edge));
            const far = points.slice(points.reduce((best, q, k) => (Math.hypot(q.x - river.x, q.y - river.y) < Math.hypot(points[best].x - river.x, points[best].y - river.y) ? k : best), 0));
            this.trail = [far[0]];
            this.moveTo(this.child, far[0]);
            director.play([this.walk(far, WALK), () => this.goHomeIfFree()]);
          },
          // The child left the obstacle closed to take another way: Piko's hand shows where it starts.
          onLeave: () => {
            this.scene.wake();
            this.pointAround(task.id);
          },
        });
        this.scene.bringToTop('Hud');
        this.scene.sleep();
      },
    ]);
  }

  /** When nothing is left on the way, both walk home by themselves and Piko runs ahead. */
  goHomeIfFree() {
    const path = this.round.runHome();
    if (!path) return;
    const points = routePoints(this.mission, path);
    director.play([this.wait(300), this.walk(points.slice(0, Math.max(2, points.length - 12)), RUN, true), () => this.atHome()]);
  }

  atHome() {
    this.round.arriveHome();
    app.finishRound(this.round.results.filter((r) => !this.standIns.has(r)));
    sfx.fanfare();
    for (const [i, who] of [this.piko, this.mum, this.dad, this.child].entries()) this.time.delayedCall(i * 120, () => this.hop(who, 3)());
    director.play([this.wait(900), ...END_LINES.map((key) => this.say(key)), () => this.afterRound()]);
  }

  /** The play time is checked only here: used up, Piko gets sleepy; otherwise "next" appears. */
  afterRound() {
    if (app.timeUp()) return director.play([this.say('piko.sleepy'), () => app.onExit()]);
    const hud = this.scene.get('Hud');
    hud.showNext(() => this.scene.restart());
  }

  // ---------- steps for the director ----------

  wait(ms) {
    return { name: `wait ${ms}`, run: () => new Promise((resolve) => this.time.delayedCall(ms, resolve)), limit: ms * 3 + 5000 };
  }

  say(key) {
    return { name: `say ${key}`, run: () => new Promise((resolve) => speak(key, { onEnd: resolve })), limit: 15000 };
  }

  /** Walks the child along the points; Piko follows in the child's footsteps, or runs ahead. */
  walk(points, speed, pikoAhead = false) {
    const total = lengthOf(points);
    return {
      name: 'walk',
      limit: (total / speed) * 3000 + 5000,
      run: () =>
        new Promise((resolve) => {
          if (total < 2) return resolve();
          const state = { s: 0 };
          let lastStep = 0;
          this.tweens.add({
            targets: state,
            s: total,
            duration: (total / speed) * 1000,
            onUpdate: () => {
              const p = pointAt(points, state.s);
              this.moveTo(this.child, p);
              this.trail.push({ x: p.x, y: p.y });
              const q = pikoAhead ? pointAt(points, state.s + FOLLOW * 1.4) : pointAt(this.trail, lengthOf(this.trail) - FOLLOW);
              this.moveTo(this.piko, { x: q.x, y: q.y + 6 }, 1);
              if (this.trail.length > 400) this.trail.splice(0, 200);
              const bob = Math.abs(Math.sin(state.s / 16));
              this.child.body.y = -202 - bob * 14;
              this.piko.body.y = -bob * (pikoAhead ? 34 : 12);
              if (state.s - lastStep > 60) {
                lastStep = state.s;
                sfx.step();
              }
            },
            onComplete: () => {
              this.child.body.y = -202;
              this.piko.body.y = 0;
              resolve();
            },
          });
        }),
    };
  }

  moveTo(figure, p, extraDepth = 0) {
    if (Math.abs(p.x - figure.x) > 0.5) figure.scaleX = Math.abs(figure.scaleX) * (p.x < figure.x ? -1 : 1);
    figure.setPosition(p.x, p.y);
    figure.setDepth(p.y + 30 + extraDepth);
  }

  /** A little jump for joy. */
  hop(figure, times = 1) {
    return () =>
      new Promise((resolve) => {
        const rest = figure.body.y;
        this.tweens.add({ targets: figure.body, y: rest - 60, duration: 180, yoyo: true, repeat: times - 1, ease: 'Quad.easeOut', onComplete: resolve });
      });
  }

  // ---------- for the browser tests ----------

  /** The next place on the way home, for a test that plays like a child following the way. */
  nextPlace() {
    return this.round.graph.findPath(this.round.at, this.mission.goal, { solved: this.round.solved })?.[1] ?? null;
  }

  /** Where a place or a bridge is on the screen, in page pixels. */
  screenOf(id) {
    const bridge = this.mission.edges.find((e) => e.id === id);
    const r = bridge && riverOf(this.mission, bridge);
    const p = r ? { x: r.x, y: r.y + 30 } : placeOf(this.byId[id]);
    const cam = this.cameras.main;
    const box = this.game.canvas.getBoundingClientRect();
    const k = box.width / this.scale.width;
    return { x: box.left + (p.x - cam.worldView.x) * cam.zoom * k, y: box.top + (p.y - 30 - cam.worldView.y) * cam.zoom * k };
  }
}
