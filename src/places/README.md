# Place templates

A place is the situation around a task: where it stands on the map, who asks, what the child
gets for solving it, and how the way opens. The task (src/tasks) is only the math inside it, so
every task can be played at every place, and a seesaw bridge and a pattern bridge differ only in
their task.

A place template is

- data in `src/data/places/<id>.json`: `id`, `slot` (`station` node or `bridge` edge), `helper`
  (`guard` or `bridgeKeeper`, from the region data), `hello`, `thanks` and `river`
  (see `src/core/places.js`), and
- a scene view in `src/places/<id>/view.js`, a subclass of `PlaceView` (see `PlaceView.js`). It
  draws the structure, puts the helper in with `placeHelper` (pointer and tap included), and
  implements `area`, `pikoSpot`, `exitPath`, `atExitPoint(i)` and `reward(task)`.

Register the view in `index.js`. The map marker for the place is drawn in `MissionScene`
(`gateMarker`, `bridgeMarker`).

A place can phrase any task line its own way: when the language files have `<place>.<key>`, it is
said instead of `<key>`. The gate uses this for the ticket ("The ticket costs five apples"
instead of "I need five apples").

| Place  | Slot    | Helper       | Reward                                                        |
|--------|---------|--------------|---------------------------------------------------------------|
| gate   | station | guard        | a ticket; into the box at the gate, the lamp turns green, the gate opens |
| bridge | bridge  | bridgeKeeper | the missing planks fly in, both walk over the bridge          |
