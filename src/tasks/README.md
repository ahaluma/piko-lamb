# Task types

A task type is the math part of a scene. It is played at a place (a gate, a bridge; see
`src/places/README.md`), which brings the structure, the helper, the thank-you and the way out.
Every task can be played at every place.

A task type is a folder with two files:

- `logic.js`: pure and testable. Exports `{ id, skills, attachTo, generate, check, lines, needsSource }`.
  `generate({ difficulty, rng, region })` returns plain, serialisable params.
  Difficulty tables live in `src/data/tasks/<id>.json`. `attachTo` lists the graph slots
  (`station`, `bridge`) it can be played at; `lines` the keys the helper says for it.
- `view.js`: the scene view, a subclass of `TaskView` (see `TaskView.js`). It draws only its own
  props, inside `ctx.area` (left of the child; low props along the bottom may reach
  `area.floorX1`). It talks through `ctx.helper` (`helperSay`, `helperCall`, always with
  `point`), reacts to `onHelperTap()`, implements `intro`, `activate` and `help(level)` for levels
  1 to 3, and reports through `ctx.onActivity`, `ctx.onMistake`, `ctx.onProgress` and
  `ctx.onSolved`. On success it says nothing: the place says thank you.

Lines are neutral ("I need five apples"). A place can phrase a line its own way with a key
`<place>.<key>` in the language files (the gate: "The ticket costs five apples").

Register it in `index.js`. A mission template then asks for a skill at a place and the
generator picks a matching task type. The core (graph, generator, learner model, help ladder)
does not change.

| Task           | Skill            | What the child does                                        |
|----------------|------------------|------------------------------------------------------------|
| count-collect  | count            | brings N items from the tree onto the tray                  |
| count-complete | complete         | some items are on the tray already; brings the rest         |
| count-numeral  | numeral-set      | as count-collect, the amount is shown as a digit with dots  |
| pattern-row    | pattern          | drags the plank that continues the pattern into each gap    |
| number-row     | number-sequence  | drags the missing number into each gap                      |
| balance        | compare-sets     | puts as many items of each kind into its basket as over there, until the seesaw is level |
