import skills from './data/skills.json';
import template from './data/missions/piko-lost.json';
import meadow from './data/regions/meadow.json';
import forest from './data/regions/forest.json';
import { allTaskTypes } from './core/tasks.js';
import { generateMission } from './core/generator.js';
import { migrateLearner } from './core/learner.js';
import { initialLearner, newProfile } from './core/profiles.js';
import { addSeconds, isTimeUp } from './core/playtime.js';
import { randomSeed } from './core/random.js';
import { load, save, remove, device, useMemoryStorage } from './core/storage.js';

/**
 * App state: content data, the child profiles, and for the child who is playing
 * the learner model, the saved mission and the play time.
 * Content (missions, regions, skills, task levels, languages) is data under src/data.
 * Per-child data is stored under keys with the profile id.
 */
export const app = {
  skills,
  template,
  regions: { meadow, forest },
  profile: null,
  guest: false,
  learner: null,
  playtime: null,
  onExit: () => {},

  // ---------- profiles (always on the device) ----------

  profiles() {
    return device.load('profiles', []);
  },

  saveProfile(profile) {
    const list = this.profiles();
    const i = list.findIndex((p) => p.id === profile.id);
    if (i >= 0) list[i] = profile;
    else list.push(profile);
    return device.save('profiles', list);
  },

  deleteProfile(id) {
    device.save('profiles', this.profiles().filter((p) => p.id !== id));
    for (const k of ['learner', 'mission', 'playtime']) device.remove(`${k}.${id}`);
  },

  resetProgress(id) {
    device.remove(`learner.${id}`);
    device.remove(`mission.${id}`);
  },

  /** Learner model and play time of a profile, for the parent report. */
  reportFor(profile) {
    const stored = device.load(`learner.${profile.id}`);
    return {
      learner: stored ? migrateLearner(stored, skills) : initialLearner(skills, profile),
      playtime: device.load(`playtime.${profile.id}`, { days: {} }),
    };
  },

  timeUpFor(profile) {
    return isTimeUp(device.load(`playtime.${profile.id}`), profile.dailyMinutes);
  },

  // ---------- the child who plays ----------

  /** Selects who plays. A guest (a parent trying the game) leaves no data on the device. */
  useProfile(profile, { guest = false } = {}) {
    this.guest = guest;
    useMemoryStorage(guest);
    this.profile = profile ?? newProfile('guest');
    const stored = load(this.key('learner'));
    this.learner = stored ? migrateLearner(stored, skills) : initialLearner(skills, this.profile);
    this.playtime = load(this.key('playtime'), { days: {} });
  },

  key(name) {
    return `${name}.${this.profile.id}`;
  },

  saveLearner() {
    save(this.key('learner'), this.learner);
  },

  addPlaySeconds(seconds) {
    this.playtime = addSeconds(this.playtime, seconds);
    save(this.key('playtime'), this.playtime);
  },

  timeUp() {
    return !this.guest && isTimeUp(this.playtime, this.profile.dailyMinutes);
  },

  /**
   * Every round starts with a new mission. A round that was stopped early is not kept: leaving
   * the game (home button, closing the app) throws it away. Only the learning progress is saved.
   */
  newMission() {
    this.clearMission(); // also removes a round saved by an older version
    // The play-through tests (e2e/play.mjs) hand in a fixed map here.
    const given = globalThis.__pikoNextMission;
    if (given) {
      delete globalThis.__pikoNextMission;
      return given;
    }
    return generateMission({
      template,
      regions: this.regions,
      learner: this.learner,
      taskTypes: allTaskTypes(),
      skills,
      seed: randomSeed(),
      age: this.guest ? undefined : this.profile.age,
    });
  },

  clearMission() {
    remove(this.key('mission'));
  },
};
