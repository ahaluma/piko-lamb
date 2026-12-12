import { HELP } from './help.js';

/**
 * What the game knows about one child: a level per skill, and how the last tasks went.
 *
 * Three rules move a child, all counted per skill:
 *
 * - **Moving up.** A level is learned when three of the last four tasks at that level were
 *   clean (solved without help, at the first try) and those clean tasks fall on at least two
 *   different days. What still works the next day is really learned.
 * - **Coming back.** A learned level returns after 2, then 5, then 10 days (`review`). When it
 *   no longer works, the count starts again from the shortest gap.
 * - **Struggling.** After two tasks that ended with the emergency solution or on the detour,
 *   the same skill comes with smaller numbers (`eased`). Only after four such tasks the level
 *   goes down. A task above the child's level (a stretch) never costs anything.
 *
 * Skill state: { level, attempts, successes, recent, fails, eased, review }
 *   recent: the last tasks at the current level, [{ clean, day }], at most MASTERY.window
 *   fails:  failed tasks at the level since the last clean one
 *   review: null or { level, step, due } - the learned level, which gap is next, the day it is due
 * Days are whole local days (see `dayNumber`).
 */
export const LEARNER_VERSION = 2;
export const MASTERY = { window: 4, clean: 3, days: 2 };
export const REVIEW_DAYS = [2, 5, 10];
export const EASE_AFTER = 2;
export const DROP_AFTER = 4;
const HISTORY_MAX = 300;

/** A whole number per local day, so days can be compared and added. */
export function dayNumber(date = new Date()) {
  return Math.round(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000);
}

const newSkill = () => ({ level: 1, attempts: 0, successes: 0, recent: [], fails: 0, eased: false, review: null });

export function createLearner(skills) {
  const learner = { version: LEARNER_VERSION, missionsCompleted: 0, skills: {}, history: [] };
  for (const id of Object.keys(skills)) learner.skills[id] = newSkill();
  return learner;
}

/** Brings a stored learner up to date: new skills, and the fields older versions did not have. */
export function migrateLearner(learner, skills) {
  for (const id of Object.keys(skills)) learner.skills[id] = { ...newSkill(), ...learner.skills[id] };
  learner.history ??= [];
  learner.missionsCompleted ??= 0;
  learner.version = LEARNER_VERSION;
  return learner;
}

export function levelOf(learner, skill) {
  return learner.skills[skill]?.level ?? 1;
}

/** Whether the next task of this skill comes with smaller numbers. */
export function isEased(learner, skill) {
  return Boolean(learner.skills[skill]?.eased);
}

/** The learned levels that are due again today: [{ skill, level }]. */
export function dueReviews(learner, day = dayNumber()) {
  return Object.entries(learner.skills)
    .filter(([, st]) => st.review && st.review.due <= day)
    .map(([skill, st]) => ({ skill, level: st.review.level }));
}

/**
 * Records one finished task and applies the three rules.
 *
 * result: { skill, taskType, difficulty, solved, mistakes, maxHelp, role, eased }
 *   solved:   false when the child took another way
 *   maxHelp:  the highest help level reached (see help.js)
 *   eased:    the task came with smaller numbers; it does not count towards moving up
 */
export function recordTask(learner, skills, result, now = new Date()) {
  const st = learner.skills[result.skill];
  if (!st) return learner;
  const day = dayNumber(now);
  const maxLevel = skills[result.skill]?.maxLevel ?? 3;
  const difficulty = result.difficulty ?? st.level;
  const mistakes = result.mistakes ?? 0;
  const maxHelp = result.maxHelp ?? 0;
  const solved = Boolean(result.solved);
  const clean = solved && maxHelp === HELP.NONE && mistakes === 0;
  const failed = !solved || maxHelp >= HELP.SOLVE;

  st.attempts += 1;
  if (solved) st.successes += 1;

  // A task at or below a learned level is that level coming back; any other task at the
  // child's level or above counts towards moving up.
  const isReview = Boolean(st.review) && difficulty <= st.review.level;
  if (isReview) review(st, { clean, lost: failed || maxHelp >= HELP.TRY, day });
  if (difficulty >= st.level) {
    if (!isReview) st.recent = [...st.recent, { clean: clean && !result.eased, day }].slice(-MASTERY.window);
    if (clean) {
      st.fails = 0;
      st.eased = false;
    } else if (failed && difficulty === st.level) {
      st.fails += 1;
      if (st.fails >= EASE_AFTER) st.eased = true;
      if (st.fails >= DROP_AFTER) drop(st);
    }
    if (!isReview && hasLearned(st.recent)) learned(st, maxLevel, day);
  }

  learner.history.push({ skill: result.skill, taskType: result.taskType, difficulty, solved, mistakes, maxHelp, role: result.role ?? null, eased: Boolean(result.eased), at: now.getTime(), day });
  if (learner.history.length > HISTORY_MAX) learner.history.splice(0, learner.history.length - HISTORY_MAX);
  return learner;
}

/** Three of the last four clean, on at least two days. */
function hasLearned(recent) {
  const clean = recent.filter((r) => r.clean);
  return clean.length >= MASTERY.clean && new Set(clean.map((r) => r.day)).size >= MASTERY.days;
}

function learned(st, maxLevel, day) {
  st.review = { level: st.level, step: 0, due: day + REVIEW_DAYS[0] };
  if (st.level < maxLevel) st.level += 1;
  st.recent = [];
  st.fails = 0;
  st.eased = false;
}

function drop(st) {
  st.fails = 0;
  if (st.level === 1) return; // nothing below: the numbers stay small
  st.level -= 1;
  st.recent = [];
  st.eased = false;
  if (st.review && st.review.level >= st.level) st.review = null;
}

/** A learned level came back. Too early does not count; it only tells when it no longer works. */
function review(st, { clean, lost, day }) {
  if (lost) {
    st.review = { ...st.review, step: 0, due: day + 1 };
    return;
  }
  if (!clean || day < st.review.due) return;
  const step = st.review.step + 1;
  st.review = step < REVIEW_DAYS.length ? { ...st.review, step, due: day + REVIEW_DAYS[step] } : null;
}

export function completeMission(learner) {
  learner.missionsCompleted += 1;
  return learner;
}
