# Piko the Lamb: Game Concept

Status: draft, December 2026

## 1. Goal and audience

Piko the Lamb is a browser game that helps children aged 3 to 6 build a deeper understanding of mathematics without needing to read.

- **Platform:** runs in the browser and is playable offline (installable).
- **Technology:** Phaser.js, in a simple 2.5D world.
- **Input:** works the same with a finger or a mouse.

## 2. Story

Piko the lamb cheerfully wanders off, and the child brings him back to his parents. Every round is short, with a new path network and a new region.

**Places that explain themselves:** there are no characters in the scenes. Every task needs a visible reason, and the place provides it (rule 28). A place shows by itself what it needs, each in its own way: a gate has a ticket machine whose screen shows the price as dots (or a digit), at a broken bridge the deck over the river is missing. Piko says the question in a few words, while the things he talks about glow ("The ticket costs five apples."). The child does the task alone, so wrong answers are possible and are counted; Piko only helps when the child gets stuck (section 3). **One problem per scene:** every place has exactly one broken part, and the task is played on it: the price goes into the gate's ticket machine, the planks of a pattern are the bridge's deck, a seesaw is the bridge itself. Solving the task is what opens the way. All spoken lines have several equivalent variants, one is picked at random, so a round sounds a little different every day.

**The child's own character:** the child plays a small character that wears their profile picture (the chosen animal or the photo) as its head. The child taps a place, the character walks there, and Piko follows behind it, on the map and in the scenes. A guest plays the fox.

**Start of a round:** a short greeting and one short line ("Take Piko to Mum and Dad!"), while the parents light up. Only in the first two rounds a hand shows where to tap. A round that was stopped early is not kept: the next round starts with a new map, only the learning progress stays. Any tap ends the intro (rules 19 to 21).

**End of a round:** once nothing stands between the child and the parents, the last stretch is walked by itself and Piko runs ahead to his parents, hopping. The family hops for joy and hearts fly; only a thank-you is said. The map stays, and a big round "next" button (an arrow) starts a new round on a new map. Only if the daily play time is used up does Piko get sleepy and the game returns to the start page (rules 22 and 23).

Piko is also the child's friend and helper. He:

- counts along,
- demonstrates a solution,
- breaks tasks into smaller steps,
- does the part the child can't do yet,
- points to easier detours,
- and sometimes makes a mistake on purpose, so the child can correct him.

## 3. Design principles

- **Tasks come from the situation.** A task is never an abstract quiz; it is part of the world (for example, the ticket machine at a gate takes three apples). See rule 28 and the reasons below.

### Why math is always solved for a purpose

1. **Young children cannot read the task, so the situation must explain it.** A child of 3 to 6 cannot read instructions and understands only a few spoken words. A situation they know from life (a closed gate, a machine that shows a price, a bridge with a hole) says *what* to do without words. Piko's one short line only names it.
2. **A purpose makes the math meaningful.** Children learn numbers by using them for something: sharing, paying, building. Counting five apples *to get a ticket* is the same skill as counting five dots, but the child knows why the number matters and when it is right. This is how numbers are used in everyday life, and how early-math teaching works with young children.
3. **The situation is the feedback.** Because the need is visible, the child sees by themselves whether it is met: the machine still waits, the plank does not fit, the seesaw hangs crooked. No one has to say "right" or "wrong" (rules 4 and 5), and a mistake is just part of the situation, not a judgement.
4. **Motivation comes from the story, not from points.** The child wants to bring Piko home, so opening the gate matters. There are no stars or scores to collect (rule 5); the open way is the reward.
5. **A real choice of route needs real obstacles.** The child can only weigh a short, harder way against a longer, easier one (section 9) if each task is an obstacle on the way, not a quiz beside it.
6. **One clear need per scene keeps it understandable.** Two needs at once (a machine and a broken bridge) leave the child guessing which one counts, and solving one would "repair" the other for no visible reason. So every scene shows exactly one need, and the task meets exactly that one (rules 1 and 28).
- **Visible feedback.** The result is shown, not judged. For example, the backpack has exactly as many places as requested, and the machine lights a dot for each apple it takes, so the child sees whether it fits.
- **No punishment, no points, no stars.** The situation itself is the reward: the gate opens, the bridge holds, Piko gets home.
- **As little language as possible.** See section 5.
- **Simple start screen.** There is no growing home map, just a simple start screen.
- **The child can go "home" at any time,** and progress is kept. Resetting progress is only possible in the parent area.

## 4. Two views: map and scene

The game switches between two views.

1. **Map view:** the whole map of the mission is visible, with Piko, the paths, the places and the goal (his parents). The child always sees where Piko has to go. On the map the child only taps the next place, and Piko walks there. Gates and bridges show whether they are still closed or broken. The child and Piko stop in front of a closed gate. A broken bridge opens its scene from either bank, and a tap on the bridge itself works too (rule 25).
2. **Scene view:** when Piko reaches a place with a task (a gate with a ticket machine, a broken bridge), a separate, detailed scene opens. It shows a beautiful landscape with sky, hills, flowers, butterflies and birds, and the task is played there with large, simple elements:
   - A scene is put together from two templates: the **place** (section 4a) and the **task**. The place draws the structure and its one broken part (the **fixture**: the gate's ticket machine, the bridge's missing deck); the task is played on that fixture, with its other props (the tree, the pile of planks) in a free area. So a scene always shows exactly one problem.
   - At a gate, the child meets first the ticket machine, then the closed gate behind it. The child and Piko walk in, the screen lights up, and Piko says the price, for example "The ticket costs three apples.", while the screen and the tree glow. The screen shows the price as the things themselves (three pale apples, or the digit 3 with three small apples), not as dots. When the machine has what it wants, it gives out the ticket by itself, like a real machine. The child walks to the box on the gate post, the ticket goes into its slot, the lamp turns green, and only then does the gate open.
   - At a bridge, the river has posts and rails but no deck; the empty deck lights up and Piko says what is missing. The task is the deck: the planks of a pattern or number row lie over the river with gaps in it, or a seesaw spans the river, the child's basket on the near bank and the other on the far bank. Once the task is solved, the bridge holds (a chime and a bounce), and the child and Piko walk over it. Bridges need no machine.
   - The tasks: pick apples from the tree into the backpack, then put them into the machine one by one (count, complete, digit and amount; section 4b); drag the plank that continues a pattern of colours or numbers into each gap of the bridge's deck; put the same things, in the same number, into the child's basket of the seesaw bridge as lie in the basket over there, until it lies level (a higher level mixes two kinds in different numbers).
3. **Back to the map:** once the task is solved, with or without help, nobody speaks: the place rewards with a sound and a small animation (the ticket comes out, the bridge bounces once), and Piko hops twice. The child and Piko walk through the open gate or over the bridge until both have left the picture, and the map comes back with the way open. There they go through the gate; after a bridge they already stand on the far bank, because they crossed it in the scene. Then they continue to where the child wanted to go (rule 24).

If the child needs help level 4 (avoid) and another way exists, a signpost in the scene points back to the map, where the start of the other way is highlighted.

## 4a. Places and tasks are templates

A scene is a **place** plus a **task**: a seesaw bridge and a pattern bridge differ only in their task. Every place has exactly one **fixture**, its broken part, and a task is played on it, so a scene never shows two problems. A task type names the fixtures it can be played on (`fixtures`): counting goes into a `machine` (gate), patterns, number rows and the seesaw make a `deck` (bridge). A new task can learn a new fixture later (for example counting planks onto a deck).

- **Place template** (`src/data/places/<id>.json` and `src/places/<id>/`): where it stands in the graph (a station node or a bridge edge), the structure in the scene and its marker on the map (`src/places/<id>/marker.js`), its fixture (`fixture` in the data; `panel()` for a machine, `deck()` for a deck) and a free area, the silent reward and the way out. So far: `gate` (fixture: ticket machine; ticket, box, gate opens) and `bridge` (fixture: the missing deck; the bridge bounces, walk over it).
- **Task** (`src/tasks/<id>/`): only the math. It is played on the place's fixture and brings its own setup: it draws its other props in the free area, and has Piko say the question, always pointing at the things it is about. Its lines are neutral ("We need five apples."); a place can phrase a line its own way ("The ticket costs five apples.").
- **Building blocks** (`src/view/`): the machine with a screen and a slot (`panel.js`), the glow that shows what a line is about (`highlight.js`), drag and drop with drop targets (`drag.js`), and the drawn things (`draw.js`). New places and tasks are put together from them.
- The generator picks the place from the mission template (station or bridge) and the task from the skill the child should practise, among the task types that fit that place's fixture.

## 4b. Counting with the backpack

The count tasks (count, complete, digit and amount) are played in two steps, so the child can make a mistake while picking:

The tree stands a little away from the machine, so the two steps happen at two places:

1. **Walk and pick:** the child taps the tree and walks there (Piko follows, the backpack goes along), then drags apples from the tree into the backpack. Piko counts along with each one. Apples can also be put back on the tree.
2. **Walk back and put in:** the child taps the machine and walks back, then drags the apples from the backpack into the machine's hole, one at a time. The hole is big, dark and framed in yellow with arrows pointing into it. Each apple the machine takes lights up one of the pale apples on its screen. At the Nth apple the machine gives out the ticket, like a real machine.

**Piko shows the next step** when it becomes the next step: his hand taps the tree at the start, drags an apple into the backpack when the child arrives at the tree with an empty backpack, and drags an apple into the hole when the child is back at the machine. He shows the action, never the answer: how many to pick and when to go back are the child's decisions.

The skill is measured while picking, because the machine can't react to too many: the first apple put in after a trip to the tree checks how many are in the backpack. Too few is a mistake, and the child has to go back to the tree ("More! We need five apples."). Too many is also a mistake, and the extra apples are left over in the backpack at the end. This setup belongs to the count tasks only; other tasks bring their own.

## 5. Graphics and offline use

- The look is bright, friendly and detailed in the scene view, and clear and simple in the map view.
- Graphics come from free asset packs with a CC0 license (Kenney: trees, bushes, grass, flowers, clouds, and animal heads as profile pictures), or are drawn in code (characters, fruit, hills). All graphics are stored in the repository and bundled with the game. Nothing is loaded from the internet, so the game stays fully playable offline.
- Every third-party asset and its license is listed in `ASSETS.md`.

## 6. Controls

- **Only two gestures:** tap and drag. No swiping, no long press, no multi-finger gestures for the child.
- **Tap to move:** the child taps a place and Piko walks there by himself. No steering needed.
- **Gates and bridges:** tapping the place of a gate opens its scene. A broken bridge opens from either bank, or when the bridge itself is tapped.
- **Walking by itself:** going through an opened gate or over a mended bridge, and the last stretch home, need no tap.
- **Large targets:** everything tappable is large, with generous hit areas for small fingers.
- **Visible affordances:** things that can be tapped or dragged wiggle or shine when the child hesitates.
- **Error tolerant:** accidental taps do no harm, and a dragged item snaps back if it doesn't fit.
- **No menus for the child,** only a Home button.
- **Protected parent area,** reached from the landing page through a question only adults can answer (a multiplication).
- **Landscape only:** the game runs in landscape. The installed app stays in landscape everywhere, including the start and parent pages, and turns back to landscape when it comes back to the foreground, so on Android the turn picture is not needed there. If the phone is held upright (for example after coming back to the app, which ends fullscreen), a picture asks to turn it, and the game and its speech wait. A tap on the picture asks for fullscreen and landscape again.

## 7. Language and text

- The child never sees written text.
- Only minimal language is used, and it is spoken: short, child-friendly sentences such as Piko's question, number words and small exclamations from Piko.
- All spoken and written strings live in language files. The game speaks German, English and Nepali (chosen per child profile); more languages can be added without code changes.

## 8. Help levels

Help is given in stages and works without text:

1. **Gentle hint:** after a pause or a failed attempt, the game highlights what matters, for example an object that wiggles or glows.
2. **Simplify:** the same task becomes easier, with fewer objects, fewer choices, or a solution that is already half done.
3. **Demonstrate:** Piko shows the solution step by step and the child copies it, for example counting while pointing.
4. **Avoid:** because there are several paths, the child can take another one. The hard task comes back later in an easier form.

**Failing is allowed where there is another way.** As long as a place has a way around it, Piko helps (levels 1 and 2) but never gives away the answer: after simplify comes avoid, and the child tries the other way. Only where no other way is left does Piko show the solution (level 3), so the child always gets home.

A mistake is never punished; its outcome is simply visible (for example, the train doesn't fit). In the background the game records where the child needed help and adapts the next tasks.

## 9. World model

From the outside in:

### World and regions

The world is Piko's home. It consists of several **regions**, such as meadow, forest, farm and river. A region provides:

- the look (tiles and decoration),
- the matching sources,
- obstacles such as rivers or gorges.

### Mission

A mission is one round, for example "Piko got lost". It has:

- a region,
- a generated graph,
- a start (Piko) and a goal (his parents),
- its state: where the child is, what is unlocked, and which help was needed.

The graph is generated for every round from the learner model. It is a chain of segments:

- **station:** a gate on the way, with a source (tree, bush) beside it.
- **choice:** a crossing with a signpost. The **short route** has fewer places and one task that stretches the child: a little harder than their level, or a skill they have not met yet (a bridge or a gate right on the way). Failing it is allowed. The **detour** goes out to one side, has at least two places more, and costs one task more: two easier tasks, preferably skills the child already knows. Both meet again at a junction. A station with no way around stays at the child's level.

**Size of a round = the least number of tasks on the way home.** How complex a round is, is not the network itself but the number of tasks the child must solve on the shortest way to the goal (`minTasks`). Every segment adds one: a station one, a choice one on its short route (its detour costs two). A growth table in the mission template (data) says which segments a round has, by finished rounds: one station, then one choice, then two or three segments. Older children start bigger (`startByAge`): up to 4 years one task on the shortest way, at 5 two, from 6 three; from there the round grows with the finished rounds. If the child needed a lot of help in the last tasks, the next round is one step smaller. Each generated round is checked (short route has fewer places, is shorter and costs fewer tasks, its task is not easier than the detour's, the round has exactly its size in tasks on the shortest way, places keep their distance, paths don't cross, rivers only cross their own bridge); a round that fails is generated again.

### Graph

The path network of a mission. The generator builds it from the learner model and the region. Its size depends on the child's level: the youngest children get only start, one station and goal; later there are several paths.

### Nodes

A node is a place where Piko can stand. Node types:

- **Start and goal.**
- **Station:** a gate with a ticket machine and a task, for example a ticket for three apples.
- **Crossing:** has a signpost, which can itself be a small task.
- **Source:** a place to collect things, such as an apple tree. It belongs to a nearby station and is always freely accessible.

### Edges

An edge connects two nodes. Edge types:

- **Path:** freely walkable, no task.
- **Bridge or obstacle:** must be repaired, with tasks about patterns, shapes and similar skills.

Every edge has a length, so there are short, hard routes and long, easy detours. Edges can be walked in both directions and stay open once solved.

"Short" means fewer nodes and fewer tasks, not just a path that looks shorter on screen. A route with a hard task has fewer nodes and fewer tasks to the goal than the detour around it. The detour has more nodes and more tasks, each easier. The generator must keep this rule: for every hard task, the route through it has fewer nodes and fewer tasks than the easier alternative, so the child's choice of route really changes how many tasks they solve.

### Task

A task is attached to a node or an edge. It has:

- a type,
- a skill,
- a difficulty,
- help levels for Piko.

New skills are added as new task types.

### Learner model

The learner model belongs to the child, not to the world. It drives the generator and is updated after every task.

### Child profiles and play time

Parents create one profile per child on the parent page: name, age, gender, picture (an animal or a photo), how far the child counts safely, and play minutes per day. "Counts safely up to" sets the starting level of the counting skill. Each profile has its own learner model and play time; a round is not saved. The daily minutes are only checked at the end of a round: when they are used up, Piko gets sleepy and the game ends; otherwise the map stays and a big "next" button (an arrow) starts a new round; the child's picture shows a moon until the next day. All profile data stays on the device. Parents can also play a guest round that saves nothing.

### Pages

- **Landing page** (portrait in a browser, landscape in the installed app): the children's pictures as big start buttons. The tap that starts the game also unlocks sound and speech, which browsers block until the user taps.
- **Parent page** (portrait in a browser, landscape in the installed app): profiles, learning report (skill levels, recent tasks and how much help they needed, play time of the last 7 days), "play yourself", install as an app, technical notes.
- **Game** (landscape, fullscreen where the device allows it).

## 10. Rules for nodes and edges

Every new place on the map (a node such as a station, or an edge such as a bridge) follows
these rules, also for everything built later. Where a rule can be checked by a machine, `test/rules.test.js` checks it (the test
names start with the rule number); the other rules are checked by playing.

**Setup**

1. **The place explains itself; there are no characters.** A node or edge shows by itself what
   it needs: a gate has a ticket machine whose screen shows the price, a bridge shows its gaps.
   Piko says the question. The place is only the structure and its one broken part (the
   fixture), the task is only the math and is played on that fixture, so a scene shows exactly
   one problem.
   The child does the task alone, so a wrong answer is possible (counting: picking and putting
   in are two steps, section 4b). *(Test: no guards, helpers or pointers in the scenes or the
   regions, the gate has a ticket machine, every place has one fixture and every task is only
   put where its fixture is, the bridge draws no deck of its own, the scene builds one place
   and one task, the task views draw no structure, and a count task measures the picking and
   can go wrong.)*
2. **Every task trains a skill from skills.md,** with levels, prerequisites and a minimum age.
   *(Test: every task type's skills exist in `skills.json` with `maxLevel`, `needs` and
   `fromAge`, and every level generates a task.)*
3. **What the child needs lies visibly nearby,** in the same scene, like the apple tree a short
   walk from the ticket machine, at every place. *(Test: every region has a source, and the counting view grows it in the scene.)*

**Feedback**

4. **The result is visible and needs no judgement.** For example, the backpack has exactly as
   many places as requested on the lower levels, marked with digits, and the machine's screen
   lights one of the apples it shows for each apple it takes. *(Test: count tasks have numbered
   places in the backpack on the lower levels, and the machine lights one item per item.)*
5. **No "wrong" said aloud, no points, no stars.** A mistake is counted for the learner model,
   but the child only sees the situation (the machine still waits, apples are left over). The
   situation itself is the reward. *(Test: no spoken line says "wrong" or "right", in any
   language, and nothing draws a score, stars or badges.)*
6. **After solving, nobody speaks and the way opens.** The place rewards with a sound and a
   small animation: at a gate the machine gives out the ticket, at a bridge the bridge bounces once.
   Piko says nothing and hops twice. *(Test: the task and the place say nothing when it is
   solved, and no place has a thank-you line.)*

**Language**

7. **Few, spoken-only sentences in very simple language; no text to read.** *(Test: the game
   only draws digits as text, apart from Piko's sleeping "z z z".)*
8. **Every line has several equal variants,** one is picked at random. *(Test: every line Piko
   says in a task has at least two variants, in every language.)*
9. **No sound words** such as "Mmh", "Hmm" or "Psst" that a voice spells out letter by letter.
   *(Test, in every language.)*
10. **Lines always come one after another and never overlap.** *(Tests: `speech.test.js`.)*
11. **Every line is in the language files for German, English and Nepali,** with correct number
    words and plurals. *(Tests: `languages.test.js`; here: every key a task type uses exists in
    every language.)*
12. **Each language is written on its own, not translated word for word.** A line in English or
    Nepali means the same as the German one and keeps its placeholders, but it is phrased the way
    a child of that language is naturally spoken to: its own idioms, address forms and number
    words. *(Checked by a native speaker; the tests only check that meaning-carrying parts such
    as placeholders match.)*

**Help**

13. **Help levels:** first a hint without words, then simplify or count along, then Piko splits
    up, takes over a part or shows it, and finally he shows the detour. Where another way exists,
    Piko never gives away the answer: after simplify he shows the detour, and failing is allowed.
    Only where no other way is left does he show the solution. A failed stretch task costs no
    level. *(Tests: `help.test.js`, `learner.test.js`.)*
14. **Every item is counted exactly once, never twice.** Piko counts while the child picks; when
    the apples go into the machine, no number is said again. *(Test: counting happens in the
    pick step, putting in says no number.)*

**Route and generator**

15. **The hard route has fewer places and fewer tasks than the easy detour.** The short route
    has one task that stretches the child (a little harder, or a new skill); the detour has one
    task more, each easier. The round's size is the number of tasks on the shortest way. The
    generator checks this for every round. *(Tests: `generator.test.js`.)*
16. **Opened places and ways stay open, and the child can go back.** *(Tests: `graph.test.js`,
    edges work in both directions; here: a solved task stays solved.)*
17. **The result goes into the learner model:** solved, solved with help, or avoided.
    *(Tests: `learner.test.js`, including that a failed stretch task costs no level.)*

**Controls**

18. **Only tap and drag.** Targets are big, and a scene view of its own opens at the place.
    Every task drags through the one drag-and-drop block (`src/view/drag.js`), which keeps the
    hit area big and makes every grab and drop count as activity. *(Test: draggable and tappable
    objects get a hit area of at least 44 px radius in the task views, and no task view wires
    up dragging on its own.)*

**Few words** (these rules also apply to everything built later)

19. **As few words as possible; pictures and symbols carry the meaning.** Every spoken line is
    short: at most 9 words. Where a picture can say it (dots, a digit, a glowing target, a hand
    that taps on the map), the picture says it and the line is left out. *(Test: word count of every line in
    every language.)*
20. **A math question is unambiguous in simple words plus picture.** The request names the amount
    and the thing ("The ticket costs five apples"), or points at the digit on the sign, and the picture
    shows the same amount (dots or the digit on the machine's screen, numbered places). *(Test: every request line contains
    the amount and the item, or the word for "number".)*
21. **A short start.** A greeting, then one short line. The story and the controls ("tap here")
    are explained only in the first 2 rounds of a child.
    *(Test: `core/story.js`.)*
22. **The reunion at the end is shown, not told.** The family hops for joy and hearts fly; only a
    thank-you is said. *(Test: the end speaks only `end.thanks`, once.)*

**Way home**

23. **The last stretch walks by itself.** Once no task stands between the child and the parents
    (and at least one task is solved), the rest of the way is walked automatically: Piko runs
    ahead to his parents, hopping, and the child's character follows. *(Test: `freePath` finds
    the way home only when every way is open and no place on it has an unsolved task.)*

24. **Through the opened way.** When a gate opens or a bridge is mended, the child's character and
    Piko go through it together, in the scene view and on the map: in the scene they walk through
    the gate or over the bridge until both have left the picture; on the map they stop in front of
    a closed gate and walk through it once it is open; after a mended bridge the map shows them
    on the other bank right away (they crossed it in the scene, so it is not shown twice).
    This holds for every new kind of node and edge. *(Test: every place view's `exitPath` ends past
    the right edge, and the bridge's path goes over the bridge; the map stops in front of a closed
    gate and calls `passThrough` after a solved task.)*

**Bridges**

25. **A bridge opens from either side.** Tapping the place on either bank of a broken bridge, or
    the bridge itself, brings the child and Piko to the bridge and opens its scene view. This holds
    for every kind of bridge, now and later. *(Test: a tap on the near bank, on the far bank and on
    the bridge opens the scene; the map knows every bridge from its edge, not from its kind.)*

**Pointing**

26. **The things a line is about glow while Piko says it.** Every line Piko says about things in
    the scene (the screen, the tree, the backpack, the gaps, the basket) makes them glow one after
    another, starting with the line, not before. There is no helper character; the glow and
    Piko's hop show who speaks and what about. Besides, Piko shows the next action with his hand
    (a tap or a drag) when it becomes the next step, never the answer (section 4b). *(Test: Piko's lines in a scene start the glow,
    every line a task has Piko say is said with something to point at, and Piko's hand shows
    one step with one item, never the amount.)*

27. **A number is always shown with its amount.** On the machine's screen the amount is the things
    themselves (the digit with small apples below it). Wherever else a digit appears (the
    numbered places in the backpack, the numbered planks), the matching dots are shown with it, in
    rows of up to five, so the child can count when the digit is not known yet. *(Test: the
    machine's screen draws the items, not dots, and every place that draws a digit also draws
    `dotRows` for the same number.)*

**Reason for the action** (an abstract rule for every node and edge, now and later)

28. **Math is solved for a purpose: every task has a situation that needs it** (why: section 3,
    "Why math is always solved for a purpose"). The child never solves math because a game asks
    for math. The scene creates a situation that can only be
    resolved with the math, and that situation is at the same time the explanation: a visual
    hint that says *what* to do and *why*, with as few words as possible. Piko's one short line
    only names it ("The ticket costs five apples."). The place provides the situation (its
    fixture), and the task is the action that meets exactly that need; solving it is what opens
    the way.
    - **The situation must fit the kind of math.** The gate's ticket machine is the situation
      for *bringing an amount*: it shows the price as dots or a digit, takes the things one by
      one and gives out the ticket. It is only one example of the rule, not a pattern to copy. A
      different kind of task needs a different situation, also at the same kind of node: sorting
      might need a box with shape holes, one-to-one a row of chicks that each want one corn,
      ordinal a row of doors. A bridge has no machine and no ticket: there the missing deck is
      the situation, and the pattern planks or the seesaw are the deck.
    - **Check for every new task and every new place**, with the sound off: (1) Is it clear what
      blocks the way? (2) Does a picture show what is wanted (dots, a digit, a shape, a gap)?
      (3) Does solving it visibly lift the block, by itself (the machine gives the ticket, the
      bridge holds)? (4) Is the situation one the child knows from life? If an answer is no,
      the task needs its own situation before it is built.
    - A scene never shows a need that the task does not meet, and never two needs.
    - **The map shows only the place, closed or open** (a closed gate, a broken bridge). The
      fixture (the ticket machine, the deck) and the task appear only in the scene view.
    *(Test: every place names one fixture, every task is only put where its fixture is, the
    bridge has no machine or ticket, the scene builds exactly one place and one task (see
    rule 1), and no map marker draws a fixture or anything beside the place. The four
    questions are checked by playing.)*

    | Task | Place | Situation (what blocks, what is wanted, what lifts it) |
    | --- | --- | --- |
    | count, complete, digit and amount | gate | the gate is closed; the ticket machine shows the price as dots or a digit; it gives out the ticket at the last item |
    | pattern row, number row | bridge | the deck over the river is missing; the planks lie with gaps; the last right plank makes the bridge whole |
    | seesaw | bridge | the seesaw is the bridge and hangs crooked; the basket over there shows what is wanted; level, it can be walked over |

## 11. Extensibility (required by design)

- **Multiple missions:** we start with Piko's mission, but missions are interchangeable templates.
- **Arbitrary task types:** we start with early math for young children. New kinds, such as arithmetic problems or other subjects, are added as new task types without changing the core.
- **Multiple languages:** German, English and Nepali so far. All texts and voice recordings live in language files.
- **Data, not code:** missions, tasks and skills are described as data, not hard-coded.

### Planned: split a complex task into a sub-network (not built yet)

Later, a complex task on the short route can be broken into smaller sub-tasks, and the detour around it becomes an equal **sub-network** made of those sub-tasks instead of unrelated easy tasks.

- **Example:** the short route asks for "make 7 from 4 and 3" in one step at a bridge. The sub-network around it asks for the parts one after another: count 4, count 3, then put them together. Solved together, the sub-tasks train the same skill as the complex task.
- **Equal, not easier in content:** the sub-network leads to the same goal and covers the same skill. It costs more tasks (rule 15 still holds: more places, more tasks), but each one is a smaller step the child can manage.
- **Data:** a task type can declare how it splits (`split(params)` returning a list of sub-tasks with their own task types and params). The generator then builds a sub-network from that list in place of the plain detour of a choice, so places, tasks and the graph stay swappable parts.
- **Learning:** solving the sub-network counts for the sub-skills and, at a lower weight, for the complex skill, so the child can try the complex task next time.
- **Help:** the same rule applies. While the other route is open, Piko does not give the answer away on either route.

## 12. Plan

1. Learner model, skills, catalog of task patterns, and generator rules.
2. Prototype of one mission with 2 to 3 task types.
3. Expansion with more tasks, the generator, and the parent view.
4. Languages, offline installation, and polish.
