# Place templates

A place is the situation around a task: where it stands on the map, what structure the child
meets, which building blocks it offers the task, what happens when the task is solved, and how
the way opens. No helper explains: the place explains itself, with one short line at most.
Every task needs a visible reason, and the place provides it (concept.md, rule 28): every place
has exactly one picture of a need, its **fixture**, in its own way. So far: the gate's hungry
animal (`animal`), the bridge's missing deck (`deck`). The task (src/tasks) is only the math and
is played on that fixture, so a scene shows one problem, and solving it is what opens the way. A
seesaw bridge and a pattern bridge differ only in their task. A new place invents its own
reason (a locked door, chicks that each want one corn, ...); the hungry animal is not a pattern
to copy. A creature that is the need may say what it wants and thank you, but never how.

A place template is

- data in `src/data/places/<id>.json`: `id`, `slot` (`station` node or `bridge` edge), `fixture`
  (`animal` or `deck`), `river`, and `line` (the one short line Piko says on arrival, if any,
  such as `bridge.broken`; see `src/core/places.js`), and
- a map marker in `src/places/<id>/marker.js`: `(scene, { node | edge, pos(id), onTap }) =>
  { open(animate) }`. It draws only the place's structure on the map, closed or open (a gate, a
  bridge), whatever the task, and opens it once the task is solved. The fixture (the hungry
  animal, the missing deck) is not drawn on the map: it appears only in the scene view, and
- a scene view in `src/places/<id>/view.js`, a subclass of `PlaceView` (see `PlaceView.js`). It
  draws the structure and implements `area`, `fixture`, `animal` (its hungry animal, or `null`),
  `deck` (`{ x0, x1, y }` of the missing deck, or `null`), `pikoSpot`, `intro` (the place draws
  attention to itself; `sayLine(point)` says its `line`), `reward(task)` (no words from Piko: a
  sound and an animation), `exitPath` and `atExitPoint(i)`.

Building blocks live in `src/view/`: the hungry animal with its thought bubble and voice (`animal.js`), the glow
for what a line is about (`highlight.js`), drag and drop (`drag.js`), and the drawings (`draw.js`).

Register the view in `PLACE_VIEWS` and the marker in `PLACE_MARKERS` (`index.js`). The map
and the scene view look both up by the task's `place`, so they know no place by name.

A place can phrase any task line its own way: when the language files have `<place>.<key>`, it is
said instead of `<key>` (no place uses this at the moment).

| Place  | Slot    | Fixture                   | Line            | Reward                                                    |
|--------|---------|---------------------------|-----------------|-----------------------------------------------------------|
| gate   | station | hungry animal (`animal`)  | (the animal speaks) | the fed animal says thank you, steps aside, the gate opens |
| bridge | bridge  | the missing deck (`deck`) | `bridge.broken` | the bridge holds (chime, one bounce), both walk over it    |
