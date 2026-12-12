import config from '../../data/tasks/shapes.json';

/**
 * Shape bridge: the deck is a row of plates, each with a hole in the form of a circle, square,
 * triangle or rectangle. Stones in those forms wait above the bridge; only the stone of the same
 * form and size fits into a hole. On level 2 one stone is too big or too small; on level 3 the
 * stones lie turned, and a hole takes a turned stone too (only from age 5).
 * The colours of the stones say nothing about their form, so the child looks at the form.
 */
export const shapes = {
  id: 'shapes',
  skills: ['shapes'],
  attachTo: ['bridge'],
  obstacles: ['deck'], // played on the place's missing deck (see PlaceView.obstacle)
  checks: 'piece', // every stone is checked as it is put in (concept rule 29)
  needsSource: false,
  lines: { ask: [], other: [] }, // wordless: the bridge's own line says it is broken (rule 28)
  generate({ difficulty, rng, age }) {
    const lvl = config.levels[difficulty] ?? config.levels[1];
    const forms = rng.shuffle(lvl.shapes).slice(0, lvl.holes);
    const holes = forms.map((shape) => ({ shape, size: rng.pick(lvl.sizes) }));
    const rotate = lvl.rotate && (age == null || age >= (lvl.rotateFromAge ?? 0));
    const kinds = holes.map((h) => ({ ...h }));
    for (let i = 0; i < lvl.extra; i++) {
      // A stone of a form that is there, in the other size: it looks right but does not fit.
      const h = rng.pick(holes);
      const other = Object.keys(config.sizes).find((s) => s !== h.size);
      kinds.push({ shape: h.shape, size: other });
    }
    const colors = rng.shuffle(config.colors);
    const stones = rng.shuffle(kinds).map((k, id) => ({
      id,
      ...k,
      color: colors[id % colors.length],
      angle: rotate && k.shape !== 'circle' ? rng.pick([-1, 1]) * rng.int(25, 45) : 0,
    }));
    return { holes, stones, sizes: config.sizes, rotate };
  },
  /** Does stone `stoneId` fit into hole `hole`? Same form, same size; the turn does not matter. */
  check(params, hole, stoneId) {
    const h = params.holes[hole];
    const s = params.stones[stoneId];
    return !!h && !!s && h.shape === s.shape && h.size === s.size;
  },
};
