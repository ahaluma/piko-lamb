# Task types

A task type is the math part of a scene. It is played at a place (a station with a bear in the way, a bridge; see
`src/places/README.md`), which brings the structure, its building blocks, the reward and the way out.
A task is played on the place's one need (its obstacle) and brings its own setup:
the count tasks put fruit straight onto the hungry bear's plate, the rows lay their planks as
the bridge's deck, the seesaw spans the river as the bridge. `obstacles` in the logic names the
obstacles a task can be played on; `attachTo` may only list places that have one of them.
`checks` says when the obstacle looks (concept rule 29): `piece` (every piece at once),
`live` (all the time) or `settle` (once the child stops, `src/view/settle.js`).

A task type is a folder with two files:

- `logic.js`: pure and testable. Exports `{ id, skills, attachTo, obstacles, checks, generate, check, lines, needsSource }`.
  `generate({ difficulty, rng, region })` returns plain, serialisable params.
  Difficulty tables live in `src/data/tasks/<id>.json`. `attachTo` lists the graph slots
  (`station`, `bridge`) it can be played at; `lines` the keys said for it (empty for a wordless task).
- `view.js`: the scene view, a subclass of `TaskView` (see `TaskView.js`). It draws only its own
  props, inside `ctx.area` (left of the child; low props along the bottom may reach
  `area.floorX1`). It is played on the obstacle: the place's hungry animal (`ctx.animal`) or deck
  (`ctx.deck`, `{ x0, x1, y }`). It makes things draggable with the shared block
  `draggable(this, obj, entry, { radius, lift, canDrag, onStart, onMove, targets, onDrop })` from
  `src/view/drag.js`: the task lists its drop targets (`target.circle`, `target.box`) and
  decides what a drop on one means; the block finds the target and handles grab, activity and
  the hit area. **No help at the start:** `intro` and `activate` say and show nothing beyond the
  obstacle's one wish (the animal's "Bring me five apples"); nobody counts along. Any line goes
  with `point` (`this.say(key, { point })`, or `ctx.animal.say(...)`), so the things it is about
  glow. `help(level)` for levels 1 to 3: level 1 is `showNextStep()`, Piko's hand and a glow
  without words (Piko knows where: always right); level 2 is `pikoTry()`, Piko's own go at the
  math with a guess from `src/core/piko.js` (right only about half the time; a wrong try is not
  the child's mistake); level 3 is `solve()`, the emergency solution, always right and not
  Piko's, only where no other way is left. Counting aloud belongs to Piko's try. It reports through
  `ctx.onActivity`, `ctx.onMistake`, `ctx.onProgress` and `ctx.onSolved`. The child does the task
  alone, so it must be possible to get it wrong, and a mistake goes to `ctx.onMistake`. On success
  Piko says nothing; only a creature whose need was met may say thank you.

A place can phrase a line its own way with a key `<place>.<key>` in the language files.

Register it in `index.js`. A mission template then asks for a skill at a place and the
generator picks a matching task type. The core (graph, generator, learner model, help ladder)
does not change.

| Task           | Skill            | What the child does                                        |
|----------------|------------------|------------------------------------------------------------|
| count-collect  | count            | puts N items from the tree onto the bear's plate; the bear looks once the child stops |
| count-complete | complete         | some items are on the plate already; brings the rest        |
| count-numeral  | numeral-set      | as count-collect, the amount is shown as a digit with dots  |
| pattern-row    | pattern          | drags the plank that continues the pattern into each gap    |
| number-row     | number-sequence  | drags the missing number into each gap                      |
| balance        | compare-sets     | puts as many items of each kind into its basket as over there, until the seesaw is level |
| shapes         | shapes           | drags the stone of the same form and size into each hole of the bridge's plates |
| order-size     | order-size       | builds the stair from the bottom up, each block one unit longer than the last |
| position       | position         | lays the tiles on the deck where the crate's plan has them |
| chance         | chance           | taps the ball machine with the better chance for the colour the next gap needs |

**The shared gap block** (`GapDeckView.js`): every bridge whose deck has gaps (pattern and number
rows, shapes, stairs, building plan) extends it and gives only its layout, its look and its rule
for when a piece fits (`layout`, `pieces`, `drawGap`, `drawPiece`, `fits`, `rightPiece`; see the
comment at the top). Glow, arrow, drag, falling back, help and the solved wave come from the
block. The ball bridge has no pieces to drag (the child taps a machine) and is a `TaskView` of its own.
