# Place templates

A place is the situation around a task: where it stands on the map, what structure the child
meets, which building blocks it offers the task, what happens when the task is solved, and how
the way opens. No helper explains: the place explains itself, with one short line at most.
Every task needs a visible reason, and the place provides it (concept.md, rule 28). **The
obstacle is the task** (rule 29): every place has exactly one **obstacle** that blocks the way
and shows what it needs; the child puts the pieces straight in, and solved, it becomes the way.
So far: the hungry bear sitting in the station's pass (`animal`), the bridge's missing deck
(`deck`). The task (src/tasks) is only the math and
is played on that obstacle, so a scene shows one problem, and solving it is what opens the way. A
seesaw bridge and a pattern bridge differ only in their task. A new place invents its own
reason (a locked door, chicks that each want one corn, ...); the hungry animal is not a pattern
to copy. A creature that is the need may say what it wants and thank you, but never how.

The station's id stays `gate` so rounds saved before still load; there is no gate in it.

A place template is

- data in `src/data/places/<id>.json`: `id`, `slot` (`station` node or `bridge` edge), `obstacle`
  (`animal` or `deck`), `river`, and `line` (the one short line Piko says on arrival, if any,
  such as `bridge.broken`; see `src/core/places.js`), and
- a map marker in `src/places/<id>/marker.js`: `(scene, { node | edge, pos(id), onTap }) =>
  { open(animate) }`. It draws the obstacle on the map, as in the scene (the bear in its pass, a
  broken bridge), whatever the task, and opens it once the task is solved (the bear leaves, the
  bridge is whole). The task (tree, fruit, amount) is never drawn on the map, and
- a scene view in `src/places/<id>/view.js`, a subclass of `PlaceView` (see `PlaceView.js`). It
  draws the structure and implements `area`, `obstacle`, `animal` (its hungry animal, or `null`),
  `deck` (`{ x0, x1, y }` of the missing deck, or `null`), `pikoSpot`, `intro` (the place draws
  attention to itself; `sayLine(point)` says its `line`), `reward(task)` (no words from Piko: a
  sound and an animation), `exitPath` and `atExitPoint(i)`.

Building blocks live in `src/view/`: the hungry animal with its thought bubble, voice and plate (`animal.js`), the glow
for what a line is about (`highlight.js`), drag and drop (`drag.js`), and the drawings (`draw.js`).

Register the view in `PLACE_VIEWS` and the marker in `PLACE_MARKERS` (`index.js`). The map
and the scene view look both up by the task's `place`, so they know no place by name.

A place can phrase any task line its own way: when the language files have `<place>.<key>`, it is
said instead of `<key>` (no place uses this at the moment).

| Place  | Slot    | Obstacle                   | Line            | Reward                                                    |
|--------|---------|---------------------------|-----------------|-----------------------------------------------------------|
| gate (station) | station | a hungry bear in a pass (`animal`) | (the bear speaks) | the fed bear says thank you, gets up and trots off; through the pass |
| bridge | bridge  | the missing deck (`deck`) | `bridge.broken` | the bridge holds (chime, one bounce), both walk over it    |
