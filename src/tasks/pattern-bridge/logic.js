import config from '../../data/tasks/pattern-bridge.json';

/**
 * Pattern bridge: some planks of a bridge are missing. The planks follow a pattern
 * (AB, AAB, ABC, ...) and the child drags the matching plank into each gap.
 */
export const patternBridge = {
  id: 'pattern-bridge',
  skills: ['pattern'],
  attachTo: ['bridge'],
  helper: 'bridgeKeeper',
  needsSource: false,
  lines: { ask: ['helper.hello', 'bridge.ask'], thanks: 'bridge.thanks', other: ['bridge.hint', 'bridge.wrong'] },
  generate({ difficulty, rng }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const unit = rng.pick(lvl.units);
    const letters = [...new Set(unit)];
    const tokens = rng.shuffle(config.tokens.map((_, i) => i));
    const map = Object.fromEntries(letters.map((l, i) => [l, tokens[i]]));
    const sequence = Array.from({ length: lvl.length }, (_, i) => map[unit[i % unit.length]]);
    const gaps = Array.from({ length: lvl.missing }, (_, i) => lvl.length - lvl.missing + i);
    const needed = [...new Set(gaps.map((g) => sequence[g]))];
    const used = new Set(Object.values(map));
    const distractors = tokens.filter((t) => !needed.includes(t));
    // Prefer distractors that appear in the pattern: they make the child look at the order.
    distractors.sort((a, b) => Number(used.has(b)) - Number(used.has(a)));
    const choices = rng.shuffle([...needed, ...distractors].slice(0, Math.max(lvl.choices, needed.length)));
    return { unit, sequence, gaps, choices, tokens: config.tokens };
  },
  check(params, gapIndex, token) {
    return params.sequence[gapIndex] === token;
  },
};
