import Phaser from 'phaser';
import { app } from '../app.js';
import { HelpLadder, HELP } from '../core/help.js';
import { recordTask } from '../core/learner.js';
import { getTaskType } from '../core/tasks.js';
import { PLACES, placeLine } from '../core/places.js';
import { PLACE_VIEWS } from '../places/index.js';
import { speak } from '../core/i18n.js';
import { sfx } from '../core/sfx.js';
import { drawLandscape } from '../view/landscape.js';
import { drawSheep, makeHit, pulse } from '../view/draw.js';
import { drawHero } from '../view/hero.js';
import { Follower } from '../view/follow.js';
import { ensureFullscreen } from '../view/screen.js';
import { highlight } from '../view/highlight.js';

const PIKO_SCALE = 1.8;
const WALK_SPEED = 0.35; // px per ms

/**
 * The scene view at a place (a gate, a bridge): a detailed landscape where the task is played
 * with large, simple elements. It puts together the place template (structure, panel, reward,
 * way out; src/places) and the task (the math; src/tasks). The map scene sleeps meanwhile.
 *
 * data = { task, node?, edge?, region, progress, hasDetour, onProgress(p), onClose({ solved }) }
 */
export class EncounterScene extends Phaser.Scene {
  constructor() {
    super('Encounter');
  }

  init(data) {
    this.d = data;
  }

  create() {
    const d = this.d;
    const { height: H } = this.scale;
    this.closed = false;
    this.ready = false;
    this.maxHelp = 0;
    this.detourSign = null; // the scene object is reused for every encounter
    this.cameras.main.fadeIn(450, 255, 255, 255);

    // The scene is laid out for one screen size. If the device is turned, build it again
    // (progress inside the task is kept through onProgress).
    let resizeTimer = null;
    const builtFor = { w: this.scale.width, h: this.scale.height };
    const onResize = (size) => {
      if (this.closed) return;
      // Only a real change of size: a refresh with the same size must not start the scene again.
      if (Math.round(size.width) === Math.round(builtFor.w) && Math.round(size.height) === Math.round(builtFor.h)) return;
      resizeTimer?.remove();
      resizeTimer = this.time.delayedCall(250, () => this.scene.restart(this.d));
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));

    const placeDef = PLACES[d.task.place ?? (d.edge ? 'bridge' : 'gate')];
    const land = drawLandscape(this, d.region, { river: placeDef.river ?? false });
    // The child's character walks in first, Piko follows behind it.
    this.hero = drawHero(this, -100, H * 0.8, { scale: PIKO_SCALE, color: app.hero?.color }).setDepth(H * 0.8);
    this.piko = drawSheep(this, -100, H * 0.8, { scale: PIKO_SCALE * 0.9 });
    this.follower = new Follower(this.hero, this.piko, { gap: 95 });

    this.place = new PLACE_VIEWS[placeDef.id](this, { def: placeDef, region: d.region, node: d.node, edge: d.edge, land, hero: this.hero });
    const View = getTaskType(d.task.type).View;
    this.view = new View(this, {
      task: d.task,
      node: d.node,
      edge: d.edge,
      region: d.region,
      land,
      place: placeDef.id,
      area: this.place.area(),
      fixture: this.place.fixture(),
      panel: this.place.panel(),
      deck: this.place.deck(),
      progress: d.progress,
      piko: { say: (k, o) => this.pikoSay(k, o), hop: () => this.pikoHop() },
      hero: this.hero,
      standSpot: this.place.pikoSpot(),
      walk: (to) => this.walkPiko(to),
      onActivity: () => this.ladder.activity(),
      onMistake: () => this.ladder.mistake(),
      onProgress: (p) => {
        d.progress = p;
        d.onProgress?.(p);
      },
      onSolved: (r) => this.onSolved(r),
    });

    this.ladder = new HelpLadder({
      canFail: !!d.hasDetour,
      onLevel: (level) => {
        this.maxHelp = Math.max(this.maxHelp, level);
        if (level < HELP.AVOID) this.view.help(level);
        else if (d.hasDetour) this.offerDetour();
        else this.view.help(HELP.DEMONSTRATE);
      },
    });

    this.input.on('pointerdown', () => this.ladder.activity());
    this.input.on('pointerup', () => {
      ensureFullscreen();
    });

    this.run();
  }

  async run() {
    globalThis.__piko && (globalThis.__piko.encounterStarts = (globalThis.__piko.encounterStarts ?? 0) + 1);
    this.stage = 'walk-in'; // for the play-through tests' failure log
    const spot = this.place.pikoSpot();
    this.hero.y = spot.y;
    this.follower.reset({ x: -1, y: 0 });
    await this.walkPiko(spot);
    this.stage = 'intro';
    await this.place.intro();
    await this.view.intro();
    this.stage = 'intro-done';
    if (this.closed) return;
    this.view.activate();
    this.ready = true;
  }

  /**
   * Piko says a line, in the place's own words if it has them. What the line talks about lights
   * up while it is spoken (rule 26).
   */
  pikoSay(key, { point, ...opts } = {}) {
    const line = placeLine(this.place.def.id, key);
    speak(line, point ? { ...opts, onStart: () => highlight(this, point) } : opts);
    this.pikoHop();
  }

  pikoHop() {
    this.tweens.add({ targets: this.piko.body, y: -24, duration: 150, yoyo: true });
  }

  /** The child's character walks to `to`; Piko follows on his own. */
  walkPiko(to) {
    const hero = this.hero;
    return new Promise((resolve) => {
      const dist = Math.hypot(to.x - hero.x, to.y - hero.y);
      const duration = dist / WALK_SPEED;
      hero.scaleX = Math.abs(hero.scaleX) * (to.x >= hero.x ? 1 : -1);
      this.tweens.add({ targets: hero.body, y: -8, duration: 150, yoyo: true, repeat: Math.max(1, Math.round(duration / 300)) });
      this.tweens.add({
        targets: hero,
        x: to.x,
        y: to.y,
        duration,
        onUpdate: () => hero.setDepth(hero.y),
        onComplete: () => {
          hero.body.y = 0;
          resolve();
        },
      });
    });
  }

  /** Help level 4: a big signpost points back to the map, where another way starts. */
  offerDetour() {
    if (this.detourSign) {
      pulse(this, this.detourSign, { repeat: 2 });
      return;
    }
    const { height: H } = this.scale;
    const c = this.add.container(120, H * 0.45).setDepth(9500);
    const g = this.add.graphics();
    g.fillStyle(0x8d6e63, 1);
    g.fillRoundedRect(-6, -10, 12, 120, 4);
    g.fillStyle(0xffffff, 1);
    g.fillTriangle(-56, -20, -16, -62, -16, 22);
    g.fillRoundedRect(-18, -44, 74, 48, 10);
    g.lineStyle(5, 0x8d6e63, 1);
    g.strokeTriangle(-56, -20, -16, -62, -16, 22);
    c.add(g);
    makeHit(c, 70, { offsetY: -10 });
    c.on('pointerup', () => {
      sfx.tap();
      this.close({ solved: false });
    });
    c.setScale(0);
    this.tweens.add({ targets: c, scale: 1, duration: 400, ease: 'Back.easeOut' });
    this.tweens.add({ targets: c, x: 105, duration: 500, yoyo: true, repeat: -1, delay: 500, ease: 'Sine.easeInOut' });
    this.detourSign = c;
    this.pikoSay('piko.thisWay');
  }

  async onSolved({ mistakes }) {
    const t = this.d.task;
    recordTask(app.learner, app.skills, { skill: t.skill, taskType: t.type, difficulty: t.difficulty, solved: true, mistakes, maxHelp: this.maxHelp });
    app.saveLearner();
    this.ready = false;
    // Piko only hops for joy; nobody says anything (rule 6).
    this.tweens.add({ targets: this.piko.body, y: -24, duration: 150, yoyo: true, repeat: 1 });
    this.stage = 'reward';
    await this.place.reward(t); // the machine prints the ticket, or the planks drop into the bridge
    // Both go through the opened gate (or over the bridge) and out of the picture, Piko too.
    const path = this.place.exitPath();
    for (const [i, p] of path.entries()) {
      await this.walkPiko(p);
      await this.place.atExitPoint(i); // e.g. the ticket goes into the box, then the gate opens
    }
    const last = path[path.length - 1];
    await this.walkPiko({ x: last.x + 140, y: last.y });
    this.close({ solved: true });
  }

  close(result) {
    if (this.closed) return;
    this.closed = true;
    this.ready = false;
    this.view.cancelHandover?.();
    if (!result.solved && this.maxHelp >= HELP.SIMPLIFY) {
      const t = this.d.task;
      recordTask(app.learner, app.skills, { skill: t.skill, taskType: t.type, difficulty: t.difficulty, solved: false, mistakes: this.view.mistakes, maxHelp: this.maxHelp });
      app.saveLearner();
    }
    this.cameras.main.fadeOut(400, 255, 255, 255);
    this.cameras.main.once('camerafadeoutcomplete', () => this.d.onClose(result));
  }

  update(_time, delta) {
    this.follower?.update(delta);
    if (this.ready && !this.view.busy && !this.view.solved) this.ladder.tick(delta);
  }
}
