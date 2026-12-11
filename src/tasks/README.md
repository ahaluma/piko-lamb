# Task types

A task type is a folder with two files:

- `logic.js`: pure and testable. Exports `{ id, skills, attachTo, generate, check }`.
  `generate({ difficulty, rng, region })` returns plain, serialisable params.
  Difficulty tables live in `src/data/tasks/<id>.json`.
- `view.js`: the scene view, a subclass of `TaskView` (see `TaskView.js`). It is shown
  in `EncounterScene` on top of the landscape, in screen coordinates. It implements
  `pikoSpot`, `exitSpot`, `exitPath` (the way through the opened gate or over the bridge), `intro`, `activate` and `help(level)` for levels 1 to 3, and
  reports through `ctx.onActivity`, `ctx.onMistake`, `ctx.onProgress` and `ctx.onSolved`.

Register it in `index.js`. A mission template then asks for a skill at a place
(`station`, `bridge`, ...) and the generator picks a matching task type.
The core (graph, generator, learner model, help ladder) does not change.
