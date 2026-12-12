# Task types

A task type is the math part of a scene. It is played at a place (a gate, a bridge; see
`src/places/README.md`), which brings the structure, its building blocks, a silent reward and the way out.
A task is played on the place's one broken part (its fixture) and brings its own setup:
the count tasks fill the gate's ticket machine from a backpack, the rows lay their planks as
the bridge's deck, the seesaw spans the river as the bridge. `fixtures` in the logic names the
fixtures a task can be played on; `attachTo` may only list places that have one of them.

A task type is a folder with two files:

- `logic.js`: pure and testable. Exports `{ id, skills, attachTo, fixtures, generate, check, lines, needsSource }`.
  `generate({ difficulty, rng, region })` returns plain, serialisable params.
  Difficulty tables live in `src/data/tasks/<id>.json`. `attachTo` lists the graph slots
  (`station`, `bridge`) it can be played at; `lines` the keys Piko says for it.
- `view.js`: the scene view, a subclass of `TaskView` (see `TaskView.js`). It draws only its own
  props, inside `ctx.area` (left of the child; low props along the bottom may reach
  `area.floorX1`). It is played on the fixture: the place's machine (`ctx.panel`) or deck
  (`ctx.deck`, `{ x0, x1, y }`). It makes things draggable with the shared block
  `draggable(this, obj, entry, { radius, lift, canDrag, onStart, targets, onDrop })` from
  `src/view/drag.js`: the task lists its drop targets (`target.circle`, `target.box`) and
  decides what a drop on one means; the block finds the target and handles grab, activity and
  the hit area. Piko says its question through `this.say(key, { point })`, always with
  `point`, so the things the line is about glow. It implements `intro`, `activate` and
  `help(level)` for levels 1 to 3, and reports through `ctx.onActivity`, `ctx.onMistake`,
  `ctx.onProgress` and `ctx.onSolved`. The child does the task alone, so it must be possible to
  get it wrong, and a mistake goes to `ctx.onMistake`. On success it says nothing: the place
  rewards silently.

Lines are neutral ("We need five apples."). A place can phrase a line its own way with a key
`<place>.<key>` in the language files (the gate: "The ticket costs five apples").

Register it in `index.js`. A mission template then asks for a skill at a place and the
generator picks a matching task type. The core (graph, generator, learner model, help ladder)
does not change.

| Task           | Skill            | What the child does                                        |
|----------------|------------------|------------------------------------------------------------|
| count-collect  | count            | picks N items into the backpack, then puts them into the machine |
| count-complete | complete         | some items are in the backpack already; brings the rest     |
| count-numeral  | numeral-set      | as count-collect, the amount is shown as a digit with dots  |
| pattern-row    | pattern          | drags the plank that continues the pattern into each gap    |
| number-row     | number-sequence  | drags the missing number into each gap                      |
| balance        | compare-sets     | puts as many items of each kind into its basket as over there, until the seesaw is level |
