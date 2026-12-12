import Phaser from 'phaser';
import { app } from '../app.js';
import { director } from '../game.js';
import { sfx } from '../core/sfx.js';
import { speak, speakNumber } from '../core/i18n.js';
import { HelpLadder, HELP } from '../core/help.js';
import { createDoor, throwIn, press, emptyOut, pikoThrows, rescueThrows } from '../obstacles/door/logic.js';
import { AT, STAGE, basketSpots, tubeSpots, displayLayout, compareSpots, BASKET_BALL } from '../obstacles/door/layout.js';
import { slideUse } from '../playthings/slide/shapes.js';
import { slideKeys } from '../view/slideart.js';
import * as paint from '../view/paint.js';
import { shirtColor } from '../view/face.js';
import { lengthOf, pointAt } from '../core/maplayout.js';

/** What lies over what, from the back to the front. */
const Z = { sky: 0, slide: 10, rider: 12, slideFront: 14, inside: 20, leaf: 21, frame: 22, machine: 30, tube: 31, glass: 32, slot: 33, shown: 34, ball: 40, basket: 41, figure: 45, compare: 55, sign: 58, drag: 60 };
const CHILD = 0.7; // size of the child's figure in front of the door
const PIKO = 0.56;
const IDLE = 9000; // so long without a move, and Piko helps one level more
const SMALL = 0.42; // how much smaller both are on the slide, which stands further back

/**
 * The close-up of the automatic door. The display shows how many balls the machine wants. The
 * child drags balls from the basket into the slot, as many as it thinks, and presses the button.
 * Right: the door opens, and both climb up and slide down. Not right: the balls lie down at the
 * balls of the display, so what is missing or left over shows, and fall back into the basket.
 *
 * Nobody speaks and nothing counts along. The scene only shows and moves things; what is right
 * is decided by obstacles/door/logic.js, where things stand by obstacles/door/layout.js.
 *
 * Help comes only after a pause or a mistake, one level at a time (core/help.js): Piko's hand
 * shows the steps, then Piko has a try and counts aloud, and at the end either the right amount
 * rolls in by itself or, where there is another way, Piko offers to take it.
 *
 * Started by the map with { task, obstacle, round, onDone, onLeave }: `onDone` runs after the
 * slide, `onLeave` when the child goes back to the map to take another way.
 */
export class DoorScene extends Phaser.Scene {
  constructor() {
    super('Door');
  }

  init(data) {
    Object.assign(this, { task: data.task, obstacle: data.obstacle, round: data.round, onDone: data.onDone, onLeave: data.onLeave });
  }

  create() {
    const p = this.task.params;
    this.door = createDoor(p);
    this.busy = true; // while something plays, nothing can be touched
    this.show = displayLayout(p);
    this.tube = tubeSpots(p.already + p.basket);
    this.glass = p.tube === 'glass';
    this.kind = this.obstacle.slide ?? 'wave';
    this.use = slideUse(this.kind);
    this.inside = []; // the balls in the machine, in the order they came
    this.free = []; // the balls in the basket
    this.help = new HelpLadder({ idleMs: IDLE, canFail: this.round.canAvoid(), onLevel: (level) => this.giveHelp(level) });
    this.drawBackdrop();
    this.drawSlide();
    this.drawDoor();
    this.drawMachine();
    this.drawDisplay();
    this.drawBasket();
    this.placeFigures();
    this.fitCamera();
    this.scale.on('resize', this.fitCamera, this);
    this.events.once('shutdown', () => this.scale.off('resize', this.fitCamera, this));
    this.input.on('dragstart', (pointer, ball) => this.pickUp(ball));
    this.input.on('drag', (pointer, ball, x, y) => ball.held && ball.setPosition(x, y));
    this.input.on('dragend', (pointer, ball) => this.letGo(ball));
    this.cameras.main.fadeIn(250, 143, 211, 244);
    this.intro();
  }

  update(time, delta) {
    if (!this.busy && !this.free.some((b) => b.held)) this.help.tick(delta);
  }

  /** The stage is always whole on the screen, in the middle; the backdrop fills the rest. */
  fitCamera() {
    const cam = this.cameras.main;
    cam.setZoom(Math.min(this.scale.width / STAGE.width, this.scale.height / STAGE.height, 1.3));
    cam.centerOn(STAGE.width / 2, STAGE.height / 2);
  }

  // ---------- drawing ----------

  drawBackdrop() {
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
    g.fillGradientStyle(0x86d060, 0x86d060, 0x4ea84b, 0x4ea84b, 1);
    g.fillRect(-far, 540, 2 * far + STAGE.width, 1500);
    // The sandy way the two came on, up to the door.
    g.fillStyle(0xf2d7a0, 1);
    g.fillRoundedRect(-far, STAGE.ground - 22, far + AT.door.x + 40, 58, 26);
    g.fillStyle(0xf9e7bd, 0.8);
    g.fillRoundedRect(-far, STAGE.ground - 18, far + AT.door.x + 30, 12, 6);
    for (const [x, y, s] of [[170, 120, 0.9], [560, 80, 0.7], [860, 150, 0.6], [-260, 170, 1], [1500, 190, 0.9]]) this.add.image(x, y, 'door-cloud').setScale(s).setAlpha(0.92).setDepth(Z.sky);
    for (const [kind, x, y, s] of [['tree', 60, 548, 0.8], ['pine', 300, 536, 0.6], ['tree', 470, 540, 0.55], ['pine', -160, 560, 0.9], ['tree', 1420, 560, 0.9], ['bush', 1560, 600, 1]]) paint[kind](this, x, y, s).setDepth(Z.sky + 1);
  }

  drawSlide() {
    const keys = slideKeys(this.kind);
    this.add.image(AT.slide.x, AT.slide.y, keys.back).setOrigin(0).setScale(0.5).setDepth(Z.slide);
    if (keys.front) this.add.image(AT.slide.x, AT.slide.y, keys.front).setOrigin(0).setScale(0.5).setDepth(Z.slideFront);
  }

  drawDoor() {
    const d = AT.door;
    this.add.image(d.x, d.top, 'door-inside').setOrigin(0.5, 0).setScale(0.5).setDepth(Z.inside);
    // Each leaf is fixed at its outer edge and gets narrow when the door opens.
    this.leaves = [
      this.add.image(d.x - d.width / 2, d.top, 'door-leaf').setOrigin(0, 0).setScale(0.5).setDepth(Z.leaf),
      this.add.image(d.x + d.width / 2, d.top, 'door-leaf').setOrigin(0, 0).setScale(-0.5, 0.5).setDepth(Z.leaf),
    ];
    this.add.image(d.x, STAGE.ground + 10, 'door-frame').setOrigin(0.5, 1).setScale(0.5).setDepth(Z.frame);
    this.lamp = this.add.image(AT.lamp.x, AT.lamp.y, 'door-lamp-red').setScale(0.5).setDepth(Z.frame + 1);
    // The sign shows which slide waits behind the door.
    this.add.image(AT.sign.x, AT.sign.y, slideKeys(this.kind).sign).setScale(0.5).setDepth(Z.frame + 1);
  }

  drawMachine() {
    const m = AT.machine;
    const g = this.add.graphics().setDepth(Z.machine - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(m.x + m.width / 2, STAGE.ground + 4, m.width + 80, 30);
    // The cable from the machine to the door.
    g.lineStyle(8, 0x2d5b6b, 1);
    g.strokePoints(paint.curve({ x: m.x + m.width - 4, y: 560 }, { x: m.x + m.width + 22, y: 592 }, { x: 790, y: 540 }, { x: AT.door.x - 70, y: 566 }), false);
    this.add.image(m.x - 10, m.y - 60, 'door-machine').setOrigin(0).setScale(0.5).setDepth(Z.machine);
    const t = AT.tube;
    if (this.glass) this.add.image(t.x, t.y, 'door-tube-glass').setOrigin(0).setScale(0.5).setDepth(Z.glass);
    else this.add.image(t.x - 5, t.y - 5, 'door-tube-cover').setOrigin(0).setScale(0.5).setDepth(Z.glass);
    this.add.image(AT.slot.x, AT.slot.y, 'door-funnel').setOrigin(0.5, 16 / 60).setScale(0.5).setDepth(Z.slot);
    this.button = this.add.image(AT.button.x, AT.button.y, 'door-button').setScale(0.5).setDepth(Z.slot);
    this.add
      .zone(AT.button.x, AT.button.y, AT.button.r * 2.5, AT.button.r * 2.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.pressButton());
    // Balls that are in the machine from the start (the task "complete the amount").
    for (let i = 0; i < this.door.start; i++) {
      const s = this.tube.spots[i];
      this.inside.push(this.ball(s.x, s.y, this.tube.r, Z.tube).setVisible(this.glass));
    }
  }

  drawDisplay() {
    const { digit, balls, hidden } = this.show;
    this.shown = balls.map((b) => this.ball(b.x, b.y, b.r, Z.shown).setAlpha(hidden ? 0 : 1));
    if (!digit) return;
    const at = hidden ? digit.alone : digit;
    this.digit = this.add
      .text(at.x, at.y, digit.text, { fontFamily: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif', fontSize: `${digit.size}px`, fontStyle: 'bold', color: '#12343b' })
      .setOrigin(0.5)
      .setDepth(Z.shown);
    // Two digits are narrower, so "10" fits beside its amount.
    if (digit.text.length > 1) this.digit.setScale(0.72, 1);
  }

  drawBasket() {
    const b = AT.basket;
    const g = this.add.graphics().setDepth(Z.ball - 1);
    g.fillStyle(0x000000, 0.15);
    g.fillEllipse(b.x, STAGE.ground + 4, 230, 28);
    g.fillStyle(0x9a6a36, 1);
    g.fillRoundedRect(b.x - 96, b.rim + 4, 192, 60, 12);
    this.spots = basketSpots();
    for (let i = 0; i < this.door.basket; i++) {
      const ball = this.ball(this.spots[i].x, this.spots[i].y, BASKET_BALL, Z.ball);
      ball.spot = i;
      this.makeFree(ball);
    }
    this.add.image(b.x, b.rim - 4, 'door-basket').setOrigin(0.5, 0).setScale(0.5).setDepth(Z.basket);
  }

  placeFigures() {
    this.child = paint.child(this, AT.child.x, AT.child.y, { scale: CHILD, shirt: shirtColor(app.guest ? null : app.profile?.avatar) }).setDepth(Z.figure);
    this.piko = paint.sheep(this, AT.piko.x, AT.piko.y - 54 * PIKO, { scale: PIKO }).setDepth(Z.figure);
  }

  ball(x, y, r, depth) {
    return this.add.image(x, y, 'door-ball').setDisplaySize(r * 2, r * 2).setDepth(depth);
  }

  /** A ball in the basket can be dragged; its grip is bigger than the ball. */
  makeFree(ball) {
    if (!this.free.includes(ball)) this.free.push(ball);
    ball.setInteractive({ draggable: true, hitArea: new Phaser.Geom.Circle(ball.width / 2, ball.height / 2, ball.width * 0.72), hitAreaCallback: Phaser.Geom.Circle.Contains, useHandCursor: true });
  }

  // ---------- the question shows itself ----------

  /** The display, the basket, the slot and the button light up one after another; the arrow stays at the slot. */
  intro() {
    const d = AT.display;
    const lights = [
      [d.x + d.width / 2, d.y + d.height / 2, 120],
      [AT.basket.x, AT.basket.rim - 30, 120],
      [AT.slot.x, AT.slot.y, 80],
      [AT.button.x, AT.button.y, 76],
    ];
    director.play([
      this.wait(450),
      ...lights.map(([x, y, r]) => this.light(x, y, r)),
      () => {
        this.arrow = this.add.image(AT.slot.x - 54, AT.slot.y - 4, 'door-arrow').setOrigin(84 / 90, 0.5).setScale(0.5).setDepth(Z.sign);
        this.tweens.add({ targets: this.arrow, x: this.arrow.x - 16, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
        this.busy = false;
      },
    ]);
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

  // ---------- the child's hands ----------

  pickUp(ball) {
    if (this.busy || !this.free.includes(ball)) return;
    ball.held = true;
    this.help.activity();
    ball.setDepth(Z.drag);
    this.tweens.killTweensOf(ball);
    ball.setDisplaySize(BASKET_BALL * 2.4, BASKET_BALL * 2.4);
    sfx.tap();
  }

  /** Let go near the slot, the ball goes in; anywhere else it rolls back to its place. */
  letGo(ball) {
    if (!ball.held) return;
    ball.held = false;
    const near = Math.hypot(ball.x - AT.slot.x, ball.y - AT.slot.y) < AT.slot.reach;
    this.help.activity();
    if (!this.busy && near && throwIn(this.door)) this.intoSlot(ball);
    else this.backToBasket(ball);
  }

  backToBasket(ball, delay = 0) {
    const s = this.spots[ball.spot];
    ball.setDepth(Z.ball);
    this.tweens.add({ targets: ball, x: s.x, y: s.y, displayWidth: BASKET_BALL * 2, displayHeight: BASKET_BALL * 2, delay, duration: 260, ease: 'Quad.easeOut' });
  }

  /** Balls in the basket never hang in the air: one from the top rolls down into a gap below it. */
  settle() {
    const taken = new Set(this.free.map((b) => b.spot));
    for (const ball of [...this.free].sort((a, b) => b.spot - a.spot)) {
      const gap = this.spots.findIndex((s, k) => !taken.has(k));
      if (ball.held || gap < 0 || gap >= ball.spot) continue;
      taken.delete(ball.spot);
      taken.add(gap);
      ball.spot = gap;
      this.backToBasket(ball, 120);
    }
  }

  /** The ball falls through the slot. In a glass tube it is seen lying on the others; a covered tube swallows it. */
  intoSlot(ball) {
    this.free.splice(this.free.indexOf(ball), 1);
    ball.disableInteractive();
    const place = this.tube.spots[this.inside.length];
    this.inside.push(ball);
    this.clearSigns();
    const size = this.tube.r * 2;
    ball.setDepth(Z.tube);
    this.settle();
    this.tweens.add({
      targets: ball,
      x: AT.slot.x,
      y: AT.slot.y - 6,
      displayWidth: size,
      displayHeight: size,
      duration: 130,
      onComplete: () => {
        sfx.pop();
        if (this.glass) this.tweens.add({ targets: ball, x: place.x, y: place.y, duration: 320, ease: 'Bounce.easeOut' });
        else this.tweens.add({ targets: ball, y: AT.slot.y + 26, duration: 160, onComplete: () => ball.setVisible(false) });
      },
    });
  }

  // ---------- the button ----------

  pressButton() {
    if (this.busy) return;
    this.busy = true;
    this.clearSigns();
    for (const ball of this.free) {
      if (!ball.held) continue;
      ball.held = false;
      this.backToBasket(ball);
    }
    const thrown = this.door.inside;
    const answer = press(this.door);
    const down = {
      name: 'button',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          sfx.tap();
          this.tweens.add({ targets: this.button, y: AT.button.y + 5, scale: 0.47, duration: 90, yoyo: true, onComplete: resolve });
        }),
    };
    if (answer.open) {
      this.result = this.round.solve();
      director.play([down, this.wait(250), ...this.openAndSlide()]);
    } else {
      this.round.mistake();
      director.play([
        down,
        this.wait(250),
        ...this.compare(answer, thrown),
        () => {
          this.busy = false;
          this.help.mistake();
        },
      ]);
    }
  }

  // ---------- not right: ball for ball against the display ----------

  compare(answer, thrown) {
    const places = compareSpots(this.show.balls, thrown);
    const balls = this.inside.slice(0, thrown);
    const steps = [];
    if (this.show.hidden) steps.push(this.revealAmount(true));
    // The balls leave the machine one after another and lie down at the balls of the display.
    steps.push({
      name: 'compare',
      limit: 4000 + thrown * 600,
      run: () =>
        new Promise((resolve) => {
          if (!thrown) return resolve();
          balls.forEach((ball, i) => {
            const to = places[i];
            if (!ball.visible) ball.setPosition(AT.slot.x, AT.slot.y).setVisible(true);
            ball.setDepth(Z.compare);
            this.tweens.add({
              targets: ball,
              x: to.x,
              y: to.y,
              displayWidth: to.r * 2,
              displayHeight: to.r * 2,
              delay: i * 190,
              duration: 330,
              ease: 'Quad.easeOut',
              onStart: () => sfx.pop(),
              onComplete: i === thrown - 1 ? resolve : undefined,
            });
          });
        }),
    });
    // What has no partner wobbles: balls of the display that are missing one, or balls left over.
    const lonely = [...this.shown.slice(answer.matched), ...balls.filter((ball, i) => places[i].extra)];
    steps.push(this.wait(200), {
      name: 'wobble',
      limit: 5000,
      run: () =>
        new Promise((resolve) => {
          sfx.boing();
          this.tweens.add({ targets: lonely, scale: '*=1.3', angle: { from: -14, to: 14 }, duration: 170, yoyo: true, repeat: 3, ease: 'Sine.easeInOut', onComplete: () => (lonely.forEach((b) => b.setAngle(0)), resolve()) });
        }),
    });
    steps.push(this.wait(500), this.fallBack(answer, balls));
    if (this.show.hidden) steps.push(this.revealAmount(false));
    return steps;
  }

  /** The amount under a digit appears for the comparison and goes again after it. */
  revealAmount(on) {
    const { digit } = this.show;
    return {
      name: 'amount',
      limit: 3000,
      run: () =>
        new Promise((resolve) => {
          const to = on ? digit : digit.alone;
          this.tweens.add({ targets: this.digit, x: to.x, y: to.y, duration: 260, ease: 'Sine.easeInOut' });
          this.tweens.add({ targets: this.shown, alpha: on ? 1 : 0, duration: 300, onComplete: resolve });
        }),
    };
  }

  /** Everything the child threw in falls out and rolls back into the basket; the machine is as at the start. */
  fallBack(answer, balls) {
    return { name: 'fall back', limit: 6000 + balls.length * 300, run: () => new Promise((resolve) => this.rollBack(balls, resolve)) };
  }

  /** `balls` are all balls of the machine: the first ones belong to it and go back into the tube, the others roll into the basket. */
  rollBack(balls, resolve) {
    const stay = balls.slice(0, this.door.start);
    const back = balls.slice(this.door.start);
    this.inside = stay;
    stay.forEach((ball, i) => {
      const s = this.tube.spots[i];
      ball.setDepth(Z.tube);
      this.tweens.add({ targets: ball, x: s.x, y: s.y, displayWidth: this.tube.r * 2, displayHeight: this.tube.r * 2, duration: 300, onComplete: () => ball.setVisible(this.glass) });
    });
    if (!back.length) return this.time.delayedCall(stay.length ? 350 : 0, resolve);
    const taken = new Set(this.free.map((b) => b.spot));
    back.forEach((ball, i) => {
      ball.spot = this.spots.findIndex((s, k) => !taken.has(k));
      taken.add(ball.spot);
      const s = this.spots[ball.spot];
      const floor = STAGE.ground - BASKET_BALL;
      this.tweens.chain({
        targets: ball,
        delay: i * 110,
        tweens: [
          { y: floor, x: ball.x - 20, displayWidth: BASKET_BALL * 2, displayHeight: BASKET_BALL * 2, duration: 420, ease: 'Bounce.easeOut', onStart: () => ball.setDepth(Z.compare) },
          { x: AT.basket.x + 120, angle: -360, duration: 260, ease: 'Sine.easeIn' },
          { x: s.x, y: s.y, angle: -540, duration: 300, ease: 'Back.easeOut', onStart: () => sfx.pop() },
        ],
        onComplete: () => {
          ball.setAngle(0).setDepth(Z.ball);
          this.makeFree(ball);
          if (i === back.length - 1) resolve();
        },
      });
    });
  }

  // ---------- help, one level at a time ----------

  clearSigns() {
    this.arrow?.destroy();
    this.pointer?.destroy();
    this.blink?.stop();
    this.arrow = this.pointer = this.blink = null;
    this.button.setScale(0.5);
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

  /** Level 1: Piko's hand carries a ball from the basket to the slot and then taps the button. It shows the steps, never the amount. */
  showSteps() {
    return [
      {
        name: 'hand shows the steps',
        limit: 12000,
        run: () =>
          new Promise((resolve) => {
            const from = this.free.find((b) => !b.held) ?? { x: AT.basket.x, y: AT.basket.rim - 20 };
            const hand = this.hand(from.x + 6, from.y - 4);
            const ghost = this.ball(from.x, from.y, BASKET_BALL, Z.drag).setAlpha(0.6);
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=14', duration: 220, yoyo: true, repeat: 1 },
                { x: AT.slot.x + 6, y: AT.slot.y - 14, duration: 950, ease: 'Sine.easeInOut', onUpdate: () => ghost.setPosition(hand.x - 6, hand.y + 4) },
                { y: '+=0', duration: 250, onStart: () => this.tweens.add({ targets: ghost, y: AT.slot.y + 10, scale: 0, alpha: 0, duration: 240 }) },
                { x: AT.button.x + 6, y: AT.button.y - 6, duration: 650, ease: 'Sine.easeInOut' },
                { y: '-=22', duration: 200, yoyo: true, repeat: 2 },
              ],
              onComplete: () => {
                hand.destroy();
                ghost.destroy();
                resolve();
              },
            });
          }),
      },
    ];
  }

  /** The machine gives back what the child threw in, so the helper starts where the child started. */
  giveBack() {
    return {
      name: 'give back',
      limit: 12000,
      run: () =>
        new Promise((resolve) => {
          if (!emptyOut(this.door)) return resolve();
          const balls = this.inside.slice();
          for (const ball of balls.slice(this.door.start)) ball.setPosition(AT.flap.x, AT.flap.y).setVisible(true);
          this.rollBack(balls, resolve);
        }),
    };
  }

  /** One ball flies from the basket into the slot by itself. */
  flyIn() {
    return new Promise((resolve) => {
      const ball = this.free.find((b) => !b.held);
      if (!ball || !throwIn(this.door)) return resolve();
      ball.setDepth(Z.drag);
      this.tweens.add({
        targets: ball,
        x: AT.slot.x,
        y: AT.slot.y - 70,
        duration: 420,
        ease: 'Sine.easeOut',
        onComplete: () => {
          this.intoSlot(ball);
          this.time.delayedCall(420, resolve);
        },
      });
    });
  }

  /**
   * Level 2: Piko has a try. He throws balls in himself and counts aloud. He is right only about
   * every second time, so the child has to check; the child presses the button.
   */
  pikoTries() {
    return [
      this.say('piko.myTry'),
      this.giveBack(),
      this.together({ targets: this.piko, x: AT.basket.x - 132, duration: 500, ease: 'Sine.easeInOut' }),
      {
        name: 'piko throws',
        limit: 60000,
        run: async (signal) => {
          const n = pikoThrows(this.door);
          for (let i = 1; i <= n && !signal.aborted; i++) {
            this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' });
            await Promise.all([this.flyIn(), new Promise((resolve) => speakNumber(i, { onEnd: resolve }))]);
          }
        },
      },
      () => this.pointAt(AT.button.x, AT.button.y - 44),
    ];
  }

  /** Level 3, only where there is no other way: the right amount rolls in by itself and the button blinks. */
  rescue() {
    return [
      this.giveBack(),
      {
        name: 'rescue',
        limit: 30000,
        run: async (signal) => {
          const n = rescueThrows(this.door);
          for (let i = 0; i < n && !signal.aborted; i++) await this.flyIn();
        },
      },
      () => {
        this.blink = this.tweens.add({ targets: this.button, scale: { from: 0.5, to: 0.6 }, duration: 360, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      },
    ];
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

  /** A bobbing hand that stays until the child does something. */
  pointAt(x, y) {
    this.pointer?.destroy();
    this.pointer = paint.hand(this, x, y).setDepth(Z.drag + 1);
  }

  /** The child leaves the door closed and goes back to the map. */
  goBack() {
    if (this.busy) return;
    this.busy = true;
    sfx.tap();
    this.round.leave();
    this.close(this.onLeave);
  }

  say(key) {
    return { name: `say ${key}`, run: () => new Promise((resolve) => speak(key, { onEnd: resolve })), limit: 15000 };
  }

  // ---------- right: the door opens, up the ladder and down the slide ----------

  openAndSlide() {
    const at = (p) => ({ x: AT.slide.x + p.x, y: AT.slide.y + p.y });
    const { climb, rides, land, hidden } = this.use;
    const base = at({ x: climb.x, y: climb.base });
    const top = at({ x: climb.x, y: climb.top });
    const sand = at(land);
    return [
      {
        name: 'door opens',
        limit: 4000,
        run: () =>
          new Promise((resolve) => {
            sfx.chime();
            this.clearSigns();
            this.lamp.setTexture('door-lamp-green');
            this.tweens.add({ targets: this.leaves[0], scaleX: 0.06, duration: 620, ease: 'Sine.easeInOut' });
            this.tweens.add({ targets: this.leaves[1], scaleX: -0.06, duration: 620, ease: 'Sine.easeInOut', onComplete: resolve });
          }),
      },
      this.wait(200),
      // Both walk through the door and are gone for a moment.
      this.move(this.child, { x: AT.door.x, duration: 1500, bob: 14 }, this.piko, { x: AT.door.x - 20, delay: 260 }),
      this.together({ targets: [this.child, this.piko], alpha: 0, duration: 220 }),
      // They come out behind it, smaller because the slide stands further back, and climb.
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

  // ---------- for the browser tests ----------

  /** Where something is on the screen, in page pixels: 'ball' (one in the basket), 'slot', 'button', 'back'. */
  screenOf(what) {
    const p = what === 'ball' ? this.free.find((b) => !b.held) : what === 'back' ? this.back : AT[what];
    if (!p) return null;
    const cam = this.cameras.main;
    const box = this.game.canvas.getBoundingClientRect();
    const k = box.width / this.scale.width;
    return { x: box.left + (p.x - cam.worldView.x) * cam.zoom * k, y: box.top + (p.y - cam.worldView.y) * cam.zoom * k };
  }
}
