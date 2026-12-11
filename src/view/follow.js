/**
 * Makes one object follow another along the leader's own trail, a fixed distance behind.
 * Call update() every frame. Used for Piko walking behind the child's character.
 */
export class Follower {
  constructor(leader, follower, { gap = 50, behind = { x: -1, y: 0 } } = {}) {
    this.leader = leader;
    this.follower = follower;
    this.gap = gap;
    this.bob = 0;
    this.reset(behind);
  }

  /** Puts the follower straight behind the leader; `behind` is a direction. */
  reset(behind = { x: -1, y: 0 }) {
    const len = Math.hypot(behind.x, behind.y) || 1;
    const start = { x: this.leader.x + (behind.x / len) * this.gap, y: this.leader.y + (behind.y / len) * this.gap };
    this.trail = [start, { x: this.leader.x, y: this.leader.y }];
    this.place(start, false);
    this.face(this.leader.x - start.x);
  }

  update(delta = 16) {
    const last = this.trail[this.trail.length - 1];
    const lx = this.leader.x;
    const ly = this.leader.y;
    if (Math.hypot(lx - last.x, ly - last.y) > 2) this.trail.push({ x: lx, y: ly });
    // Walk back along the trail until `gap` is used up.
    let rest = this.gap;
    let p = { x: lx, y: ly };
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const q = this.trail[i];
      const d = Math.hypot(p.x - q.x, p.y - q.y);
      if (d >= rest) {
        p = { x: p.x + ((q.x - p.x) * rest) / d, y: p.y + ((q.y - p.y) * rest) / d };
        rest = 0;
        this.trail.splice(0, Math.max(0, i - 1));
        break;
      }
      rest -= d;
      p = q;
    }
    const moved = Math.hypot(p.x - this.follower.x, p.y - this.follower.y);
    if (moved > 0.5) this.face(p.x - this.follower.x);
    this.place(p, moved > 0.5, delta);
  }

  place(p, walking, delta = 16) {
    this.follower.x = p.x;
    this.follower.y = p.y;
    this.follower.setDepth?.(p.y);
    const body = this.follower.body;
    if (!body) return;
    if (walking) {
      this.bob += delta;
      body.y = -Math.abs(Math.sin(this.bob / 90)) * 6;
    } else {
      body.y = 0;
    }
  }

  face(dx) {
    if (Math.abs(dx) < 0.5) return;
    this.follower.scaleX = Math.abs(this.follower.scaleX) * (dx >= 0 ? 1 : -1);
  }
}
