/**
 * The same three checks for every obstacle the game can build, played on the logic the way a
 * child plays:
 *
 * 1. The question shows without sound: what is wanted can be read off the task itself.
 * 2. A wrong answer is possible and is noticed at once.
 * 3. The right answer opens the way.
 *
 * A new obstacle adds one player below; the checks stay the same.
 */
import { describe, it, expect } from 'vitest';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';
import { createDoor, throwIn, press } from '../src/obstacles/door/logic.js';

const rows = (type) => ({
  question: (p) => p.gaps.length > 0 && p.sequence.length > p.gaps.length && p.gaps.every((g) => p.choices.includes(p.sequence[g])),
  wrong: (p) => {
    const bad = p.choices.find((c) => c !== p.sequence[p.gaps[0]]);
    return bad !== undefined && type.check(p, p.gaps[0], bad) === false;
  },
  right: (p) => p.gaps.every((g) => type.check(p, g, p.sequence[g])),
});

const PLAYERS = {
  door: () => ({
    question: (p) => p.display.spots.length === p.target && p.basket > 0,
    wrong: (p) => {
      const door = createDoor(p);
      for (let i = 0; i < p.target - p.already + 1; i++) throwIn(door);
      const r = press(door);
      return r.open === false && r.extra === 1 && door.mistakes === 1 && door.inside === p.already;
    },
    right: (p) => {
      const door = createDoor(p);
      for (let i = 0; i < p.target - p.already; i++) throwIn(door);
      return press(door).open;
    },
  }),
  planks: rows,
  seesaw: (type) => ({
    question: (p) => p.count > 0 && type.tilt(p, []) > 0, // the empty side is up: something is missing
    wrong: (p) => {
      const tooMany = p.pile.slice();
      return !type.solved(p, tooMany) && type.tilt(p, tooMany) < 0;
    },
    right: (p) => {
      const near = Object.entries(p.far).flatMap(([id, n]) => Array(n).fill(id));
      return near.every((id) => type.fits(p, id)) && type.solved(p, near) && type.tilt(p, near) === 0;
    },
  }),
};

describe('every obstacle: the question shows, a mistake is possible, the right answer opens', () => {
  const { catalog, skills, regions } = content;

  it('every obstacle of the catalog has a player here', () => {
    expect(Object.keys(PLAYERS).sort()).toEqual(Object.keys(catalog.obstacles).sort());
  });

  for (const [kind, player] of Object.entries(PLAYERS)) {
    const types = catalog.taskTypes().filter((t) => t.obstacles.includes(kind));
    for (const type of types) {
      it(`${kind} with ${type.id}`, () => {
        const play = player(type);
        for (let level = 1; level <= skills[type.skills[0]].maxLevel; level++)
          for (let seed = 0; seed < 100; seed++)
            for (const eased of [false, true]) {
              const p = type.generate({ difficulty: level, rng: createRng(seed), region: regions.meadow, age: 6, eased });
              const where = `level ${level} seed ${seed}${eased ? ' eased' : ''}`;
              expect(play.question(p), `question, ${where}`).toBe(true);
              expect(play.wrong(p), `wrong answer, ${where}`).toBe(true);
              expect(play.right(p), `right answer, ${where}`).toBe(true);
            }
      });
    }
  }
});
