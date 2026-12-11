import { describe, it, expect } from 'vitest';
import { generateMission } from '../src/core/generator.js';
import { createLearner } from '../src/core/learner.js';
import { isSkillOpen, openSkills } from '../src/core/skills.js';
import { createRng } from '../src/core/random.js';
import { countCollect, countComplete, countNumeral } from '../src/tasks/count-collect/logic.js';
import { patternBridge } from '../src/tasks/pattern-bridge/logic.js';
import { numberBridge } from '../src/tasks/number-bridge/logic.js';
import template from '../src/data/missions/piko-lost.json';
import skills from '../src/data/skills.json';
import meadow from '../src/data/regions/meadow.json';
import forest from '../src/data/regions/forest.json';
import de from '../src/data/lang/de.json';

const regions = { meadow, forest };
const taskTypes = [countCollect, countComplete, countNumeral, patternBridge, numberBridge];
const learnerWith = (levels = {}, missions = 10) => {
  const l = createLearner(skills);
  l.missionsCompleted = missions;
  for (const [k, v] of Object.entries(levels)) l.skills[k].level = v;
  return l;
};
const skillsUsed = (learner, age, n = 150) => {
  const used = new Set();
  for (let seed = 0; seed < n; seed++) {
    const m = generateMission({ template, regions, learner, taskTypes, skills, seed, age });
    for (const t of Object.values(m.tasks)) used.add(t.skill);
  }
  return used;
};

describe('skill tree', () => {
  it('every needed skill exists and has a name for the parents', () => {
    for (const [id, s] of Object.entries(skills)) {
      for (const n of s.needs) expect(skills[n], `${id} needs ${n}`).toBeDefined();
      expect(de[s.nameKey], s.nameKey).toBeTruthy();
    }
  });

  it('opens a new skill only when counting is at level 2 and the child is old enough', () => {
    expect(openSkills(skills, learnerWith(), 5).sort()).toEqual(['count', 'pattern']);
    expect(openSkills(skills, learnerWith({ count: 2 }), 3).sort()).toEqual(['count', 'pattern']);
    expect(openSkills(skills, learnerWith({ count: 2 }), 4).sort()).toEqual(['complete', 'count', 'number-sequence', 'numeral-set', 'pattern']);
    expect(openSkills(skills, learnerWith({ count: 2 })).length).toBe(5); // age unknown
  });

  it('keeps a skill open once the child has played it', () => {
    const l = learnerWith({ count: 2 });
    l.skills.complete.attempts = 1;
    l.skills.count.level = 1; // counting dropped back
    expect(isSkillOpen(skills, l, 'complete', 4)).toBe(true);
    expect(isSkillOpen(skills, l, 'numeral-set', 4)).toBe(false);
  });

  it('the generator uses only open skills', () => {
    expect([...skillsUsed(learnerWith(), 5)].sort()).toEqual(['count', 'pattern']);
    expect([...skillsUsed(learnerWith({ count: 2 }), 5)].sort()).toEqual(['complete', 'count', 'number-sequence', 'numeral-set', 'pattern']);
  });
});

describe('complete (count-complete)', () => {
  it('leaves at least one item to bring and enough items on the tree', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const d of [1, 2, 3]) {
        const p = countComplete.generate({ difficulty: d, rng: createRng(seed), region: meadow });
        expect(p.prefilled).toBeGreaterThanOrEqual(1);
        expect(p.prefilled).toBeLessThan(p.count);
        expect(p.items).toBeGreaterThan(p.count - p.prefilled);
        expect(p.count).toBeLessThanOrEqual(6);
      }
    }
  });
});

describe('digit and amount (count-numeral)', () => {
  it('says the number only on level 1 and stays within 1 to 6', () => {
    for (let seed = 0; seed < 100; seed++) {
      for (const d of [1, 2, 3]) {
        const p = countNumeral.generate({ difficulty: d, rng: createRng(seed), region: forest });
        expect(p.numeral).toBe(true);
        expect(p.sayNumber).toBe(d === 1);
        expect(p.count).toBeGreaterThanOrEqual(1);
        expect(p.count).toBeLessThanOrEqual(6);
        expect(p.items).toBeGreaterThan(p.count);
      }
    }
  });
});

describe('number sequence (number-bridge)', () => {
  it('builds numbers in order with valid gaps and a right plank among the choices', () => {
    for (let seed = 0; seed < 300; seed++) {
      for (const d of [1, 2, 3]) {
        const p = numberBridge.generate({ difficulty: d, rng: createRng(seed) });
        const nums = p.sequence.map((i) => p.tokens[i].number);
        nums.forEach((n, i) => i && expect(n).toBe(nums[i - 1] + 1));
        expect(Math.max(...nums)).toBeLessThanOrEqual(10);
        expect(p.gaps).not.toContain(0);
        for (let i = 1; i < p.gaps.length; i++) expect(p.gaps[i] - p.gaps[i - 1]).toBeGreaterThan(1);
        for (const g of p.gaps) expect(p.choices).toContain(p.sequence[g]);
        expect(new Set(p.choices).size).toBe(p.choices.length);
        expect(p.choices.length).toBe(d === 1 ? 2 : 3);
        if (d === 1) expect(p.tokens[0].dots).toBe(true);
        if (d === 1) expect(Math.max(...p.choices.map((c) => p.tokens[c].number))).toBeLessThanOrEqual(5);
        for (const g of p.gaps) expect(numberBridge.check(p, g, p.sequence[g])).toBe(true);
      }
    }
  });
});
