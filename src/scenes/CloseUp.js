import Phaser from 'phaser';
import { app } from '../app.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speak } from '../core/i18n.js';
import { HelpLadder, HELP } from '../core/help.js';
import { STAGE } from '../obstacles/stage.js';
import { slideUse } from '../playthings/slide/shapes.js';
import { slideKeys } from '../view/slideart.js';
import * as paint from '../view/paint.js';
import { shirtColor } from '../view/face.js';
import { lengthOf, pointAt } from '../core/maplayout.js';

/** What lies over what in a close-up, from the back to the front. */
export const Z = { sky: 0, slide: 10, rider: 12, slideFront: 14, inside: 20, leaf: 21, frame: 22, machine: 30, tube: 31, glass: 32, slot: 33, shown: 34, ball: 40, basket: 41, figure: 45, compare: 55, sign: 58, drag: 60 };
export const CHILD = 0.7; // size of the child's figure in a close-up
export const PIKO = 0.56;
export const SMALL = 0.42; // how much smaller both are on the slide, which stands further back
const IDLE = 9000; // so long without a move, and Piko helps one level more

/**
 * What every close-up of an obstacle has in common: the stage with sky and hills, the child and
 * Piko, the slide behind the obstacle and the ride down it, the help ladder with Piko's hand and
 * the way back to the map, and the steps for the director.
 *
 * An obstacle's scene extends this and adds its own thing: what it draws, what the child does
 * with it, and what each level of help looks like there (`showSteps`, `pikoTries`, `rescue`).
 *
 * Started by the map with { task, obstacle, round, onDone, onLeave }: `onDone` runs after the
 * slide, `onLeave` when the child goes back to the map to take another way.
 */
export class CloseUp extends Phaser.Scene {
  init(data) {
    Object.assign(this, { task: data.task, obstacle: data.obstacle, round: data.round, onDone: data.onDone, onLeave: data.onLeave });
  }

  /** Call first in create(): the state every close-up has. */
  setStage() {
    this.busy = true; // while something plays, nothing can be touched
    this.kind = this.obstacle.slide ?? 'wave';
    this.use = slideUse(this.kind);
    this.back = null;
    this.result = null;
    this.arrow = this.pointer = null;
    this.help = new HelpLadder({ idleMs: IDLE, canFail: this.round.canAvoid(), onLevel: (level) => this.giveHelp(level) });
  }

  /** Call last in create(): the camera, and the picture fades in. */
  raiseCurtain() {
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.fitCamera, this));
    this.cameras.main.fadeIn(250, 143, 211, 244);
  }

  /** Is the child holding something? Then Piko waits with his help. */
  holding() {
    return false;
  }

  update(time, delta) {
    if (!this.busy && !this.holding()) this.help.tick(delta);
  }

  /** The stage is always whole on the screen, in the middle; the backdrop fills the rest. */
  fitCamera() {
    const cam = this.cameras.main;
    cam.setZoom(Math.min(this.scale.width / STAGE.width, this.scale.height / STAGE.height, 1.3));
    cam.centerOn(STAGE.width / 2, STAGE.height / 2);
  }

  // ---------- drawing ----------

  /** Sky, sun, clouds, hills and trees. The ground in front is the obstacle's own. */
  drawLandscape() {
    const g = this.add.graphics().setDepth(Z.sky);
    const far = 2600;
    g.fillGradientStyle(0x8fd3f4, 0x8fd3f4, 0xe4f6fb, 0xe4f6fb, 1);
    g.fillRect(-far, -1500, 2 * far + STAGE.width, 1500 + 520);
    g.fillStyle(0xfff3a8, 0.5);
    g.fillCircle(1120, 110, 96);
    g.fillStyle(0xffe45c, 1);
    g.fillCircle(1120, 110, 58);
    g.fillStyle(0xa6dd7c, 1);
    g.fillEllipse(260, 560, 1500, 300, 48);
    g.fillEllipse(1250, 575, 1300, 260, 48);
    g.fillStyle(0x93d86f, 1);
    g.fillEllipse(-700, 590, 1500, 300, 32);
    g.fillEllipse(2100, 590, 1500, 300, 32);
    for (const [x, y, s] of [[170, 120, 0.9], [560, 80, 0.7], [860, 150, 0.6], [-260, 170, 1], [1500, 190, 0.9]]) this.add.image(x, y, 'door-cloud').setScale(s).setAlpha(0.92).setDepth(Z.sky);
    for (const [kind, x, y, s] of [['tree', 60, 548, 0.8], ['pine', 300, 536, 0.6], ['tree', 470, 540, 0.55], ['pine', -160, 560, 0.9], ['tree', 1420, 560, 0.9], ['bush', 1560, 600, 1]]) paint[kind](this, x, y, s).setDepth(Z.sky + 1);
    return g;
  }

  drawSlide() {
    const keys = slideKeys(this.kind);
    this.add.image(this.slideAt.x, this.slideAt.y, keys.back).setOrigin(0).setScale(0.5).setDepth(Z.slide);
    if (keys.front) this.add.image(this.slideAt.x, this.slideAt.y, keys.front).setOrigin(0).setScale(0.5).setDepth(Z.slideFront);
  }

  placeFigures() {
    this.child = paint.child(this, this.figuresAt.child.x, this.figuresAt.child.y, { scale: CHILD, shirt: shirtColor(app.guest ? null : app.profile?.avatar) }).setDepth(Z.figure);
    this.piko = paint.sheep(this, this.figuresAt.piko.x, this.figuresAt.piko.y - 54 * PIKO, { scale: PIKO }).setDepth(Z.figure);
  }

  // ---------- signs and help ----------

  /** Takes away what points at something. An obstacle with more signs adds its own. */
  clearSigns() {
    this.arrow?.destroy();
    this.pointer?.destroy();
    this.arrow = this.pointer = null;
  }

  light(x, y, r) {
    return {
      name: 'light',
      limit: 4000,
      run: () =>
        new Promise((resolve) => {
          const g = this.add.graphics({ x, y }).setDepth(Z.sign).setAlpha(0);
          g.fillStyle(0xffe45c, 0.55);
          g.fillCircle(0, 0, r);
          g.lineStyle(8, 0xffffff, 0.9);
          g.strokeCircle(0, 0, r);
          sfx.tap();
          this.tweens.add({ targets: g, alpha: 1, scale: { from: 0.7, to: 1.08 }, duration: 300, yoyo: true, hold: 160, onComplete: () => (g.destroy(), resolve()) });
        }),
    };
  }

  giveHelp(level) {
    this.round.helped(level);
    this.busy = true;
    this.clearSigns();
    const steps = { [HELP.HINT]: () => this.showSteps(), [HELP.TRY]: () => this.pikoTries(), [HELP.SOLVE]: () => this.rescue(), [HELP.AVOID]: () => this.otherWay() }[level]();
    director.play([...steps, () => (this.busy = false)]);
  }

  /** A hand without the bobbing of the map's hand: the scene moves it. */
  hand(x, y) {
    const h = paint.hand(this, x, y).setDepth(Z.drag + 1);
    this.tweens.killTweensOf(h);
    return h.setPosition(x, y);
  }

  /** A bobbing hand that stays until the child does something. */
  pointAt(x, y) {
    this.pointer?.destroy();
    this.pointer = paint.hand(this, x, y).setDepth(Z.drag + 1);
  }

  /** Level 4, where there is another way: Piko offers it. The child may go, or stay and try on. */
  otherWay() {
    // Offered once in words; after that only the hand reminds.
    return [
      ...(this.back ? [] : [this.say('piko.otherWay')]),
      () => {
        if (!this.back) {
          this.back = this.add.image(96, 330, 'door-back').setScale(0).setDepth(Z.sign);
          this.tweens.add({ targets: this.back, scale: 0.5, duration: 350, ease: 'Back.easeOut' });
          this.back.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.goBack());
        }
        this.pointAt(96, 290);
      },
    ];
  }

  /** The child leaves the door closed and goes back to the map. */
  goBack() {
    if (this.busy) return;
    this.busy = true;
    sfx.tap();
    this.round.leave();
    this.close(this.onLeave);
  }

  // ---------- the open way: to the slide and down ----------

  /** Both come out behind the obstacle, smaller because the slide stands further back, climb up and slide down. */
  slideSteps() {
    const at = (p) => ({ x: this.slideAt.x + p.x, y: this.slideAt.y + p.y });
    const { climb, rides, land, hidden } = this.use;
    const base = at({ x: climb.x, y: climb.base });
    const top = at({ x: climb.x, y: climb.top });
    const sand = at(land);
    return [
      () => {
        this.child.setScale(CHILD * SMALL).setPosition(base.x, base.y).setDepth(Z.rider + 1).setAlpha(1);
        this.piko.setScale(PIKO * SMALL).setPosition(base.x, base.y - 54 * PIKO * SMALL).setDepth(Z.rider).setAlpha(0);
      },
      this.together({ targets: this.child, y: top.y, duration: 1000, ease: 'Sine.easeInOut', onUpdate: () => this.stepSound() }),
      () => this.piko.setAlpha(1),
      this.ride(this.child, rides[0].map(at), hidden, this.piko, (rides[1] ?? rides[0]).map(at), top),
      // On the sand: one happy hop each, a little apart.
      () => {
        this.child.setPosition(sand.x + 14, sand.y).setAngle(0);
        this.piko.setPosition(sand.x - 24, sand.y - 54 * PIKO * SMALL).setAngle(0);
      },
      this.together({ targets: [this.child.body, this.piko.body], y: '-=50', duration: 190, yoyo: true, repeat: 1, ease: 'Quad.easeOut' }),
      this.wait(450),
      () => this.leave(),
    ];
  }

  stepSound() {
    const now = this.time.now;
    if (now - (this.lastStep ?? 0) < 170) return;
    this.lastStep = now;
    sfx.step();
  }

  /** Walks one figure, and a second one behind it. */
  move(first, { x, duration, bob = 0 }, second, { x: x2, delay }) {
    return {
      name: 'walk to the door',
      limit: duration * 3 + 4000,
      run: () =>
        new Promise((resolve) => {
          const rest = first.body.y;
          this.tweens.add({
            targets: first,
            x,
            duration,
            onUpdate: (tween) => {
              first.body.y = rest - Math.abs(Math.sin(tween.progress * 18)) * bob;
              this.stepSound();
            },
            onComplete: () => (first.body.y = rest),
          });
          this.tweens.add({ targets: second, x: x2, delay, duration, onComplete: resolve });
        }),
    };
  }

  /**
   * The child slides down its chute; Piko climbs up meanwhile and slides after it (on the double
   * slide he has his own chute). In a tunnel a rider is out of sight.
   */
  ride(child, way, hidden, piko, pikoWay, top) {
    const along = (figure, points, lift, delay, done) => {
      const total = lengthOf(points);
      const state = { s: 0 };
      this.tweens.add({
        targets: state,
        s: total,
        delay,
        duration: 700 + total * 2.6,
        ease: 'Quad.easeIn',
        onStart: () => sfx.whee(),
        onUpdate: () => {
          const p = pointAt(points, state.s);
          figure.setPosition(p.x, p.y - lift);
          figure.setAngle(Phaser.Math.Clamp(Phaser.Math.RadToDeg(Math.atan2(p.dy, p.dx)) * 0.35, -22, 22));
          const share = state.s / total;
          figure.setVisible(!(hidden && points === way && share > hidden[0] && share < hidden[1]));
        },
        onComplete: () => (figure.setVisible(true), done?.()),
      });
    };
    return {
      name: 'slide',
      limit: 20000,
      run: () =>
        new Promise((resolve) => {
          const lift = 54 * PIKO * SMALL;
          along(child, way, 0, 150);
          this.tweens.add({ targets: piko, y: top.y - lift, duration: 800, ease: 'Sine.easeInOut', onComplete: () => along(piko, pikoWay, lift, 100, resolve) });
        }),
    };
  }

  /** Back to the map: the way is open. */
  leave() {
    this.close(this.onDone);
  }

  close(then) {
    this.cameras.main.fadeOut(220, 143, 211, 244);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.stop();
      then?.(this.result);
    });
  }

  // ---------- steps for the director ----------

  wait(ms) {
    return { name: `wait ${ms}`, run: () => new Promise((resolve) => this.time.delayedCall(ms, resolve)), limit: ms * 3 + 5000 };
  }

  /** One tween as a step. */
  together(config) {
    return { name: 'tween', limit: (config.duration ?? 300) * 12 + 5000, run: () => new Promise((resolve) => this.tweens.add({ ...config, onComplete: resolve })) };
  }

  say(key) {
    return { name: `say ${key}`, run: () => new Promise((resolve) => speak(key, { onEnd: resolve })), limit: 15000 };
  }

  /** Where a point of the stage is on the screen, in page pixels (for the browser tests). */
  onScreen(p) {
    if (!p) return null;
    const cam = this.cameras.main;
    const box = this.game.canvas.getBoundingClientRect();
    const k = box.width / this.scale.width;
    return { x: box.left + (p.x - cam.worldView.x) * cam.zoom * k, y: box.top + (p.y - cam.worldView.y) * cam.zoom * k };
  }
}
