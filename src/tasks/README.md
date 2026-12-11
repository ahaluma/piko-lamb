# Task types

A task type is a folder with two files:

- `logic.js`: pure and testable. Exports `{ id, skills, attachTo, generate, check }`.
  `generate({ difficulty, rng, region })` returns plain, serialisable params.
  Difficulty tables live in `src/data/tasks/<id>.json`.
- `view.js`: the Phaser presentation, a subclass of `TaskView` (see `TaskView.js`).
  It implements `activate`, `deactivate`, `help(level)` for levels 1 to 3,
  `zone`, `focusBounds`, `reservedSpots` and `showSolved`, and reports through
  `ctx.onActivity`, `ctx.onMistake`, `ctx.onProgress` and `ctx.onSolved`.

Register it in `index.js`. A mission template then asks for a skill at a place
(`station`, `bridge`, ...) and the generator picks a matching task type.
The core (graph, generator, learner model, help ladder) does not change.
