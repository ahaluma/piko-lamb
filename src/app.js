import skills from './data/skills.json';
import template from './data/missions/piko-lost.json';
import meadow from './data/regions/meadow.json';
import forest from './data/regions/forest.json';
import { allTaskTypes } from './core/tasks.js';
import { generateMission } from './core/generator.js';
import { migrateLearner, createLearner } from './core/learner.js';
import { randomSeed } from './core/random.js';
import { load, save, remove } from './core/storage.js';

/**
 * App state shared by the scenes: content data, the learner model and the saved mission.
 * Content (missions, regions, skills, task levels, languages) is data under src/data.
 */
export const app = {
  skills,
  template,
  regions: { meadow, forest },
  learner: null,

  init() {
    this.learner = migrateLearner(load('learner'), skills);
  },

  saveLearner() {
    save('learner', this.learner);
  },

  /** The child can leave at any time; the running mission is kept and resumed. */
  currentMission() {
    const saved = load('mission');
    if (saved && saved.templateId === template.id) return saved;
    const mission = generateMission({
      template,
      regions: this.regions,
      learner: this.learner,
      taskTypes: allTaskTypes(),
      skills,
      seed: randomSeed(),
    });
    this.saveMission(mission);
    return mission;
  },

  saveMission(mission) {
    save('mission', mission);
  },

  clearMission() {
    remove('mission');
  },

  /** Only reachable from the parent area. */
  resetAll() {
    this.learner = createLearner(skills);
    this.saveLearner();
    this.clearMission();
  },
};
