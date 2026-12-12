# Place templates

A place is the situation around a task: where it stands on the map, what structure the child
meets, which building blocks it offers the task, what happens when the task is solved, and how
the way opens. There are no characters: the place explains itself, and Piko says the question.
Every task needs a visible reason, and the place provides it (concept.md, rule 28): every place
has exactly one picture of a need, its **fixture**, in its own way. So far: the gate's ticket machine
(`machine`), the bridge's missing deck (`deck`). The task (src/tasks) is only the math and is
played on that fixture, so a scene shows one problem, and solving it is what opens the way. A
seesaw bridge and a pattern bridge differ only in their task. A new place invents its own
reason (a locked door, a hungry animal, ...); the gate's machine and ticket are not a pattern
to copy.

A place template is

- data in `src/data/places/<id>.json`: `id`, `slot` (`station` node or `bridge` edge), `fixture`
  (`machine` or `deck`) and `river`
  (see `src/core/places.js`), and
- a map marker in `src/places/<id>/marker.js`: `(scene, { node | edge, pos(id), onTap }) =>
  { open(animate) }`. It draws only the place's structure on the map, closed or open (a gate, a
  bridge), whatever the task, and opens it once the task is solved. The fixture (the ticket
  machine, the missing deck) is not drawn on the map: it appears only in the scene view, and
- a scene view in `src/places/<id>/view.js`, a subclass of `PlaceView` (see `PlaceView.js`). It
  draws the structure and implements `area`, `fixture`, `panel` (its machine, or `null`), `deck`
  (`{ x0, x1, y }` of the missing deck, or `null`), `pikoSpot`, `intro` (the place draws attention to
  itself without words), `reward(task)` (silent: a sound and an animation), `exitPath` and
  `atExitPoint(i)`.

Building blocks live in `src/view/`: the machine with a screen and a slot (`panel.js`), the glow
for what a line is about (`highlight.js`), drag and drop (`drag.js`), and the drawings (`draw.js`).

Register the view in `PLACE_VIEWS` and the marker in `PLACE_MARKERS` (`index.js`). The map
and the scene view look both up by the task's `place`, so they know no place by name.

A place can phrase any task line its own way: when the language files have `<place>.<key>`, it is
said instead of `<key>`. The gate uses this for the ticket ("The ticket costs five apples."
instead of "We need five apples.").

| Place  | Slot    | Fixture                   | Reward (silent)                                                        |
|--------|---------|---------------------------|------------------------------------------------------------------------|
| gate   | station | ticket machine (`machine`) | the machine gives out a ticket; into the box at the gate, the lamp turns green, the gate opens |
| bridge | bridge  | the missing deck (`deck`) | the bridge holds (chime, one bounce), both walk over it                |
