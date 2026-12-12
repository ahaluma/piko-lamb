import { describe, it, expect } from 'vitest';
import { generateMission, validateMission, pickStage, minTasks, startSize } from '../src/core/generator.js';
import { createLearner } from '../src/core/learner.js';
import { Graph } from '../src/core/graph.js';
import { createCatalog } from '../src/core/catalog.js';
import { dayNumber, recordTask } from '../src/core/learner.js';
import { content } from '../src/content.js';
import { matchAmount } from '../src/tasks/amounts/logic.js';
import { patternRow } from '../src/tasks/pattern-row/logic.js';
import obstacles from '../src/data/obstacles.json';
import playthings from '../src/data/playthings.json';
import template from '../src/data/missions/piko-lost.json';
import skills from '../src/data/skills.json';
import meadow from '../src/data/regions/meadow.json';
import forest from '../src/data/regions/forest.json';

const regions = { meadow, forest };
// Two skills only, so the rules can be checked exactly: counting at the door, patterns on the planks.
const catalog = createCatalog({ obstacles, playthings, taskTypes: [matchAmount, patternRow] });
const DAY = dayNumber(new Date(2026, 0, 10));
const gen = (learner, seed = 1, age, day = DAY) => generateMission({ template, regions, learner, catalog, skills, seed, age, day });

const learnerAt = (missions, levels = {}) => {
  const l = createLearner(skills);
  l.missionsCompleted = missions;
  for (const [k, v] of Object.entries(levels)) l.skills[k].level = v;
  return l;
};
const many = (fn, n = 200) => {
  for (let seed = 0; seed < n; seed++) fn(seed);
};

describe('mission generator', () => {
  it('starts the youngest with one village', () => {
    many((seed) => {
      const m = gen(learnerAt(0), seed);
      expect(Object.keys(m.tasks)).toHaveLength(1);
      expect(m.choices).toHaveLength(0);
    }, 30);
  });

  it('grows the network with experience', () => {
    const size = (missions) => {
      let nodes = 0;
      many((seed) => (nodes += gen(learnerAt(missions), seed).nodes.length), 50);
      return nodes / 50;
    };
    const sizes = [0, 2, 4, 7, 10].map(size);
    for (let i = 1; i < sizes.length; i++) expect(sizes[i]).toBeGreaterThan(sizes[i - 1]);
    expect(gen(learnerAt(2)).choices).toHaveLength(1);
    many((seed) => expect(gen(learnerAt(10), seed).choices.length).toBeGreaterThanOrEqual(1), 30);
  });

  it('gets one step smaller after a child struggled', () => {
    const l = learnerAt(4);
    expect(pickStage(template, l).minMissions).toBe(4);
    l.history.push({ skill: 'count', solved: true, maxHelp: 3 }, { skill: 'count', solved: false, maxHelp: 4 });
    expect(pickStage(template, l).minMissions).toBe(2);
  });

  it('starts bigger for older children: up to 4 one obstacle, 5 two, from 6 three', () => {
    const fresh = learnerAt(0);
    const obstacles = (age) => pickStage(template, fresh, age).options.map((o) => o.length);
    expect(obstacles(undefined)).toEqual([1]);
    expect(obstacles(3)).toEqual([1]);
    expect(obstacles(4)).toEqual([1]);
    expect(obstacles(5).every((n) => n === 2)).toBe(true);
    expect(obstacles(6).every((n) => n === 3)).toBe(true);
    expect(obstacles(8).every((n) => n === 3)).toBe(true);
    // Growth with the rounds still goes on from there.
    expect(pickStage(template, learnerAt(10), 5).minMissions).toBe(10);
  });

  it('every generated round is valid: fewer places on the short route, nothing overlaps', () => {
    for (const missions of [0, 2, 4, 7, 10, 20])
      many((seed) => {
        const m = gen(learnerAt(missions, { count: (seed % 3) + 1, pattern: ((seed + 1) % 3) + 1 }), seed);
        expect(validateMission(m), `missions ${missions}, seed ${seed}`).toEqual([]);
      });
  });

  it('the short route has fewer places, the detour at least two more, and an easier task', () => {
    many((seed) => {
      const m = gen(learnerAt(7, { count: 3, pattern: 3 }), seed);
      for (const ch of m.choices) {
        expect(ch.detour.nodes.length - ch.short.nodes.length).toBeGreaterThanOrEqual(2);
        for (const t of ch.detour.taskIds) expect(m.tasks[t].difficulty).toBeLessThan(m.tasks[ch.short.taskId].difficulty);
      }
    });
  });

  it('the short route is a stretch: a little harder than the child, or a new skill', () => {
    many((seed) => {
      const l = learnerAt(7, { count: 2, pattern: 1 });
      l.skills.count.attempts = 3; // count is known, pattern still new
      const m = gen(l, seed);
      for (const ch of m.choices) {
        const t = m.tasks[ch.short.taskId];
        expect(t.role).toBe('stretch');
        if (t.skill === 'count') expect(t.difficulty).toBe(3);
        else expect(l.skills[t.skill].attempts).toBe(0);
        for (const id of ch.detour.taskIds) {
          expect(m.tasks[id].role).toBe('easy');
          expect(m.tasks[id].difficulty).toBeLessThanOrEqual(l.skills[m.tasks[id].skill].level);
        }
      }
      for (const t of Object.values(m.tasks).filter((x) => x.role === 'village')) expect(t.difficulty).toBe(l.skills[t.skill].level);
    }, 100);
  });

  it('every round is valid when one skill is at its top level and another is new', () => {
    for (const age of [3, 6])
      many((seed) => {
        const l = learnerAt(10, { count: 5 });
        l.skills.count.attempts = 5;
        const m = gen(l, seed, age);
        expect(m.size).toBe(pickStage(template, l, age).options.find((o) => o.length === m.size)?.length);
        expect(validateMission(m)).toEqual([]);
      }, 50);
  });

  it('the round size is the least number of tasks to the goal, and the detour costs more tasks', () => {
    for (const missions of [0, 2, 4, 7, 10])
      for (const age of [3, 5, 6])
        many((seed) => {
          const m = gen(learnerAt(missions), seed, age);
          const stage = pickStage(template, learnerAt(missions), age);
          const size = Math.min(...stage.options.map((o) => o.length));
          expect(m.minTasks).toBe(minTasks(m));
          expect(m.minTasks).toBe(m.size);
          expect(m.minTasks).toBeGreaterThanOrEqual(size);
          expect(m.minTasks).toBeGreaterThanOrEqual(startSize(template, age));
          for (const ch of m.choices) {
            expect(ch.detour.taskIds.length).toBe(2);
            // From the crossing to the join: the short route costs 1 task, the detour 2.
            expect(minTasks(m, ch.crossing, ch.join)).toBe(1);
          }
          // Every detour costs one task more than its short route: the way over all detours
          // needs minTasks + choices tasks; in all there are minTasks + 2 per choice.
          expect(Object.keys(m.tasks)).toHaveLength(m.minTasks + 2 * m.choices.length);
        }, 20);
  });

  it('the graph agrees: avoiding the short task leads over the detour with more places', () => {
    many((seed) => {
      const m = gen(learnerAt(4), seed);
      const g = new Graph(m);
      const all = new Set(Object.keys(m.tasks));
      for (const ch of m.choices) {
        const viaShort = g.findPath(ch.crossing, ch.join, { solved: all });
        const viaDetour = g.findPath(ch.crossing, ch.join, { solved: all, avoidTask: ch.short.taskId });
        expect(viaShort).toEqual(ch.short.nodes);
        expect(viaDetour).toEqual(ch.detour.nodes);
        expect(viaShort.length).toBeLessThan(viaDetour.length);
      }
    }, 100);
  });

  it('validateMission catches a broken rule', () => {
    const m = gen(learnerAt(2), 3);
    const ch = m.choices[0];
    ch.detour.nodes = ch.short.nodes.slice(); // pretend the detour is as short
    expect(validateMission(m).some((p) => p.includes('fewer places'))).toBe(true);
    const m2 = gen(learnerAt(2), 3);
    m2.choices[0].detour.taskIds = m2.choices[0].detour.taskIds.slice(0, 1); // detour as cheap as the short route
    expect(validateMission(m2).some((p) => p.includes('more tasks'))).toBe(true);
  });

  it('is deterministic per seed and serialisable', () => {
    const l = learnerAt(7);
    expect(gen(l, 42)).toEqual(gen(l, 42));
    expect(JSON.parse(JSON.stringify(gen(l, 42)))).toEqual(gen(l, 42));
  });

  it('the goal is unreachable until tasks are solved, then reachable', () => {
    many((seed) => {
      const m = gen(learnerAt(seed % 12), seed);
      const g = new Graph(m);
      const path = g.findPath(m.start, m.goal);
      expect(g.walkable(path, new Set()).blockedBy).not.toBeNull();
      const all = new Set(Object.keys(m.tasks));
      expect(g.walkable(g.findPath(m.start, m.goal, { solved: all }), all).blockedBy).toBeNull();
    }, 60);
  });
});

describe('nodes, obstacles and playthings', () => {
  it('a village holds its obstacle, a bridge is one; each has a task it can carry and a slide behind it', () => {
    const kinds = { node: new Set(), bridge: new Set() };
    many((seed) => {
      const m = gen(learnerAt(10, { count: 2, pattern: 2 }), seed);
      const found = [];
      for (const n of m.nodes) {
        if (n.type === 'village') expect(n.obstacles.length).toBeGreaterThanOrEqual(1);
        else expect(n.obstacles).toBeUndefined();
        for (const o of n.obstacles ?? []) found.push(['node', o, n.id]);
      }
      for (const e of m.edges) {
        expect(Boolean(e.obstacle)).toBe(e.type === 'bridge');
        if (e.obstacle) found.push(['bridge', e.obstacle, e.id]);
      }
      expect(found.map(([, o]) => o.taskId).sort()).toEqual(Object.keys(m.tasks).sort());
      for (const [at, o, where] of found) {
        const t = m.tasks[o.taskId];
        expect(obstacles[o.kind].at).toBe(at);
        expect(t.obstacle).toBe(o.kind);
        expect(t.at).toBe(where);
        expect(catalog.taskType(t.type).obstacles).toContain(o.kind);
        expect(o.reward).toBe('slide');
        expect(playthings.slide.kinds).toContain(o.slide);
        kinds[at].add(`${o.kind}:${t.type}`);
      }
    });
    // Amounts belong in the villages, rows on the bridges.
    expect([...kinds.node]).toEqual(['door:match-amount']);
    expect([...kinds.bridge]).toEqual(['planks:pattern-row']);
  });

  it('the last obstacle of every village is the automatic door', () => {
    many((seed) => {
      const m = generateMission({ template, regions, learner: learnerAt(seed % 12, { count: 2 }), catalog: content.catalog, skills, seed, age: 6, day: DAY });
      for (const n of m.nodes.filter((x) => x.type === 'village')) expect(n.obstacles.at(-1).kind).toBe('door');
      expect(validateMission(m)).toEqual([]);
    });
  });

  it('there are 7 to 10 kinds of slide and the rounds use them all', () => {
    expect(playthings.slide.kinds.length).toBeGreaterThanOrEqual(7);
    expect(playthings.slide.kinds.length).toBeLessThanOrEqual(10);
    const used = new Set();
    many((seed) => {
      const m = gen(learnerAt(10), seed);
      for (const n of m.nodes) for (const o of n.obstacles ?? []) used.add(o.slide);
      for (const e of m.edges) if (e.obstacle) used.add(e.obstacle.slide);
    });
    expect([...used].sort()).toEqual([...playthings.slide.kinds].sort());
  });
});

describe('learned things come back, and struggling makes the numbers smaller', () => {
  const learned = () => {
    const l = learnerAt(7, { count: 2 });
    l.skills.count.attempts = 6;
    l.skills.count.review = { level: 1, step: 0, due: DAY };
    return l;
  };

  it('a level that is due again is asked on the easy detour', () => {
    let rounds = 0;
    many((seed) => {
      const m = gen(learned(), seed);
      const reviews = Object.values(m.tasks).filter((t) => t.review);
      expect(reviews.length).toBeLessThanOrEqual(1); // once per round
      for (const t of reviews) {
        expect(t.skill).toBe('count');
        expect(t.difficulty).toBe(1);
      }
      if (m.choices.length) {
        rounds += 1;
        expect(reviews.map((t) => t.role)).toEqual(['easy']);
      }
    }, 100);
    expect(rounds).toBeGreaterThan(50);
  });

  it('nothing comes back before it is due', () => {
    many((seed) => {
      const m = gen(learned(), seed, undefined, DAY - 1);
      expect(Object.values(m.tasks).some((t) => t.review)).toBe(false);
    }, 50);
  });

  it('a small round without a detour brings it back at the village, about every second round', () => {
    const l = learned();
    l.missionsCompleted = 0;
    let reviews = 0;
    many((seed) => (reviews += Object.values(gen(l, seed).tasks).filter((t) => t.review).length), 200);
    expect(reviews).toBeGreaterThan(60);
    expect(reviews).toBeLessThan(140);
  });

  it('after two failed tasks the task at the child\'s level is eased; a stretch never is', () => {
    const l = learnerAt(4, { count: 2 });
    for (let i = 0; i < 2; i++) recordTask(l, skills, { skill: 'count', difficulty: 2, solved: false, maxHelp: 4 }, new Date(2026, 0, 9));
    many((seed) => {
      for (const t of Object.values(gen(l, seed).tasks).filter((x) => x.skill === 'count')) {
        expect(t.eased, `${t.role} at ${t.difficulty}`).toBe(t.difficulty === 2);
        if (t.eased) expect(t.params.target).toBeLessThanOrEqual(3); // level 2 asks 2 to 5, eased 2 to 3
      }
    }, 100);
  });
});

describe('task logic', () => {
  it('pattern bridge offers every needed token and gaps match the pattern', () => {
    for (let seed = 0; seed < 50; seed++) {
      const m = gen(learnerAt(7, { pattern: (seed % 3) + 1 }), seed);
      for (const t of Object.values(m.tasks).filter((x) => x.type === 'pattern-row'))
        for (const gap of t.params.gaps) expect(t.params.choices).toContain(t.params.sequence[gap]);
    }
  });
});
