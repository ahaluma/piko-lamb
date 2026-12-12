import { content } from './content.js';
import { generateMission } from './core/generator.js';
import { migrateLearner, recordTask, completeMission } from './core/learner.js';
import { createBackpack } from './core/backpack.js';
import { initialLearner, newProfile } from './core/profiles.js';
import { addSeconds, isTimeUp } from './core/playtime.js';
import { randomSeed } from './core/random.js';
import { load, save, device, useMemoryStorage } from './core/storage.js';

/** What is stored per child, each under "<name>.<profile id>". */
const CHILD_KEYS = ['learner', 'playtime', 'backpack'];

/**
 * App state: the child profiles, and for the child who is playing the learner model, the
 * backpack and the play time. The content (missions, regions, skills, tasks) is in content.js.
 * A round is never stored: leaving the game throws it away, only the learning progress stays.
 */
export const app = {
  ...content,
  profile: null,
  guest: false,
  learner: null,
  backpack: null,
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
    for (const k of CHILD_KEYS) device.remove(`${k}.${id}`);
  },

  resetProgress(id) {
    device.remove(`learner.${id}`);
    device.remove(`backpack.${id}`);
  },

  /** Learner model and play time of a profile, for the parent report. */
  reportFor(profile) {
    const stored = device.load(`learner.${profile.id}`);
    return {
      learner: stored ? migrateLearner(stored, this.skills) : initialLearner(this.skills, profile),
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
    this.learner = stored ? migrateLearner(stored, this.skills) : initialLearner(this.skills, this.profile);
    this.backpack = load(this.key('backpack')) ?? createBackpack();
    this.playtime = load(this.key('playtime'), { days: {} });
  },

  key(name) {
    return `${name}.${this.profile.id}`;
  },

  saveLearner() {
    save(this.key('learner'), this.learner);
  },

  saveBackpack() {
    save(this.key('backpack'), this.backpack);
  },

  addPlaySeconds(seconds) {
    this.playtime = addSeconds(this.playtime, seconds);
    save(this.key('playtime'), this.playtime);
  },

  timeUp() {
    return !this.guest && isTimeUp(this.playtime, this.profile.dailyMinutes);
  },

  /**
   * A round is over: the learner model gets what the child did at each obstacle (the results of
   * the round), the round is counted, and all of it is kept on the device.
   */
  finishRound(results = [], now = new Date()) {
    for (const result of results) recordTask(this.learner, this.skills, result, now);
    completeMission(this.learner);
    this.saveLearner();
  },

  /** Every round is a new mission, made for this child today. */
  newMission(seed = randomSeed()) {
    return generateMission({
      template: this.template,
      regions: this.regions,
      learner: this.learner,
      catalog: this.catalog,
      skills: this.skills,
      seed,
      age: this.guest ? undefined : this.profile.age,
    });
  },
};
