import { director } from '../game.js';
import { content } from '../content.js';
import { sfx } from '../core/sfx.js';
import { createDeck, nextGap, place, helperPlaces, pikoPicks, rescuePick } from '../obstacles/planks/logic.js';
import { AT, deckLayout, boardLayout } from '../obstacles/planks/layout.js';
import { STAGE } from '../obstacles/stage.js';
import { plankKey, planksSheet, GAP_KEY, PLANK_ORIGIN } from '../view/planksart.js';
import { FINE } from '../view/svg.js';
import * as paint from '../view/paint.js';
import { CloseUp, Z, CHILD, PIKO, SMALL } from './CloseUp.js';

const HALF = 0.5; // the pictures are drawn twice as fine as their size

/**
 * The close-up of the plank bridge. Planks with signs lie over the river in a row (a pattern, or
 * numbers in order), and some are missing. The planks to choose from wait on a board that hangs
 * over the bridge. The child drags one into a gap: the right one stays and a new one of its kind
 * appears on the board; a wrong one wobbles and falls back. When the bridge is whole, both walk
 * across and slide down on the far bank.
 *
 * Nobody speaks. What is right is decided by obstacles/planks/logic.js, where things lie by
 * obstacles/planks/layout.js. Help comes after a pause or a mistake, one level at a time: the
 * hand shows the way from the board to the gap (never which plank), then Piko lays a plank
 * himself (right only about every second time), and at the end either the right plank goes in
 * by itself or, where there is another way, Piko offers to take it.
 */
export class PlanksScene extends CloseUp {
  constructor() {
    super('Planks');
  }

  create() {
    const p = this.task.params;
    this.setStage();
    this.deck = createDeck(p, content.catalog.taskType(this.task.type).check);
    this.lay = deckLayout(p.sequence.length);
    this.board = boardLayout(p.choices.length);
    this.slideAt = AT.slide;
    this.figuresAt = AT;
    this.cutSheet();
    this.choices = []; // the planks on the board
    this.gaps = {}; // gap index -> its dashed place
    this.held = null;
    this.won = false;
    this.drawBackdrop();
    this.drawSlide();
    this.drawBridge();
    this.drawBoard();
    this.placeFigures();
    this.input.on('dragstart', (pointer, plank) => this.pickUp(plank));
    this.input.on('drag', (pointer, plank, x, y) => plank === this.held && plank.setPosition(x, y));
    this.input.on('dragend', (pointer, plank) => this.letGo(plank));
    this.raiseCurtain();
    this.intro();
  }

  holding() {
    return this.won || Boolean(this.held);
  }

  // ---------- drawing ----------

  drawBackdrop() {
    const g = this.drawLandscape();
    const far = 2600;
    const { left, right } = AT;
    const top = STAGE.ground - 12;
    g.fillGradientStyle(0x86d060, 0x86d060, 0x4ea84b, 0x4ea84b, 1);
    g.fillRect(-far, 540, 2 * far + STAGE.width, top + 30 - 540);
    // The river between the banks, and the earth of the banks under the grass.
    g.fillGradientStyle(0x7fd4f7, 0x7fd4f7, 0x2f8fe0, 0x2f8fe0, 1);
    g.fillRect(left - 30, top + 10, right - left + 60, 420);
    g.fillStyle(0x2f8fe0, 1);
    g.fillRect(left - 30, top + 430, right - left + 60, 1500);
    for (const [from, to] of [[-far, left], [right, far + STAGE.width]]) {
      g.fillStyle(0x5fb552, 1);
      g.fillRect(from, top, to - from, 34);
      g.fillGradientStyle(0xb9834d, 0xb9834d, 0x8a5a2f, 0x8a5a2f, 1);
      g.fillRect(from, top + 30, to - from, 240);
      g.fillStyle(0x8a5a2f, 1);
      g.fillRect(from, top + 270, to - from, 1500);
    }
    // The banks are a little round where they meet the water.
    g.fillStyle(0x5fb552, 1);
    g.fillCircle(left - 4, top + 17, 17);
    g.fillCircle(right + 4, top + 17, 17);
    g.lineStyle(4, 0xffffff, 0.7);
    for (const [x, y] of [[left + 80, 692], [left + 220, 706], [left + 360, 690], [left + 480, 704]]) g.strokePoints(paint.curve({ x, y }, { x: x + 12, y: y - 10 }, { x: x + 24, y: y + 10 }, { x: x + 40, y }, 10), false);
    // The sandy way to the bridge, and from it to the slide.
    g.fillStyle(0xf2d7a0, 1);
    g.fillRoundedRect(-far, STAGE.ground - 22, far + left - 22, 44, 20);
    g.fillRoundedRect(right + 22, STAGE.ground - 22, 150, 44, 20);
    g.fillStyle(0xf9e7bd, 0.8);
    g.fillRoundedRect(-far, STAGE.ground - 18, far + left - 30, 10, 5);
  }

  /** Posts, ropes, the beam, the planks that lie, and the dashed places of the missing ones. */
  drawBridge() {
    const { left, right } = AT;
    const ground = STAGE.ground;
    const g = this.add.graphics().setDepth(Z.inside);
    for (const x of [left + 5, right - 5]) {
      g.fillStyle(0xc98a4c, 1);
      g.fillRoundedRect(x - 9, ground - 120, 18, 142, 7);
      g.fillStyle(0xe7b077, 1);
      g.fillCircle(x, ground - 120, 12);
    }
    g.lineStyle(7, 0xc98a4c, 1);
    for (const [y, sag] of [[ground - 102, 30], [ground - 67, 26]]) g.strokePoints(paint.curve({ x: left + 5, y }, { x: left + 180, y: y + sag }, { x: right - 180, y: y + sag }, { x: right - 5, y }), false);
    g.fillStyle(0x8a5a2f, 1);
    g.fillRoundedRect(left - 5, AT.deck, right - left + 10, 10, 5);
    const p = this.task.params;
    p.sequence.forEach((token, i) => {
      const s = this.lay.spots[i];
      if (p.gaps.includes(i)) this.gaps[i] = this.add.image(s.x, s.y, this.sheet, GAP_KEY).setOrigin(PLANK_ORIGIN.x, PLANK_ORIGIN.y).setScale(HALF * this.lay.scale).setDepth(Z.leaf);
      else this.plank(token, s.x, s.y, this.lay.scale, Z.ball);
    });
  }

  /** The board hangs on two ropes from above; the planks to choose from stand on it. */
  drawBoard() {
    const { width, shelf } = this.board;
    const g = this.add.graphics().setDepth(Z.machine);
    const x = AT.board.x;
    g.lineStyle(5, 0xb9783f, 1);
    g.lineBetween(x - width / 2 + 34, -1500, x - width / 2 + 34, shelf + 4);
    g.lineBetween(x + width / 2 - 34, -1500, x + width / 2 - 34, shelf + 4);
    g.fillStyle(0x000000, 0.12);
    g.fillRoundedRect(x - width / 2, shelf + 6, width, 20, 10);
    g.fillStyle(0xc98a4c, 1);
    g.fillRoundedRect(x - width / 2, shelf, width, 20, 10);
    g.fillStyle(0xe7b077, 1);
    g.fillRoundedRect(x - width / 2, shelf, width, 8, 4);
    this.task.params.choices.forEach((token, i) => this.newChoice(token, i));
  }

  /** The planks are on one sheet (view/planksart.js); each gets its frame on it. */
  cutSheet() {
    const { key, frames } = planksSheet(this.task.params);
    this.sheet = key;
    const texture = this.textures.get(key);
    for (const [name, f] of Object.entries(frames)) if (!texture.has(name)) texture.add(name, 0, f.x * FINE, f.y * FINE, f.width * FINE, f.height * FINE);
  }

  plank(token, x, y, scale, depth) {
    const image = this.add.image(x, y, this.sheet, plankKey(this.task.params.tokens[token])).setOrigin(PLANK_ORIGIN.x, PLANK_ORIGIN.y).setScale(HALF * scale).setDepth(depth);
    image.token = token;
    return image;
  }

  /** A plank on the board at place `i`; it can be dragged. */
  newChoice(token, i, pop = false) {
    const s = this.board.spots[i];
    const plank = this.plank(token, s.x, s.y, this.board.scale, Z.ball).setAngle(s.angle);
    plank.place = i;
    plank.setInteractive({ draggable: true, useHandCursor: true });
    this.choices.push(plank);
    if (pop) this.tweens.add({ targets: plank, scale: { from: 0, to: HALF * this.board.scale }, duration: 260, ease: 'Back.easeOut' });
    return plank;
  }

  // ---------- the question shows itself ----------

  /** The gaps light up, then the board; the arrow stays over the first gap. */
  intro() {
    const gaps = this.deck.open.map((i) => this.lay.spots[i]);
    director.play([
      this.wait(450),
      ...gaps.map((s) => this.light(s.x, s.y, 62)),
      this.light(AT.board.x, AT.board.y, Math.min(this.board.width / 2, 190)),
      () => {
        this.pointArrow();
        this.busy = false;
      },
    ]);
  }

  /** The arrow hangs over the gap that comes next. */
  pointArrow() {
    this.arrow?.destroy();
    this.arrow = null;
    const gap = nextGap(this.deck);
    if (gap === null) return;
    const s = this.lay.spots[gap];
    this.arrow = this.add.image(s.x, s.y - 64, 'door-arrow').setOrigin(84 / 90, 0.5).setAngle(90).setScale(HALF).setDepth(Z.sign);
    this.tweens.add({ targets: this.arrow, y: this.arrow.y - 16, duration: 520, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  // ---------- the child's hands ----------

  pickUp(plank) {
    if (this.busy || this.won || !this.choices.includes(plank)) return;
    this.held = plank;
    this.help.activity();
    this.pointer?.destroy();
    this.pointer = null;
    this.tweens.killTweensOf(plank);
    plank.setDepth(Z.drag).setAngle(0).setScale(HALF * this.board.scale * 1.12);
    sfx.tap();
  }

  /** Let go over a gap, the plank is laid there; anywhere else it goes back to the board. */
  letGo(plank) {
    if (plank !== this.held) return;
    this.held = null;
    this.help.activity();
    const gap = this.busy ? null : this.gapAt(plank.x, plank.y);
    const result = gap === null ? null : place(this.deck, gap, plank.token);
    if (!result) return this.backToBoard(plank);
    this.busy = true;
    if (result.fits) {
      director.play([this.layDown(plank, gap), () => this.afterLaid()]);
    } else {
      this.round.mistake();
      director.play([
        this.bounceOff(plank, gap),
        () => {
          this.busy = false;
          this.help.mistake();
        },
      ]);
    }
  }

  /** The open gap a plank is over, or null. */
  gapAt(x, y) {
    const { reach, spots } = this.lay;
    let best = null;
    for (const i of this.deck.open) {
      const dx = Math.abs(spots[i].x - x);
      if (dx < reach.x && Math.abs(spots[i].y - y) < reach.y && (best === null || dx < Math.abs(spots[best].x - x))) best = i;
    }
    return best;
  }

  backToBoard(plank, duration = 260) {
    const s = this.board.spots[plank.place];
    this.tweens.add({ targets: plank, x: s.x, y: s.y, angle: s.angle, scale: HALF * this.board.scale, duration, ease: 'Quad.easeOut', onComplete: () => plank.setDepth(Z.ball) });
  }

  /** The plank fits: it lies down in the gap, and a new one of its kind appears on the board. */
  layDown(plank, gap) {
    return {
      name: 'plank lies down',
      limit: 4000,
      run: () =>
        new Promise((resolve) => {
          const s = this.lay.spots[gap];
          this.choices.splice(this.choices.indexOf(plank), 1);
          plank.disableInteractive();
          this.gaps[gap]?.destroy();
          delete this.gaps[gap];
          this.clearSigns();
          this.newChoice(plank.token, plank.place, true);
          this.tweens.add({
            targets: plank,
            x: s.x,
            y: s.y,
            angle: 0,
            scale: HALF * this.lay.scale,
            duration: 200,
            ease: 'Quad.easeOut',
            onComplete: () => {
              plank.setDepth(Z.ball);
              sfx.pop();
              this.tweens.add({ targets: plank, y: s.y + 6, duration: 90, yoyo: true, onComplete: resolve });
            },
          });
        }),
    };
  }

  /** The plank does not fit: it wobbles over the gap and falls back to its place on the board. */
  bounceOff(plank, gap) {
    return {
      name: 'plank does not fit',
      limit: 6000,
      run: () =>
        new Promise((resolve) => {
          const s = this.lay.spots[gap];
          sfx.boing();
          this.tweens.chain({
            targets: plank,
            tweens: [
              { x: s.x, y: s.y - 10, scale: HALF * this.lay.scale * 1.08, duration: 160 },
              { angle: { from: -13, to: 13 }, duration: 110, yoyo: true, repeat: 2, ease: 'Sine.easeInOut' },
              { y: s.y - 70, angle: 0, duration: 180, ease: 'Quad.easeOut' },
            ],
            onComplete: () => {
              this.backToBoard(plank, 420);
              this.time.delayedCall(460, resolve);
            },
          });
        }),
    };
  }

  /** After a plank that fits: the next gap, or the bridge is whole. */
  afterLaid() {
    if (this.deck.open.length) {
      this.pointArrow();
      this.busy = false;
      return;
    }
    this.won = true;
    this.busy = true;
    this.result = this.round.solve();
    director.play(this.crossAndSlide());
  }

  // ---------- help, one level at a time ----------

  /** Level 1: Piko's hand goes from the board down to the gap and taps there. It shows the way, never which plank. */
  showSteps() {
    return [
      {
        name: 'hand shows the way',
        limit: 10000,
        run: () =>
          new Promise((resolve) => {
            const gap = nextGap(this.deck);
            if (gap === null) return resolve();
            const s = this.lay.spots[gap];
            const hand = this.hand(AT.board.x + 6, this.board.shelf + 30);
            this.tweens.chain({
              targets: hand,
              tweens: [
                { y: '-=16', duration: 220, yoyo: true, repeat: 1 },
                { x: s.x + 6, y: s.y - 12, duration: 950, ease: 'Sine.easeInOut' },
                { y: '-=22', duration: 200, yoyo: true, repeat: 2 },
              ],
              onComplete: () => {
                hand.destroy();
                resolve();
              },
            });
          }),
      },
      () => this.pointArrow(),
    ];
  }

  /** A plank of the board flies to a gap by itself; it stays when it fits and falls back when not. */
  flyTo(pick, name) {
    return {
      name,
      limit: 12000,
      run: () =>
        new Promise((resolve) => {
          const plank = pick && this.choices.find((c) => c.token === pick.token);
          const result = plank ? helperPlaces(this.deck, pick.gap, pick.token) : null;
          if (!result) return resolve();
          const s = this.lay.spots[pick.gap];
          plank.setDepth(Z.drag).setAngle(0);
          this.tweens.add({
            targets: plank,
            x: s.x,
            y: s.y - 70,
            duration: 650,
            ease: 'Sine.easeInOut',
            onComplete: () => (result.fits ? this.layDown(plank, pick.gap) : this.bounceOff(plank, pick.gap)).run().then(resolve),
          });
        }),
    };
  }

  /** After a helper's plank: go on like after the child's own, but a plank that fell back changes nothing. */
  afterHelp() {
    if (!this.deck.open.length) this.afterLaid();
    else this.pointArrow();
  }

  /** Level 2: Piko has a try and lays a plank himself. He is right only about every second time. */
  pikoTries() {
    return [
      this.say('piko.myTry'),
      () => this.tweens.add({ targets: this.piko.body, y: '-=34', duration: 160, yoyo: true, ease: 'Quad.easeOut' }),
      { name: 'piko picks', limit: 14000, run: () => this.flyTo(pikoPicks(this.deck), 'piko lays a plank').run() },
      () => this.afterHelp(),
    ];
  }

  /** Level 3, only where there is no other way: the right plank goes into the next gap by itself. */
  rescue() {
    return [{ name: 'rescue', limit: 14000, run: () => this.flyTo(rescuePick(this.deck), 'rescue').run() }, () => this.afterHelp()];
  }

  /** Level 4: Piko offers the other way. The child may also stay, so the arrow shows the gap again. */
  otherWay() {
    return [...super.otherWay(), () => this.pointArrow()];
  }

  // ---------- the bridge is whole: across and down the slide ----------

  crossAndSlide() {
    const base = { x: AT.slide.x + this.use.climb.x, y: AT.slide.y + this.use.climb.base };
    return [
      () => {
        this.busy = true;
        this.clearSigns();
        this.back?.destroy();
        sfx.chime();
      },
      this.wait(350),
      this.move(this.child, { x: AT.right - 30, duration: 2300, bob: 14 }, this.piko, { x: AT.right - 150, delay: 260 }),
      // The slide stands further back: both walk to its ladder and get smaller on the way.
      {
        name: 'to the ladder',
        limit: 6000,
        run: () =>
          new Promise((resolve) => {
            this.tweens.add({ targets: this.child, x: base.x, y: base.y, scale: CHILD * SMALL, duration: 700, ease: 'Sine.easeInOut', onUpdate: () => this.stepSound() });
            this.tweens.add({ targets: this.piko, x: base.x - 30, y: base.y - 54 * PIKO * SMALL, scale: PIKO * SMALL, duration: 800, ease: 'Sine.easeInOut', onComplete: resolve });
          }),
      },
      ...this.slideSteps(),
    ];
  }

  // ---------- for the browser tests ----------

  /** Where something is on the screen, in page pixels: 'right' / 'wrong' (a plank of the board for the next gap), 'gap', 'back'. */
  screenOf(what) {
    const gap = nextGap(this.deck);
    const fits = (c) => gap !== null && c.token === this.task.params.sequence[gap];
    if (what === 'right') return this.onScreen(this.choices.find(fits));
    if (what === 'wrong') return this.onScreen(this.choices.find((c) => !fits(c)));
    if (what === 'gap') return this.onScreen(gap === null ? null : this.lay.spots[gap]);
    return this.onScreen(what === 'back' ? this.back : null);
  }
}
