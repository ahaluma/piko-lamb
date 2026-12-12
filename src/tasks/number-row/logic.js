import config from '../../data/tasks/number-row.json';

/**
 * Number row: the planks of a row are numbered in order (1, 2, _, 4, 5) and some are
 * missing. The child drags the plank with the missing number into each gap.
 * Level 1 shows dots on the planks, later levels show digits.
 *
 * The params have the same shape as pattern-row (sequence of token indices, gaps, choices,
 * tokens), so the row view can be shared.
 */
export const numberRow = {
  id: 'number-row',
  skills: ['number-sequence'],
  attachTo: ['bridge'],
  obstacles: ['deck'], // played on the place's missing deck (see PlaceView.obstacle)
  checks: 'piece', // every plank is checked as it is put in (concept rule 29)
  needsSource: false,
  lines: { ask: [], other: [] }, // wordless: the bridge's own line says it is broken (rule 28)
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const first = rng.int(lvl.firstMin, lvl.firstMax);
    const numbers = Array.from({ length: lvl.length }, (_, i) => first + i);
    // Tokens are the numbers 1 to 10; token index = number - 1.
    const tokens = Array.from({ length: 10 }, (_, i) => ({ number: i + 1, dots: lvl.dots }));
    const sequence = numbers.map((n) => n - 1);
    // Gaps never at the very start (the child needs a number to count from) and never side by side.
    const gaps = [];
    for (const i of rng.shuffle(numbers.map((_, i) => i).filter((i) => i > 0))) {
      if (gaps.length >= lvl.missing) break;
      if (gaps.some((g) => Math.abs(g - i) < 2)) continue;
      gaps.push(i);
    }
    gaps.sort((a, b) => a - b);
    const needed = [...new Set(gaps.map((g) => sequence[g]))];
    // Distractors are close numbers, so the child has to count and cannot just guess.
    const maxToken = lvl.dots ? 5 : 10;
    const near = [];
    for (const d of [1, -1, 2, -2, 3, -3]) {
      for (const tok of needed) {
        const c = tok + d;
        if (c >= 0 && c < maxToken && !needed.includes(c) && !near.includes(c)) near.push(c);
      }
    }
    const choices = rng.shuffle([...needed, ...near.slice(0, Math.max(0, lvl.choices - needed.length))]);
    return { unit: '', numbers: true, sequence, gaps, choices, tokens };
  },
  check(params, gapIndex, token) {
    return params.sequence[gapIndex] === token;
  },
};
