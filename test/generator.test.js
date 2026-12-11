import { describe, it, expect } from 'vitest';
import { generateMission } from '../src/core/generator.js';
import { createLearner } from '../src/core/learner.js';
import { Graph } from '../src/core/graph.js';
import { countCollect } from '../src/tasks/count-collect/logic.js';
import { patternBridge } from '../src/tasks/pattern-bridge/logic.js';
import template from '../src/data/missions/piko-lost.json';
import skills from '../src/data/skills.json';
import meadow from '../src/data/regions/meadow.json';
import forest from '../src/data/regions/forest.json';

const regions = { meadow, forest };
const taskTypes = [countCollect, patternBridge];
const gen = (learner, seed = 1) => generateMission({ template, regions, learner, taskTypes, skills, seed });

describe('mission generator', () => {
  it('starts the youngest with one station', () => {
    const m = gen(createLearner(skills));
    expect(m.layoutId).toBe('one-station');
    expect(Object.keys(m.tasks)).toHaveLength(1);
  });

  it('grows the network with experience', () => {
    const l = createLearner(skills);
    l.missionsCompleted = 2;
    expect(gen(l).layoutId).toBe('bridge-or-detour');
    l.missionsCompleted = 9;
    expect(gen(l).layoutId).toBe('station-then-choice');
  });

  it('is deterministic per seed and serialisable', () => {
    const l = createLearner(skills);
    expect(gen(l, 42)).toEqual(gen(l, 42));
    expect(JSON.parse(JSON.stringify(gen(l, 42)))).toEqual(gen(l, 42));
  });

  it('puts easier tasks on detours', () => {
    const l = createLearner(skills);
    l.missionsCompleted = 2;
    l.skills.count.level = 3;
    const m = gen(l);
    expect(m.tasks['t-s1'].difficulty).toBe(2);
  });

  it('the goal is unreachable until tasks are solved, then reachable', () => {
    for (let seed = 0; seed < 20; seed++) {
      const l = createLearner(skills);
      l.missionsCompleted = seed % 6;
      const m = gen(l, seed);
      const g = new Graph(m);
      const path = g.findPath(m.start, m.goal);
      expect(g.walkable(path, new Set()).blockedBy).not.toBeNull();
      const all = new Set(Object.keys(m.tasks));
      expect(g.walkable(g.findPath(m.start, m.goal, { solved: all }), all).blockedBy).toBeNull();
    }
  });
});

describe('task logic', () => {
  it('pattern bridge offers every needed token and gaps match the pattern', () => {
    for (let seed = 0; seed < 50; seed++) {
      const l = createLearner(skills);
      l.missionsCompleted = 3;
      l.skills.pattern.level = (seed % 3) + 1;
      const m = gen(l, seed);
      const t = m.tasks['t-e1'];
      for (const gap of t.params.gaps) expect(t.params.choices).toContain(t.params.sequence[gap]);
    }
  });
  it('count check', () => {
    expect(countCollect.check({ count: 3 }, 3)).toBe('ok');
    expect(countCollect.check({ count: 3 }, 2)).toBe('more');
    expect(countCollect.check({ count: 3 }, 4)).toBe('less');
  });
});
