import { describe, it, expect } from 'vitest';
import { createLearner, recordTask, migrateLearner } from '../src/core/learner.js';

const skills = { count: { maxLevel: 3 }, pattern: { maxLevel: 3 } };

describe('learner model', () => {
  it('levels up after two clean successes', () => {
    const l = createLearner(skills);
    recordTask(l, skills, { skill: 'count', solved: true });
    expect(l.skills.count.level).toBe(1);
    recordTask(l, skills, { skill: 'count', solved: true });
    expect(l.skills.count.level).toBe(2);
  });
  it('levels down after a demonstration', () => {
    const l = createLearner(skills);
    l.skills.count.level = 3;
    recordTask(l, skills, { skill: 'count', solved: true, maxHelp: 3 });
    expect(l.skills.count.level).toBe(2);
  });
  it('never goes above max or below 1', () => {
    const l = createLearner(skills);
    for (let i = 0; i < 10; i++) recordTask(l, skills, { skill: 'pattern', solved: true });
    expect(l.skills.pattern.level).toBe(3);
    for (let i = 0; i < 10; i++) recordTask(l, skills, { skill: 'pattern', solved: false, maxHelp: 4 });
    expect(l.skills.pattern.level).toBe(1);
  });
  it('a failed or avoided stretch task costs no level; a clean one moves the child up to it', () => {
    const l = createLearner(skills);
    l.skills.count.level = 2;
    recordTask(l, skills, { skill: 'count', solved: false, maxHelp: 4, difficulty: 3 });
    expect(l.skills.count.level).toBe(2);
    recordTask(l, skills, { skill: 'count', solved: true, maxHelp: 3, difficulty: 3 });
    expect(l.skills.count.level).toBe(2);
    recordTask(l, skills, { skill: 'count', solved: true, difficulty: 3 });
    expect(l.skills.count.level).toBe(3);
  });
  it('records every outcome: solved, solved with help, avoided', () => {
    const l = createLearner(skills);
    recordTask(l, skills, { skill: 'count', solved: true });
    recordTask(l, skills, { skill: 'count', solved: true, maxHelp: 2 });
    recordTask(l, skills, { skill: 'count', solved: false, maxHelp: 4 });
    expect(l.history.map((h) => [h.solved, h.maxHelp])).toEqual([[true, 0], [true, 2], [false, 4]]);
  });
  it('adds new skills to a stored learner', () => {
    const l = createLearner({ count: { maxLevel: 3 } });
    migrateLearner(l, skills);
    expect(l.skills.pattern.level).toBe(1);
  });
});
