/**
 * The learner model belongs to the child, not to the world.
 * It drives the generator and is updated after every task.
 */
export const LEARNER_VERSION = 1;
const HISTORY_SIZE = 300; // enough for the progress chart per skill

export function createLearner(skills) {
  const learner = { version: LEARNER_VERSION, missionsCompleted: 0, skills: {}, history: [] };
  for (const id of Object.keys(skills)) learner.skills[id] = { level: 1, streak: 0, attempts: 0, successes: 0 };
  return learner;
}

/** Makes sure a stored learner knows every current skill (new skills can be added later). */
export function migrateLearner(stored, skills) {
  if (!stored || stored.version !== LEARNER_VERSION) return createLearner(skills);
  for (const id of Object.keys(skills)) {
    stored.skills[id] ??= { level: 1, streak: 0, attempts: 0, successes: 0 };
  }
  return stored;
}

export function levelOf(learner, skill) {
  return learner.skills[skill]?.level ?? 1;
}

/**
 * Records the outcome of one task.
 * - solved without help or mistakes twice in a row: level up
 * - needed a demonstration (help level 3+) or was abandoned with help: level down
 * - a stretch task (harder than the child's level): solved cleanly, level up to it; failed or
 *   avoided, no change
 */
export function recordTask(learner, skills, { skill, taskType, solved, mistakes = 0, maxHelp = 0, difficulty }) {
  const s = learner.skills[skill];
  const maxLevel = skills[skill]?.maxLevel ?? 3;
  s.attempts += 1;
  if (solved) s.successes += 1;

  if (difficulty != null && difficulty > s.level) {
    // A stretch task (the short route): solved cleanly, the child is at that level now;
    // otherwise nothing is lost, failing a stretch is allowed.
    if (solved && mistakes === 0 && maxHelp === 0) s.level = Math.min(maxLevel, difficulty);
    s.streak = 0;
  } else if (solved && mistakes === 0 && maxHelp === 0) {
    s.streak += 1;
    if (s.streak >= 2) {
      s.level = Math.min(maxLevel, s.level + 1);
      s.streak = 0;
    }
  } else if (maxHelp >= 3 || (!solved && maxHelp >= 2)) {
    s.level = Math.max(1, s.level - 1);
    s.streak = 0;
  } else {
    s.streak = 0;
  }

  learner.history.push({ skill, taskType, difficulty, solved, mistakes, maxHelp, at: Date.now() });
  if (learner.history.length > HISTORY_SIZE) learner.history.shift();
  return learner;
}

export function completeMission(learner) {
  learner.missionsCompleted += 1;
  return learner;
}
