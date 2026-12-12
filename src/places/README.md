# Place templates

A place is the situation around a task: where it stands on the map, what structure the child
meets, which building blocks it offers the task, what happens when the task is solved, and how
the way opens. There are no characters: the place explains itself, and Piko says the question.
The task (src/tasks) is only the math inside it and brings its own setup, so every task can be
played at every place, and a seesaw bridge and a pattern bridge differ only in their task.

A place template is

- data in `src/data/places/<id>.json`: `id`, `slot` (`station` node or `bridge` edge) and `river`
  (see `src/core/places.js`), and
- a map marker in `src/places/<id>/marker.js`: `(scene, { node | edge, pos(id), onTap }) =>
  { open(animate) }`. It draws the place on the map, whatever the task, and opens it once the
  task is solved, and
- a scene view in `src/places/<id>/view.js`, a subclass of `PlaceView` (see `PlaceView.js`). It
  draws the structure and implements `area`, `panel` (its machine, or `null`), `panelSpot`
  (where a task may put up its own machine), `pikoSpot`, `intro` (the place draws attention to
  itself without words), `reward(task)` (silent: a sound and an animation), `exitPath` and
  `atExitPoint(i)`.

Building blocks live in `src/view/`: the machine with a screen and a slot (`panel.js`), the glow
for what a line is about (`highlight.js`), drag and drop (`drag.js`), and the drawings (`draw.js`).

Register the view in `PLACE_VIEWS` and the marker in `PLACE_MARKERS` (`index.js`). The map
and the scene view look both up by the task's `place`, so they know no place by name.

A place can phrase any task line its own way: when the language files have `<place>.<key>`, it is
said instead of `<key>`. The gate uses this for the ticket ("The ticket costs five apples."
instead of "We need five apples.").

| Place  | Slot    | Building blocks           | Reward (silent)                                                        |
|--------|---------|---------------------------|------------------------------------------------------------------------|
| gate   | station | free area, ticket machine | the machine gives out a ticket; into the box at the gate, the lamp turns green, the gate opens |
| bridge | bridge  | free area                 | the missing planks drop in, both walk over the bridge                  |
