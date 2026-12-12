import { describe, it, expect } from 'vitest';
import { createRng } from '../src/core/random.js';
import { shapes } from '../src/tasks/shapes/logic.js';
import { orderSize } from '../src/tasks/order-size/logic.js';
import { position } from '../src/tasks/position/logic.js';
import { chance, chanceOf, bestMachines, isMistake, drawBall } from '../src/tasks/chance/logic.js';

const SEEDS = 200;

describe('shape bridge', () => {
  it('every hole has a stone that fits, a wrong stone is possible, and level 2 has one stone that looks right but does not fit', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const d of [1, 2, 3]) {
        const p = shapes.generate({ difficulty: d, rng: createRng(seed), age: 6 });
        const free = new Set(p.stones.map((s) => s.id));
        p.holes.forEach((_, h) => {
          const s = p.stones.find((st) => free.has(st.id) && shapes.check(p, h, st.id));
          expect(s, `seed ${seed} level ${d} hole ${h}`).toBeTruthy();
          free.delete(s.id);
        });
        expect(p.stones.some((s) => !shapes.check(p, 0, s.id))).toBe(true);
        expect(free.size).toBe(d === 1 ? 0 : 1);
      }
    }
  });

  it('turned stones only on level 3 and only from age 5; the colour says nothing about the form', () => {
    for (let seed = 0; seed < 50; seed++) {
      expect(shapes.generate({ difficulty: 2, rng: createRng(seed), age: 6 }).stones.every((s) => s.angle === 0)).toBe(true);
      expect(shapes.generate({ difficulty: 3, rng: createRng(seed), age: 4 }).stones.every((s) => s.angle === 0)).toBe(true);
    }
    const turned = Array.from({ length: 50 }, (_, seed) => shapes.generate({ difficulty: 3, rng: createRng(seed), age: 5 })).some((p) => p.stones.some((s) => s.angle !== 0));
    expect(turned).toBe(true);
    // Within one bridge, two stones of the same form need not share a colour, and colours are not tied to forms across bridges.
    const pairs = new Set();
    for (let seed = 0; seed < 50; seed++) for (const s of shapes.generate({ difficulty: 1, rng: createRng(seed) }).stones) pairs.add(`${s.shape}:${s.color}`);
    expect(pairs.size).toBeGreaterThan(6);
  });
});

describe('stairs bridge', () => {
  it('each step is one unit longer than the one below; every step has its block; a wrong block is possible', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const d of [1, 2, 3]) {
        const p = orderSize.generate({ difficulty: d, rng: createRng(seed) });
        p.lengths.forEach((len, i) => {
          if (i) expect(len).toBe(p.lengths[i - 1] + 1);
          expect(p.blocks.some((b) => orderSize.check(p, i, b.id))).toBe(true);
        });
        expect(p.blocks.some((b) => !orderSize.check(p, 0, b.id))).toBe(true);
        expect(p.dots).toBe(d < 3); // rule 27: a length with its number on the lower levels
      }
    }
  });
});

describe('building-plan bridge', () => {
  it('the plan uses several kinds; every field has its tile; a wrong tile is possible; never mirrored', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const d of [1, 2, 3]) {
        const p = position.generate({ difficulty: d, rng: createRng(seed) });
        expect(p.plan.length).toBe(p.rows * p.cols);
        expect(new Set(p.plan).size).toBeGreaterThanOrEqual(2);
        const free = new Set(p.tiles.map((t) => t.id));
        p.plan.forEach((_, cell) => {
          const t = p.tiles.find((tl) => free.has(tl.id) && position.check(p, cell, tl.id));
          expect(t).toBeTruthy();
          free.delete(t.id);
        });
        expect(p.tiles.some((t) => !position.check(p, 0, t.id))).toBe(true);
        expect(p.mirrored).toBeUndefined();
      }
    }
    expect(position.generate({ difficulty: 3, rng: createRng(1) }).rows).toBe(2);
  });
});

describe('ball bridge', () => {
  it('level 1: one machine surely gives the colour, the other never can', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      const p = chance.generate({ difficulty: 1, rng: createRng(seed) });
      const c = p.gaps[0];
      expect(p.machines.map((m) => chanceOf(m, c)).sort()).toEqual([0, 1]);
    }
  });

  it('there is always a better machine for the first gap, and enough balls of every wanted colour', () => {
    for (let seed = 0; seed < SEEDS; seed++) {
      for (const d of [2, 3]) {
        const p = chance.generate({ difficulty: d, rng: createRng(seed) });
        const ps = p.machines.map((m) => chanceOf(m, p.gaps[0]));
        expect(Math.max(...ps)).toBeGreaterThan(Math.min(...ps));
        for (const c of new Set(p.gaps)) {
          const have = p.machines.reduce((a, m) => a + (m[c] ?? 0), 0);
          expect(have).toBeGreaterThanOrEqual(p.gaps.filter((g) => g === c).length);
        }
        if (d === 3) expect(p.machines.length).toBe(3);
      }
    }
  });

  it('the choice is measured, not the luck; three wrong balls in a row, and the better machine surely gives the colour', () => {
    const machines = [{ 0: 1, 1: 3 }, { 0: 3, 1: 1 }];
    expect(bestMachines(machines, 0)).toEqual([1]);
    expect(isMistake(machines, 0, 0)).toBe(true);
    expect(isMistake(machines, 1, 0)).toBe(false);
    const m = [{ 0: 1, 1: 9 }];
    expect(drawBall(m, 0, { random: () => 0.99, c: 0, force: true })).toBe(0);
    expect(m[0][0]).toBe(0);
    expect(drawBall([{ 1: 2 }], 0, { random: () => 0.1, c: 0, force: true })).toBe(1); // nothing to force
    expect(drawBall([{}], 0, { random: () => 0.5 })).toBeNull();
  });
});
