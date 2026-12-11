/**
 * What is said at the start and at the end of a round. Few words: the pictures tell the story.
 *
 * - The controls ("tap here") are explained only in the first TUTORIAL_ROUNDS rounds of a child.
 * - Later rounds start with one short line; a resumed round starts without words.
 * - At the end the family hops for joy, and only a thank-you is said.
 */
export const TUTORIAL_ROUNDS = 2;

export function introLines({ missionsCompleted = 0, resumed = false } = {}) {
  if (resumed) return [];
  if (missionsCompleted < TUTORIAL_ROUNDS) return ['intro.lost', 'intro.parents', 'intro.tap'];
  return ['intro.parents'];
}

export const END_LINES = ['end.thanks'];
