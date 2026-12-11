import Phaser from 'phaser';
import { app } from '../app.js';
import { HelpLadder, HELP } from '../core/help.js';
import { recordTask } from '../core/learner.js';
import { getTaskType } from '../core/tasks.js';
import { speak } from '../core/i18n.js';
import { sfx } from '../core/sfx.js';
import { drawLandscape } from '../view/landscape.js';
import { drawSheep, makeHit, pulse } from '../view/draw.js';
import { ensureFullscreen } from '../view/screen.js';

const PIKO_SCALE = 1.8;
const WALK_SPEED = 0.35; // px per ms

/**
 * The scene view at a gate or a bridge: a detailed landscape where the task is played
 * with large, simple elements. The map scene sleeps meanwhile.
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
    this.cameras.main.fadeIn(450, 255, 255, 255);

    // The scene is laid out for one screen size. If the device is turned, build it again
    // (progress inside the task is kept through onProgress).
    let resizeTimer = null;
    const onResize = () => {
      if (this.closed) return;
      resizeTimer?.remove();
      resizeTimer = this.time.delayedCall(250, () => this.scene.restart(this.d));
    };
    this.scale.on('resize', onResize);
    this.events.once('shutdown', () => this.scale.off('resize', onResize));

    const land = drawLandscape(this, d.region, { river: !!d.edge });
    this.piko = drawSheep(this, -100, H * 0.8, { scale: PIKO_SCALE }).setDepth(H * 0.8);

    const View = getTaskType(d.task.type).View;
    this.view = new View(this, {
      task: d.task,
      node: d.node,
      edge: d.edge,
      region: d.region,
      land,
      progress: d.progress,
      piko: { say: (k) => this.pikoSay(k) },
      onActivity: () => this.ladder.activity(),
      onMistake: () => this.ladder.mistake(),
      onProgress: (p) => {
        d.progress = p;
        d.onProgress?.(p);
      },
      onSolved: (r) => this.onSolved(r),
    });

    this.ladder = new HelpLadder({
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
    const spot = this.view.pikoSpot();
    this.piko.y = spot.y;
    await this.walkPiko(spot);
    await this.view.intro();
    if (this.closed) return;
    this.view.activate();
    this.ready = true;
  }

  pikoSay(key) {
    speak(key);
    this.tweens.add({ targets: this.piko, y: this.piko.y - 24, duration: 150, yoyo: true });
  }

  walkPiko(to) {
    return new Promise((resolve) => {
      const dist = Math.hypot(to.x - this.piko.x, to.y - this.piko.y);
      const duration = dist / WALK_SPEED;
      this.piko.scaleX = Math.abs(this.piko.scaleX) * (to.x >= this.piko.x ? 1 : -1);
      this.tweens.add({ targets: this.piko.body, y: -8, duration: 150, yoyo: true, repeat: Math.max(1, Math.round(duration / 300)) });
      this.tweens.add({
        targets: this.piko,
        x: to.x,
        y: to.y,
        duration,
        onUpdate: () => this.piko.setDepth(this.piko.y),
        onComplete: () => {
          this.piko.body.y = 0;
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
    this.pikoSay('piko.yay');
    await this.walkPiko(this.view.exitSpot());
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
    if (this.ready && !this.view.busy && !this.view.solved) this.ladder.tick(delta);
  }
}
