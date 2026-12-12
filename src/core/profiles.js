/**
 * Child profiles. Everything stays on this device (localStorage), nothing goes to a server.
 *
 * Profile: { id, name, age, gender, avatar, countsTo, dailyMinutes, lang, createdAt }
 * lang:    the language the child plays in (a code from src/data/lang, such as 'de', 'en', 'ne')
 * avatar:  { type: 'animal', id } or { type: 'photo', data: 'data:image/jpeg;base64,...' }
 */
import { createLearner } from './learner.js';
import { languageCodes, defaultLanguage } from '../data/lang/index.js';

export const GENDERS = ['girl', 'boy', 'diverse', 'none'];
// The first six are drawn in code; the others are pictures from Kenney's Animal Pack (CC0).
export const ANIMALS = ['sheep', 'monkey', 'fox', 'rabbit', 'hedgehog', 'bear', 'panda', 'pig', 'penguin', 'elephant', 'giraffe', 'hippo', 'parrot', 'snake'];
export const LIMITS = { age: [2, 8], countsTo: [0, 20], dailyMinutes: [5, 120] };

export function newProfile(id = randomId(), lang = defaultLanguage) {
  return { id, name: '', age: 4, gender: 'none', avatar: { type: 'animal', id: 'sheep' }, countsTo: 3, dailyMinutes: 20, lang, createdAt: Date.now() };
}

/** Returns a list of problems (language keys); empty when the profile is valid. */
export function validateProfile(p) {
  const errors = [];
  if (!p.name || !p.name.trim()) errors.push('parent.error.name');
  if (p.name && p.name.length > 30) errors.push('parent.error.name');
  const inRange = (v, [a, b]) => Number.isInteger(v) && v >= a && v <= b;
  if (!inRange(p.age, LIMITS.age)) errors.push('parent.error.age');
  if (!inRange(p.countsTo, LIMITS.countsTo)) errors.push('parent.error.countsTo');
  if (!inRange(p.dailyMinutes, LIMITS.dailyMinutes)) errors.push('parent.error.minutes');
  if (!GENDERS.includes(p.gender)) errors.push('parent.error.gender');
  if (p.lang != null && !languageCodes.includes(p.lang)) errors.push('parent.error.lang');
  return errors;
}

/** A new child starts at the counting level that fits what the parents said. */
export function initialLearner(skills, profile) {
  const learner = createLearner(skills);
  if (learner.skills.count) {
    const n = profile.countsTo;
    learner.skills.count.level = n >= 10 ? 4 : n >= 6 ? 3 : n >= 4 ? 2 : 1;
  }
  return learner;
}

function randomId() {
  return Math.random().toString(36).slice(2, 10);
}
