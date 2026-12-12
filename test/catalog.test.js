import { describe, it, expect } from 'vitest';
import { createCatalog, checkCatalog } from '../src/core/catalog.js';
import { content } from '../src/content.js';
import { createRng } from '../src/core/random.js';

describe('the catalog of building blocks', () => {
  const { catalog, skills, regions } = content;

  it('is complete: every task trains known skills, every obstacle has a task and a known reward', () => {
    expect(checkCatalog(catalog, skills)).toEqual([]);
  });

  it('the first version has the automatic door, the plank bridge and the seesaw bridge', () => {
    expect(Object.keys(catalog.obstacles).sort()).toEqual(['door', 'planks', 'seesaw']);
    expect(catalog.obstacles.door).toMatchObject({ at: 'node', checks: 'button', reward: 'slide' });
    expect(catalog.obstacles.planks).toMatchObject({ at: 'bridge', checks: 'piece', reward: 'slide' });
    expect(catalog.obstacles.seesaw).toMatchObject({ at: 'bridge', checks: 'live', reward: 'slide' });
  });

  it('amounts are asked in the nodes; rows and comparing on the bridges', () => {
    const at = (where) => Object.keys(skills).filter((s) => catalog.taskTypesFor(s, where).length).sort();
    expect(at('node')).toEqual(['complete', 'count', 'numeral-set']);
    expect(at('bridge')).toEqual(['compare-sets', 'number-sequence', 'pattern']);
  });

  it('a task whose obstacle is not built yet is known but never chosen', () => {
    expect(catalog.taskType('shapes').obstacles).toEqual(['stones']);
    expect(catalog.taskTypesFor('shapes')).toEqual([]);
    expect(catalog.obstaclesFor(catalog.taskType('shapes'))).toEqual([]);
    expect(() => catalog.taskType('nothing')).toThrow();
  });

  it('every task type makes a task on each of its levels, the same for the same seed', () => {
    for (const type of catalog.taskTypes())
      for (let level = 1; level <= skills[type.skills[0]].maxLevel; level++) {
        const make = () => type.generate({ difficulty: level, rng: createRng(4), region: regions.forest, age: 5 });
        expect(make(), `${type.id} ${level}`).toEqual(make());
        expect(JSON.parse(JSON.stringify(make()))).toEqual(make());
      }
  });

  it('finds mistakes in a catalog', () => {
    const broken = createCatalog({
      obstacles: { door: { at: 'node', checks: 'button', reward: 'swing' }, moat: { at: 'sea', checks: 'never' } },
      playthings: {},
      taskTypes: [{ id: 'a', skills: ['flying'], obstacles: ['door'], generate() {} }, { id: 'a', skills: [], obstacles: [] }],
    });
    const problems = checkCatalog(broken, skills).join('\n');
    for (const part of ['registered twice', 'unknown skill flying', 'trains no skill', 'names no obstacle', 'cannot generate', 'at must be', 'unknown checks', 'unknown reward swing', 'moat has no task']) expect(problems).toContain(part);
  });
});
