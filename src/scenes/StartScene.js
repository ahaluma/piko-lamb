import Phaser from 'phaser';
import { app } from '../app.js';
import { drawSheep, makeHit } from '../view/draw.js';
import { speak, t } from '../core/i18n.js';
import { sfx } from '../core/sfx.js';
import { ensureFullscreen, lockLandscape } from '../view/screen.js';

const PARENT_HOLD_MS = 2000;

/** Simple start screen: Piko and a big play button. No map, no menus, no text. */
export class StartScene extends Phaser.Scene {
  constructor() {
    super('Start');
  }

  create() {
    const { width: W, height: H } = this.scale;
    this.overlay = null;

    const g = this.add.graphics();
    g.fillStyle(0xb3e5fc, 1);
    g.fillRect(0, 0, W, H);
    g.fillStyle(0xfff59d, 1);
    g.fillCircle(W - 140, 120, 60);
    g.fillStyle(0x9ccc65, 1);
    g.fillEllipse(W * 0.25, H, W * 0.9, 420);
    g.fillStyle(0x8bc34a, 1);
    g.fillEllipse(W * 0.8, H + 40, W * 0.9, 460);
    for (let i = 0; i < 18; i++) {
      g.fillStyle([0xffeb3b, 0xffffff, 0xf48fb1][i % 3], 1);
      g.fillCircle(60 + ((i * 197) % (W - 120)), H - 40 - ((i * 53) % 130), 6);
    }

    this.piko = drawSheep(this, W / 2 - 40, H / 2 + 90, { scale: 3 });
    this.tweens.add({ targets: this.piko, y: this.piko.y - 14, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    makeHit(this.piko, 110, { offsetY: -90 });

    const play = this.add.container(W / 2 + 230, H / 2 + 40);
    const pg = this.add.graphics();
    pg.fillStyle(0x000000, 0.15);
    pg.fillCircle(4, 8, 74);
    pg.fillStyle(0x66bb6a, 1);
    pg.fillCircle(0, 0, 74);
    pg.fillStyle(0xffffff, 1);
    pg.fillTriangle(-22, -36, -22, 36, 38, 0);
    play.add(pg);
    makeHit(play, 90);
    this.tweens.add({ targets: play, scale: 1.08, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const start = () => {
      if (this.overlay || this.parentTimer) return;
      ensureFullscreen(this);
      sfx.pop();
      speak('piko.hello');
      this.scene.start('Mission');
    };
    play.on('pointerup', start);
    this.piko.on('pointerup', start);

    this.scale.on('enterfullscreen', lockLandscape);
    // Screen size changed (rotation, fullscreen): lay the start screen out again.
    const relayout = () => !this.overlay && this.scene.restart();
    this.scale.on('resize', relayout);
    this.events.once('shutdown', () => {
      this.scale.off('resize', relayout);
      this.scale.off('enterfullscreen', lockLandscape);
    });
    this.setupParentGesture();
  }

  // ---------- parent area ----------

  setupParentGesture() {
    const cancel = () => {
      this.parentTimer?.remove();
      this.parentTimer = null;
    };
    const arm = () => {
      if (this.parentTimer || this.overlay) return;
      this.parentTimer = this.time.delayedCall(PARENT_HOLD_MS, () => {
        this.parentTimer = null;
        this.openParentArea();
      });
    };
    this.input.on('pointerdown', () => {
      const down = this.input.manager.pointers.filter((p) => p.isDown).length;
      if (down >= 2) arm();
    });
    this.input.on('pointerup', () => {
      const down = this.input.manager.pointers.filter((p) => p.isDown).length;
      if (down < 2) cancel();
    });
    // On a computer without touch: hold the P key.
    this.input.keyboard?.on('keydown-P', (e) => !e.repeat && arm());
    this.input.keyboard?.on('keyup-P', cancel);
  }

  openParentArea() {
    const { width: W, height: H } = this.scale;
    const o = this.add.container(0, 0).setDepth(10000);
    this.overlay = o;
    const bg = this.add.rectangle(W / 2, H / 2, W, H, 0x263238, 0.92).setInteractive();
    o.add(bg);
    const style = { fontFamily: 'system-ui, sans-serif', fontSize: '28px', color: '#ffffff' };
    const L = app.learner;
    const lines = [t('parent.missions', { n: L.missionsCompleted })];
    for (const [id, def] of Object.entries(app.skills)) {
      lines.push(`${t(def.nameKey)}: ${t('parent.level', { level: L.skills[id]?.level ?? 1, max: def.maxLevel })}`);
    }
    const helped = L.history.filter((h) => h.maxHelp >= 2).slice(-5).map((h) => `${t(app.skills[h.skill]?.nameKey ?? h.skill)} (${h.maxHelp})`);
    lines.push(t('parent.help', { list: helped.length ? helped.join(', ') : t('parent.none') }));

    o.add(this.add.text(80, 60, t('parent.title'), { ...style, fontSize: '44px', fontStyle: 'bold' }));
    o.add(this.add.text(80, 140, lines.join('\n'), { ...style, lineSpacing: 14, wordWrap: { width: W - 160 } }));
    o.add(this.add.text(80, H - 60, t('parent.hint'), { ...style, fontSize: '18px', color: '#b0bec5' }));

    const button = (x, y, label, color, onTap) => {
      const b = this.add.container(x, y);
      const r = this.add.rectangle(0, 0, 440, 76, color).setStrokeStyle(3, 0xffffff, 0.6);
      const tx = this.add.text(0, 0, label, { ...style, fontSize: '26px', align: 'center', wordWrap: { width: 420 } }).setOrigin(0.5);
      b.add([r, tx]);
      b.setSize(440, 76).setInteractive({ useHandCursor: true });
      b.on('pointerup', () => onTap(tx));
      o.add(b);
      return b;
    };
    let armed = false;
    button(W / 2 - 250, H - 170, t('parent.reset'), 0xc62828, (tx) => {
      if (!armed) {
        armed = true;
        tx.setText(t('parent.resetConfirm'));
        return;
      }
      app.resetAll();
      tx.setText(t('parent.resetDone'));
      this.time.delayedCall(700, () => this.closeParentArea());
    });
    button(W / 2 + 250, H - 170, t('parent.close'), 0x455a64, () => this.closeParentArea());
  }

  closeParentArea() {
    this.overlay?.destroy();
    this.overlay = null;
  }
}
