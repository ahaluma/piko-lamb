# Extending Piko the Lamb

> **Note:** this document describes the first version of the game. The game is being rebuilt
> (see README.md, "The rebuild"); this document is rewritten at the end of the rebuild.

This guide is for anyone who adds something to the game: a new task type, place, obstacle,
region, mission, skill or language. It has three parts:

1. **General rules** that hold for every extension, now and later.
2. **Shared building blocks** to reuse instead of writing again.
3. **What each kind of extension implements on its own**, with a checklist per kind.

The reasons behind the rules are in `concept.md` (section 3, "Why math is always solved for a
purpose", and the rules in section 10). This guide says *what* to do; the concept says *why*.
If the two ever disagree, the concept wins, and this guide must be fixed.

---

## 1. General rules (for every extension)

These are not suggestions. Most of them are checked by `test/rules.test.js`; the rest are
checked by playing (see the checklist in part 4).

### 1.0 A node is a black box; an obstacle is the task (the core rule)

At every node and every edge the child solves a task, and only then may they go on (concept
section 3 and rule 29).

**A node is a black box, like a little village:** it can hold things to play with or look at
(a slide, an ice-cream van) and **0 to n obstacles**, which are the math tasks, with a
**barrier** as its way out. A node may be crossed once all its obstacles are cleared; a node
with none can be crossed right away and needs no barrier. The
barrier is no task; it opens once every obstacle inside is cleared, and the child and Piko walk
through it, between its posts. On the map a node shows only its barrier, closed or open. An
**edge** (a bridge) is one obstacle. So far a station holds one obstacle (the bear); several per
node are the next step.

**Every obstacle** follows the same pattern:

1. **It visibly blocks the way** (a river without a deck, a bear sitting on the path).
2. **The obstacle shows by itself what it needs** (gaps, a thought bubble, a crooked seesaw).
3. **The material lies right beside it, and the child puts it straight in.** No carrier in
   between and no walking: the child drags a piece to where it belongs.
4. **The obstacle reacts with its body, never with "wrong"** (a plank falls back, the seesaw
   tilts, what has no partner wiggles). The mistake is reported to `ctx.onMistake`.
5. **Solved, it clears the way** (the bridge holds, the bear steps off the path); once a node's
   obstacles are all cleared, its barrier opens, and the child and Piko walk through by
   themselves.

**When the obstacle looks:** every task names one of three ways in its logic (`checks`):

| `checks` | When | Example | Use it when |
|----------|------|---------|-------------|
| `piece` | every piece, the moment it is put in | pattern and number bridge | each piece is right or wrong on its own |
| `live` | all the time, the obstacle shows its state | seesaw | the state can be shown without giving the answer away |
| `settle` | once the child stops (`src/view/settle.js`) | the bear's plate | an amount: the child must decide when it is enough |

With `settle`, a grab cancels the wait and each change starts it again, so a child who is still
busy is never interrupted; nothing stops them at the right number.

**Several obstacles per node (next step):** each a task in the same pattern; the barrier opens
when all are cleared.

### 1.0a Show the question, allow the mistake, confirm the right answer (the core rule for controls)

Every obstacle must be understood without reading and with as few words as possible, and the
child must find out by themselves whether the answer is right (concept section 3 and rule 30).

1. **Show everything the child needs visually, several times when there is room.** Use every
   means you have: the setup of the scene (gaps, a plate, two baskets), a speech or thought
   bubble, a pointer at where something goes (`src/view/pointer.js`), a highlight (`src/view/highlight.js`), Piko acting
   it out (he runs to a button, presses it, and the question appears). Showing the same thing
   twice (the wanted amount in the bubble *and* as empty places on the plate) is good.
2. **Audio only when pictures are not enough.** Add a short spoken instruction only if the
   question cannot be shown clearly, understandably and unambiguously without it.
3. **Mistakes are allowed.** Never block a wrong answer before it is given; the child may try
   again as often as they like.
4. **The world confirms a right answer:** the bridge is finished and the walkers go on, the
   obstacle opens. A short sound, no praise.
5. **Direct feedback while it is not right yet:** every wrong try gets an immediate, visible
   reaction (the piece falls back, the seesaw hangs crooked, what has no partner wiggles, the
   bear shakes its head). Never "wrong", never silence.

**Showing the question is not help.** *What* is asked may be shown from the start with every
means above. *How* to solve it (a hand that drags, counting along) or the answer (the right
piece glowing) stays help and comes only after a pause or mistakes (1.4).

Before building, play it with the sound off and ask: can I tell what is asked? After each try,
can I tell whether it is right yet? If not, add a picture first, and a spoken line only if no
picture can do it.

### 1.1 The situation explains the task

- **Math is solved for a purpose.** Every task needs a visible situation that makes the math
  necessary: a hungry bear in the way that wants five apples, a bridge with a gap in its deck, a
  seesaw that must be level to cross. The child never solves math "because the game asks".
  (concept rule 28)
- **The situation fits the kind of math, and the child's world.** A counting need (a hungry
  animal wants N apples) suits counting; a missing piece in a row suits patterns; two sides
  that must be equal suit comparing. Prefer what a small child knows from life: an animal that
  wants food makes more sense than a machine that wants fruit. Do not reuse the hungry animal
  for everything: it is one example of a situation, not the rule.
- **The four check questions** (concept rule 28). Before building a task, answer them with the
  sound turned off:
  1. What does the child want here (the goal)?
  2. What visibly stands in the way?
  3. Why does exactly this math remove the obstacle?
  4. How does the child see, without words, that it worked?
  If one answer is missing or needs a sentence of explanation, the situation is not ready.
- **One problem per scene.** A place has exactly one obstacle (its broken part or its need),
  and the task is played on it. Never put two needs side by side (a hungry animal *and* a
  broken bridge). (concept rule 28, §4a)
- **No helpers who explain.** No guards, no helpers. The place explains itself. A creature
  may *be* the need (the hungry animal): it says what it wants, how it feels ("I'm hungry!",
  "Thank you!") and whether the amount is too many or too few, but never how to get it.
  (concept rules 1, 26)
- **No help at the start.** At most one short line when the child arrives (the obstacle's wish,
  or the place's `line` such as "The bridge is broken."). No instructions, no hand, nobody
  counts along. Showing *what* is asked (bubble, pointer at the gap, highlight) is not help and
  is wanted from the start (1.0a); showing *how* or the answer is. Help comes only after a pause or mistakes: first Piko's hand and a glow
  without words (`showNextStep()`), counting aloud only later. Piko's hand shows the next
  action, never the answer. (concept rules 13, 14, 19, 26)
- **What the child needs lies right beside the obstacle,** in the same scene (the tree next to
  the bear, the planks right above the bridge). (concept rules 3 and 29)

### 1.2 Language and speech

- Spoken only, never text to read. At most 9 words per line, simple words.
  (concept rules 7, 19)
- Every line has at least 2 equal variants. (rule 8)
- Every key exists in German, English and Nepali, each written natively, not translated word
  for word. (rules 11, 12)
- No sound words ("Hmm", "Psst"). Lines never overlap. (rules 9, 10)
- A place may phrase a line its own way with a key `<place>.<key>`.
- The things a line is about glow while it is said: always pass `point` to `say` (Piko's,
  or the animal's). (rule 26)
- A number is always shown together with its amount, drawn as the very items it is about
  (two apples, not two dots). (rule 27)

### 1.3 Interaction

- Only tap and drag. Targets are big (hit radius at least 44 px at 1280x720). (rule 18)
- All dragging goes through the shared drag block (`src/view/drag.js`). Do not write a new
  drag handler.
- Put the pieces to choose from close to where they go (on a bridge, right above the deck), so a
  drag is short and the link between piece and place is visible.
- Nothing to carry and no walking inside a scene: the piece goes straight from where it lies
  to the obstacle. Accept a drop on the obstacle itself too (dropped on the bear, the apple
  lands on its plate), because that is what small children try. (rule 29)
- The child does the task alone. A mistake must be *possible* and is reported to
  `ctx.onMistake`. A task that cannot be done wrong measures nothing.
- No "wrong" said aloud, no points, no stars. On success Piko says nothing: the place rewards
  with a sound and an opened way; only a creature whose need was met says thank you, once.
  (rules 5, 6)
- Every item is counted exactly once. (rule 14)

### 1.4 Help and failing

- The help ladder is: hint (Piko's hand shows *where*), Piko's try, emergency solution, avoid.
  (rule 13, concept §8)
- **Piko knows where, not the math.** His hand always shows the right place (tree, plate,
  gap, pieces). His own try at the math (`pikoTry()`, help level 2) is a guess from
  `src/core/piko.js` (`guessAmount`, `guessChoice`): right only about half the time. A wrong try
  of Piko's is not the child's mistake; the child checks and corrects it.
- **The emergency solution is separate** (`solve()`, help level 3): always right, never a
  guess, not presented as Piko's and not part of his rate. It solves the task so the game goes
  on, and comes only where no other way is left (`canFail` skips it).
- While another route exists, the child may fail here and take the detour; help never gives
  the answer then. (concept §8)

### 1.5 Architecture

- **Everything is a swappable component.** Place, obstacle, task, region, mission, language,
  graphics and voice can each be replaced without touching the others. The core (graph,
  generator, learner model, help ladder) does not change for a new task or place.
- **Data, not code,** wherever possible: difficulty tables, places, regions, missions and
  lines are JSON.
- **Logic is pure.** A task's `logic.js` has no Phaser and no randomness except the `rng` it
  is given, so it can be tested.
- **Offline and private.** No network calls at run time. Child data stays on the device.
- **Free assets only** (CC0 or drawn in code), each listed in `ASSETS.md`.
- **Code and docs in English.**

---

## 2. Shared building blocks (reuse, do not rewrite)

| Block | Where | What it gives you |
|-------|-------|-------------------|
| `PlaceView` | `src/places/PlaceView.js` | Base class of every place: `area()`, `obstacle()`, `animal()`, `deck()`, `sayLine()`, `pikoSpot()`, `exitSpot()`, `exitPath()`, `wait()`, `tween()` |
| `TaskView` | `src/tasks/TaskView.js` | Base class of every task view: `say(key, { point })`, the help hooks, the report callbacks |
| Hungry animal | `src/view/animal.js` | A creature that is the obstacle: thought bubble, its own voice (`say`), `refuse`, `bite`, `happy`, `plate()` (where its plate lies), `bodyPoint()` (a drop on it means its plate) |
| Settle | `src/view/settle.js` | `settle(scene, fn, { onArm, onCancel })`: `arm()` after each change, `cancel()` on a grab; `fn` runs once the child stopped (`checks: 'settle'`); `onArm(ms)` shows that the obstacle is about to look (the bear's thought dots), so the wait is never silent |
| Drag block | `src/view/drag.js`, `src/view/drop.js` | `draggable(view, obj, entry, { radius, lift, canDrag, onStart, onMove, targets, onDrop })`, `target.circle`, `target.box`, `findTarget` |
| Highlight | `src/view/highlight.js` | Glow on the things a line is about |
| Gap block | `src/tasks/GapDeckView.js` | A bridge whose deck has gaps: give `layout`, `pieces`, `drawGap`, `drawPiece`, `fits`, `rightPiece`; glow, arrow, drag, falling back, help and the solved wave are built in |
| Slides | `src/view/slides.js` | The way out behind every place: `KINDS` (9 chutes), `slideFor(id)`, `buildSlide`, `rideDown`. A new slide is one entry in `KINDS` |
| Pointer | `src/view/pointer.js` | `pointer(scene, at, { from })`: an arrow that stays at where things go (the next gap, the plate, the child's basket) until solved; `move()`, `stop()`. Shows *where*, never which piece (rule 30) |
| Piko's hand | `src/view/draw.js` | `tapHand`, `dragHand`: show the next step, never the answer |
| Amounts | `src/view/dots.js` (`dotRows`), `draw.js` | Lay out a number as rows of items |
| Landscape, art | `src/view/landscape.js`, `art.js`, `iso.js` | Ground, river, trees, items |
| Graph, generator | `src/core/graph.js`, `generator.js` | Builds the mission map and fills it with tasks |
| Learner model | `src/core/learner.js` | Levels per skill, history |
| Help ladder | `src/core/help.js` | Help levels, `canFail` |
| i18n | `src/core/i18n.js` | Lines, variants, recorded audio per key |
| Registries | `src/core/tasks.js`, `src/core/places.js`, `src/tasks/index.js`, `src/places/index.js` | Where new parts are listed |

If you need something that two parts would share and no block offers it, add a new block
under `src/view/` (or `src/core/` for logic) instead of copying code between parts.

---

## 3. What each extension implements on its own

### 3.1 New task type

A task type is the math part of a scene. It lives in `src/tasks/<id>/`.

**First, on paper:** the situation. Answer the four check questions (1.1). Decide which
place and which obstacle it is played on. If no existing obstacle fits the kind of math, you
need a new obstacle (3.3) or a new place (3.2) first.

**Individual work:**

- `logic.js` exports `{ id, skills, attachTo, obstacles, checks, generate, check, lines, needsSource }`:
  - `skills`: the skill(s) it trains, from `src/data/skills.json`.
  - `attachTo`: the graph slots it can be played at (`station`, `bridge`).
  - `obstacles`: the obstacle kinds it is played on (`animal`, `deck`). Every place in
    `attachTo` must have one of them (a test checks this).
  - `checks`: when the obstacle looks: `piece`, `live` or `settle` (1.0).
  - `generate({ difficulty, rng, region })`: plain, serialisable params.
  - `check(params, given)`: pure.
  - `lines`: the keys said for it (`ask`, `other`); empty for a wordless task.
  - `needsSource`: whether it needs the region's source (tree, bush).
- `src/data/tasks/<id>.json`: the difficulty table, levels 1 and up. Level 1 must be easy
  enough for a child who meets the skill for the first time.
- `view.js`, a subclass of `TaskView`:
  - sets itself up on the obstacle (`ctx.animal` or `ctx.deck`), never draws a second need;
  - draws only its own props inside `ctx.area`;
  - `intro()`: at most the obstacle's one wish, with `point`; no hand, no counting;
  - `activate()`: makes things tappable or draggable through the drag block, and shows nothing;
  - `showNextStep()`: Piko's hand for the next action (help level 1, always right);
  - `pikoTry()`: Piko's own go at the math with his guess from `core/piko.js` (help level 2);
  - `solve()`: the emergency solution, always right (help level 3);
  - `help(level)` for levels 1 to 3, calling the three above;
  - reports `onActivity`, `onMistake`, `onProgress`, `onSolved`; Piko says nothing on success.
- Language keys in `de.json`, `en.json`, `ne.json`, at least 2 variants each.
- A skill entry in `src/data/skills.json` (if the skill is new, see 3.6) and a row in `skills.md`.
- Registration in `src/tasks/index.js`.
- Tests: list it in `test/rules.test.js`; add logic tests for `generate` and `check`.
- A row in the table in `src/tasks/README.md`.

### 3.2 New place

A place is the scene around a task: its structure, its one obstacle, its reward and its way
out. It lives in `src/places/<id>/`.

**First, on paper:** is it a node (a black box with a barrier and obstacles inside) or an edge
(one obstacle, like a river without a deck)? What blocks the way? That is its obstacle, and the
obstacle is the task (1.0). Which task kinds fit it?

**Individual work:**

- `src/data/places/<id>.json`: `id`, `slot` (`station` or `bridge`), `obstacle`, `river`
  (or `null`), and `line` (optional: its one short line, such as `bridge.broken`).
- `view.js`, a subclass of `PlaceView`:
  - draws the structure (a node's barrier across the path, with one post behind and one in
    front of the walkers; a bridge's posts) and nothing that belongs to a task;
  - implements its obstacle method (`animal()` for an animal, `deck()` for a deck);
  - its one short line `line` in the data, said with `sayLine(point)` in `intro()`, if the
    situation needs naming;
  - `intro`, the silent reward (the obstacle clears the way, a node's barrier opens),
    `pikoSpot`, `exitPath` (through the barrier, between its posts), `atExitPoint`.
- `marker.js`: how the place looks on the map: only the way through, closed or open (a node's
  barrier across the way, so the walkers pass between its posts; a broken or whole bridge).
  Never what is inside a node, never the task (concept rules 28 and 29).
- Registration in `src/core/places.js`, in `PLACE_VIEWS` and `PLACE_MARKERS` in
  `src/places/index.js`.
- Tests: list it in `test/rules.test.js` (one obstacle, matching tasks exist).
- A row in the place table in `skills.md`, notes in `src/places/README.md`.

### 3.3 New obstacle kind

An obstacle is what blocks the way and shows what it needs; the task is played on it (today:
`animal`, the bear in front of a station's barrier; `deck`, the missing deck of a bridge). Add one when a
new kind of math needs a new kind of situation (for example a scale, a door with a number
lock, a fence with gaps).

**Individual work:**

- A method on `PlaceView` that returns it (like `animal()` or `deck()`),
  plus a drawing block under `src/view/` if more than one place will use it.
- The obstacle name in the place data and in the `obstacles` of the tasks that use it.
- A row in concept §4a and in the task/place/situation table of concept rule 28.
- Tests for the place/task/obstacle match.

### 3.4 New region

A region gives the look and the source items (apples in the meadow, berries in the forest).

- `src/data/regions/<id>.json` with its source item and look.
- Its items drawn in code or as CC0 art, listed in `ASSETS.md`.
- Item names in all three languages (for lines like "five berries").
- Listed in the mission template that uses it.

### 3.5 New mission

- A template in `src/data/missions/`: `regions`, `start` and `goal` actors, the `difficulty`
  offsets per role (`station`, `stretch`, `easy`) and `startByAge` (round size by age).
- The generator does the rest (route sizes, short stretch route, easy detour). Do not place
  tasks by hand.
- Run the generator tests: the detour must keep more tasks than the short route.

### 3.6 New skill

- An entry in `src/data/skills.json`: `maxLevel`, `nameKey` (its name in the parent area, in all
  three languages), `fromAge`, `needs` (prerequisite skills).
- A section in `skills.md`: what the child learns, levels, which situation trains it.
- At least one task type that trains it (3.1).

### 3.7 New language

- `src/data/lang/<code>.json` with every key of `de.json`, written natively by someone who
  speaks it, at least 2 variants per line, at most 9 words.
- Listed in `src/data/lang/index.js`.
- Optional recorded audio per key (see `src/core/i18n.js`).

---

## 4. Checklist before a pull request

- [ ] The four check questions are answered, with the sound off.
- [ ] The obstacle is the task: it blocks the way, shows what it needs, takes the pieces
      straight in (no carrier, no walking), reacts with its body, and clears the way. A node's
      barrier opens only when all its obstacles are cleared, and the walkers pass through it.
- [ ] The task names `checks` (`piece`, `live` or `settle`).
- [ ] With the sound off, the question is clear from pictures alone (setup, bubble, pointer,
      highlight, Piko acting it out), shown more than once where there is room; audio is added
      only where pictures cannot do it. (rule 30)
- [ ] Every wrong try gets an immediate visible reaction; a right answer opens the obstacle or
      finishes the bridge, and the walkers go on. (rule 30)
- [ ] One problem per scene: the place shows one obstacle, the task is played on it.
- [ ] No helper explains; a creature that is the need only says what it wants.
- [ ] No help at the start: at most one short line, no hand, nobody counts along. Piko's hand
      comes only after a pause or mistakes and shows the next step, not the answer.
- [ ] Piko's try guesses (`core/piko.js`, about 50 %); the emergency solution is separate and
      always right.
- [ ] A mistake is possible and reported.
- [ ] Lines: 3 languages, at least 2 variants, at most 9 words, `point` passed.
- [ ] Numbers shown with their amount, as the real items.
- [ ] New lines are spoken keys (see `test/spoken.js`); a new word list or UI prefix is added
      there to `NOT_SPOKEN`.
- [ ] A rule that a machine can check has a test in `test/rules.test.js`, named with its rule
      number; the rule's *(Test: ...)* note in concept.md says what it checks.
- [ ] `npx vitest run` passes.
- [ ] `node e2e/play.mjs` passes against `vite preview`.
- [ ] Screenshots of the new scene at every difficulty level look right.
- [ ] New assets are listed in `ASSETS.md`; no network calls at run time.
- [ ] Docs updated: the README of the folder, `skills.md`, and concept.md if a rule changed.
