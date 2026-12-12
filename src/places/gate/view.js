import { PlaceView } from '../PlaceView.js';
import { drawItem, drawToken, pulse } from '../../view/draw.js';
import { Panel } from '../../view/panel.js';
import { sfx } from '../../core/sfx.js';

/**
 * Gate, scene view: first the ticket machine, then the closed gate with a ticket box on its post
 * (the child meets them in that order, left to right).
 * Nobody stands there: the machine shows on its screen what a ticket costs and takes what the
 * task asks for through its slot (the machine is the task's panel).
 * Reward: the machine prints a ticket; the child walks to the box, the ticket goes in, the lamp
 * turns green, and only then the gate opens and both walk through.
 */
export class GateView extends PlaceView {
  constructor(scene, ctx) {
    super(scene, ctx);
    const { W, H } = this;
    this.machine = new Panel(scene, W * 0.62, H * 0.84);
    this.gatePos = { x: W * 0.86, y: H * 0.8 };
    this.buildGate();
    this.buildTicketBox();
  }

  area() {
    return { ...super.area(), floorX1: this.machine.x - 150 };
  }

  panel() {
    return this.machine;
  }

  /** The machine's screen lights up once, so the child looks at it. */
  async intro() {
    pulse(this.scene, this.machine.screen, { scale: 1.08, repeat: 1 });
  }

  /** First to the ticket box in front of the closed gate, then through the gate and out. */
  exitPath() {
    return [this.boxSpot(), this.exitSpot()];
  }

  /** Where the child stands to put the ticket into the box. */
  boxSpot() {
    return { x: this.boxPos.x - 60, y: this.H * 0.8 };
  }

  /** At the box: the ticket goes in, the lamp turns green, and only now the gate opens. */
  async atExitPoint(i) {
    if (i !== 0 || !this.ticket) return;
    const { scene, ticket } = this;
    this.ticketHeld = false;
    await this.tween({ targets: ticket, x: this.boxPos.x, y: this.boxPos.y - 6, angle: 90, duration: 450, ease: 'Sine.easeInOut' });
    await this.tween({ targets: ticket, y: this.boxPos.y + 10, scaleY: 0.2, alpha: 0, duration: 250 });
    ticket.destroy();
    this.ticket = null;
    sfx.pop();
    this.lampBlink?.stop();
    this.lamp.setFillStyle(0x66bb6a).setScale(1);
    sfx.chime();
    pulse(scene, this.lamp, { scale: 1.6, repeat: 0 });
    await this.tween({ targets: this.bar, angle: -80, duration: 700, ease: 'Back.easeOut' });
    await this.wait(150);
  }

  /** The machine prints the ticket, without words; the gate stays closed until it is in the box. */
  async reward(task) {
    sfx.chime();
    await this.wait(300);
    this.giveTicket(task);
    await this.wait(2000);
  }

  // ---------- building ----------

  buildGate() {
    const { scene, gatePos: p } = this;
    this.gate = scene.add.container(p.x, p.y).setDepth(p.y - 5);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.12);
    g.fillEllipse(0, 6, 200, 26);
    g.fillStyle(0x8d6e63, 1);
    g.fillRoundedRect(-92, -190, 22, 194, 8);
    g.fillRoundedRect(70, -190, 22, 194, 8);
    g.fillStyle(0x6d4c41, 1);
    g.fillCircle(-81, -194, 17);
    g.fillCircle(81, -194, 17);
    this.bar = scene.add.graphics({ x: -81, y: -120 });
    this.bar.fillStyle(0xef5350, 1);
    this.bar.fillRoundedRect(0, -14, 168, 28, 12);
    this.bar.fillStyle(0xffffff, 1);
    for (let i = 0; i < 3; i++) this.bar.fillRect(28 + i * 46, -14, 20, 28);
    this.gate.add([g, this.bar]);
  }

  /** The ticket box on the left gate post: a slit for the ticket and a lamp (red, green once the ticket is in). */
  buildTicketBox() {
    const { scene, gatePos: p } = this;
    this.boxPos = { x: p.x - 81, y: p.y - 70 };
    this.box = scene.add.container(this.boxPos.x, this.boxPos.y).setDepth(p.y - 4);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillRoundedRect(-30, -30, 64, 74, 12);
    g.fillStyle(0x546e7a, 1);
    g.fillRoundedRect(-32, -34, 64, 74, 12);
    g.fillStyle(0x263238, 1);
    g.fillRoundedRect(-20, 2, 40, 8, 4);
    this.box.add(g);
    this.lamp = scene.add.circle(0, -16, 10, 0xef5350).setStrokeStyle(3, 0xffffff, 0.9);
    this.box.add(this.lamp);
  }

  /** A ticket: a yellow card with notches, and the thing the task was about (an apple, a plank, ...). */
  makeTicket(x, y, task) {
    const { scene } = this;
    const t = scene.add.container(x, y).setDepth(9400);
    const g = scene.add.graphics();
    g.fillStyle(0x000000, 0.15);
    g.fillRoundedRect(-34, -20, 72, 46, 8);
    g.fillStyle(0xffca28, 1);
    g.fillRoundedRect(-36, -23, 72, 46, 8);
    g.fillStyle(0xfff3c4, 1);
    g.fillCircle(-36, 0, 8);
    g.fillCircle(36, 0, 8);
    g.lineStyle(3, 0xf57f17, 1);
    g.strokeRoundedRect(-28, -16, 56, 32, 6);
    t.add(g);
    const p = task?.params ?? {};
    if (p.item) t.add(drawItem(scene, 0, 0, p.item, 11));
    else if (p.tokens && p.sequence && !p.numbers) t.add(drawToken(scene, 0, 0, p.tokens[p.sequence[0]], 22));
    return t;
  }

  /** The ticket stays in the child's hand while they walk. */
  holdTicket() {
    const hero = this.ctx.hero;
    if (!this.ticketHeld || !this.ticket || !hero) return;
    this.ticket.setPosition(hero.x + 44, hero.y - 56);
  }

  /** The ticket slides out of the machine's slot and flies into the child's hand. */
  giveTicket(task) {
    const { scene } = this;
    const slot = this.machine.slotPoint();
    const hero = this.ctx.hero;
    const to = hero ? { x: hero.x + 44, y: hero.y - 56 } : { x: this.boxPos.x, y: this.boxPos.y };
    this.ticket = this.makeTicket(slot.x, slot.y, task).setScale(1, 0);
    scene.tweens.add({ targets: this.ticket, scaleY: 1, y: slot.y + 30, duration: 450, ease: 'Sine.easeOut' });
    scene.tweens.add({ targets: this.ticket, x: to.x, duration: 900, delay: 650, ease: 'Sine.easeInOut' });
    scene.tweens.add({
      targets: this.ticket,
      y: Math.min(to.y, slot.y) - 90,
      duration: 450,
      delay: 650,
      ease: 'Sine.easeOut',
      onComplete: () =>
        scene.tweens.add({
          targets: this.ticket,
          y: to.y,
          scale: 1,
          duration: 450,
          ease: 'Sine.easeIn',
          onComplete: () => {
            sfx.pop();
            this.ticketHeld = true;
            scene.events.on('update', this.holdTicket, this);
            scene.events.once('shutdown', () => scene.events.off('update', this.holdTicket, this));
          },
        }),
    });
    // The lamp on the box blinks: that is where the ticket goes.
    this.lampBlink = scene.tweens.add({ targets: this.lamp, scale: 1.35, duration: 350, yoyo: true, repeat: -1, delay: 1300 });
  }
}
