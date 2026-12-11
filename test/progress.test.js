import { describe, it, expect } from 'vitest';
import { skillProgress, aloneShare } from '../src/core/progress.js';
import { createLearner, recordTask } from '../src/core/learner.js';
import skills from '../src/data/skills.json';

describe('learning progress per skill', () => {
  it('lists the tasks of one skill, oldest first, with level and outcome', () => {
    const h = [
      { skill: 'count', difficulty: 1, solved: true, maxHelp: 0, mistakes: 0, at: 1 },
      { skill: 'pattern', difficulty: 1, solved: true, maxHelp: 0, mistakes: 0, at: 2 },
      { skill: 'count', difficulty: 2, solved: true, maxHelp: 1, mistakes: 1, at: 3 },
      { skill: 'count', difficulty: 2, solved: true, maxHelp: 3, mistakes: 2, at: 4 },
      { skill: 'count', difficulty: 2, solved: false, maxHelp: 4, mistakes: 3, at: 5 },
    ];
    const p = skillProgress(h, 'count');
    expect(p.map((x) => x.outcome)).toEqual(['alone', 'hint', 'help', 'left']);
    expect(p.map((x) => x.level)).toEqual([1, 2, 2, 2]);
    expect(skillProgress(h, 'count', 2).map((x) => x.at)).toEqual([4, 5]);
    expect(aloneShare(p)).toBe(0.25);
    expect(aloneShare([])).toBeNull();
  });

  it('the learner keeps enough history for the chart', () => {
    const l = createLearner(skills);
    for (let i = 0; i < 250; i++) recordTask(l, skills, { skill: 'count', taskType: 'count-collect', difficulty: 1, solved: true, mistakes: 0, maxHelp: 0 });
    expect(skillProgress(l.history, 'count', 1000).length).toBe(250);
  });
});
