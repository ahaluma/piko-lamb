# Piko the Lamb: Game Concept

> **Note:** this document describes the first version of the game. The game is being rebuilt
> (see README.md, "The rebuild"); this document is rewritten at the end of the rebuild.

Status: draft, December 2026

## 1. Goal and audience

Piko the Lamb is a browser game that helps children aged 3 to 6 build a deeper understanding of mathematics without needing to read.

- **Platform:** runs in the browser and is playable offline (installable).
- **Technology:** Phaser.js, in a simple 2.5D world.
- **Input:** works the same with a finger or a mouse.

## 2. Story

Piko the lamb cheerfully wanders off, and the child brings him back to his parents. Every round is short, with a new path network and a new region.

**Places that explain themselves:** there are no helpers who explain. Every task needs a visible reason, and the place provides it (rule 28). A place shows by itself what it needs, each in its own way: on the path in front of a closed barrier sits a hungry bear that wants fruit, at a broken bridge the deck over the river is missing. At the start there is only one short line: the animal says what it wants ("I'm hungry! Bring me five apples, and I'll let you through."), or Piko says "The bridge is broken. Fix it to cross!". Nothing else: no instructions, no counting along, no hand. The child does the task alone, so wrong answers are possible and are counted; Piko only helps when the child is inactive for a while or gets stuck (section 8). **One problem per scene:** every place has exactly one need, and the task is played on it: the fruit goes onto the hungry bear's plate, the planks of a pattern are the bridge's deck, a seesaw is the bridge itself. Solving the task is what opens the way. All spoken lines have several equivalent variants, one is picked at random, so a round sounds a little different every day.

**The child's own character:** the child plays a small character that wears their profile picture (the chosen animal or the photo) as its head. The child taps a place, the character walks there, and Piko follows behind it, on the map and in the scenes. A guest plays the fox.

**Start of a round:** a short greeting and one short line ("Take Piko to Mum and Dad!"), while the parents light up. Only in the first two rounds a hand shows where to tap. A round that was stopped early is not kept: the next round starts with a new map, only the learning progress stays. Any tap ends the intro (rules 19 to 21).

**End of a round:** once nothing stands between the child and the parents, the last stretch is walked by itself and Piko runs ahead to his parents, hopping. The family hops for joy and hearts fly; only a thank-you is said. The map stays, and a big round "next" button (an arrow) starts a new round on a new map. Only if the daily play time is used up does Piko get sleepy and the game returns to the start page (rules 22 and 23).

Piko is also the child's friend and helper, but only when help is needed (after a pause or mistakes, section 8). **Piko knows what to do, not the math.** He knows where the tree is, where the plate is, where the hole in the bridge is and where the pieces lie, and his hand always shows that right. But at the math itself he is a child too and often wrong: when he has a go ("Let me try!"), he is right only about half the time. So his try is a proposal the child checks, never the answer. He:

- shows the next step with his hand (where the tree, the gap, the pieces are); always right,
- has a go at the math himself, counting aloud, and is right about half the time,
- points to easier detours.

**The emergency solution is not Piko's.** Only when the child fails too often and no other way is left does the right solution come, so the game can go on. It is always right, it is something else than Piko's try, and it does not count in his roughly 50 % (section 8).

## 3. Design principles

- **Tasks come from the situation.** A task is never an abstract quiz; it is part of the world (for example, a hungry bear sits in the way and wants three apples). See rules 28 and 29 and the reasons below.

### Why math is always solved for a purpose

1. **Young children cannot read the task, so the situation must explain it.** A child of 3 to 6 cannot read instructions and understands only a few spoken words. A situation they know from life (a bear sitting in the way, a bridge with a hole) says *what* to do without words. The one short line only names it.
2. **A purpose makes the math meaningful.** Children learn numbers by using them for something: sharing, paying, building. Counting five apples *for a hungry bear* is the same skill as counting five dots, but the child knows why the number matters and when it is right. An animal that wants food makes more sense to a small child than a machine that wants fruit. This is how numbers are used in everyday life, and how early-math teaching works with young children.
3. **The situation is the feedback.** Because the need is visible, the child sees by themselves whether it is met: the bear's bubble has an apple without a partner, the plank does not fit, the seesaw hangs crooked. No one has to say "right" or "wrong" (rules 4 and 5), and a mistake is just part of the situation, not a judgement.
4. **Motivation comes from the story, not from points.** The child wants to bring Piko home, so getting past the bear matters. There are no stars or scores to collect (rule 5); the open way is the reward.
5. **A real choice of route needs real obstacles.** The child can only weigh a short, harder way against a longer, easier one (section 9) if each task is an obstacle on the way, not a quiz beside it.
6. **One clear need per scene keeps it understandable.** Two needs at once (a hungry animal and a broken bridge) leave the child guessing which one counts, and solving one would "repair" the other for no visible reason. So every scene shows exactly one need, and the task meets exactly that one (rules 1 and 28).
- **Visible feedback.** The result is shown, not judged. For example, the bear's thought bubble shows the apples it wants, and its plate has numbered places on the lower levels, so the child can compare. The bear eats only when the amount is exactly right; otherwise what has no partner wiggles, and it says what it wants and whether it is too many or too few.
- **No punishment, no points, no stars.** The situation itself is the reward: the bear makes way, the bridge holds, Piko gets home.

### A node is a black box; an obstacle is the task

The core idea: at every node and every edge the child solves a task, and only then may they go on.

**A node is a black box, like a little village.** How the child gets out of it can become as complex as needed. Inside a node there can be all kinds of things: a slide here, an ice-cream van there, and a gate with a bear in front of it. Some of them are just there to play with or look at; the **obstacles** among them are the math tasks. A node holds **0 to n obstacles**, and the child may cross it once all of them are cleared. Its way out is its **barrier** (closed or open). The barrier is not a task of its own; it is only the node's door, and it opens once every obstacle inside is cleared. A node with no obstacle (a plain place on the path) can be crossed right away and needs no barrier. Then the child and Piko visibly walk *through* it. On the map a node shows only its barrier, closed or open: what is inside appears in the scene view. So far a station holds one obstacle, the hungry bear on the path in front of the barrier; several obstacles per node (one after another, or side by side) are the next step. An **edge** (a bridge) is a single obstacle: the broken deck.

**An obstacle is the task.** Before, the bear had a basket the child had to fill at a tree further away and carry back, which took walking back and forth and sentences. The bridge already worked better: the hole in the bridge is the task, and solving it mends the way. So every obstacle follows one pattern (rule 29):

1. **The obstacle visibly blocks the way.** A river without a deck, a bear sitting on the path in front of the barrier, later a rock or a door with empty holes. That the way is blocked is clear without words.
2. **The obstacle shows by itself what it needs.** Gaps in the bridge, the apples in the bear's thought bubble, a seesaw hanging crooked, holes shaped like things. The picture is the task; the line is at most a short call.
3. **The material lies right beside it, and the child puts it straight in.** No carrier in between (like the basket before) and no walking: the child drags a piece to where it belongs. This is the move small children try anyway: they drag the apple from the tree straight to the bear.
4. **The obstacle reacts with its body, never with "wrong".** A wrong plank falls back, the seesaw tilts, the bear's apples without a partner wiggle and it shakes its head. The child sees the mistake by themselves, and the learner model counts it.
5. **Solved, the obstacle clears the way.** The bridge holds; the bear gets up and steps off the path. Once every obstacle of a node is cleared, its barrier swings open, and the child and Piko walk through it by themselves.

**How the three obstacles we have show their question (rule 30).** At the bear, its bubble and then its plate glow while it says what it wants, and an arrow stays at the plate. At the plank bridge, the open gaps and then the planks glow, and an arrow stays at the next open gap. At the seesaw, the basket over there and then the child's basket glow, and an arrow stays at the child's basket. The arrow shows where things go, never which piece or how many.

**When the obstacle looks.** Every task names one of three ways (`checks` in its logic):
- **per piece** (`piece`): every piece is checked the moment it is put in. Pattern and number bridges.
- **live** (`live`): the obstacle shows its state all the time. The seesaw tilts with every thing.
- **once the child stops** (`settle`): for an amount ("bring me five") the obstacle waits until nothing was put in or taken out for a few seconds, and only then looks (`src/view/settle.js`). This is needed so the child counts and decides by themselves when it is enough; nothing stops them at the right number. A grab cancels the wait, so a child who is still thinking is not interrupted. While it waits, the obstacle shows that it is about to look (the bear's thought dots appear one by one), so the wait is never silent (rule 30).

**Several obstacles per node (next step).** A node can hold several obstacles, for example a bear and a door with two locks behind it. Each is one task in the same pattern, and the barrier opens only when all are cleared. This fits the equal sub-networks planned in section 11.

### Show the question, allow the mistake, confirm the right answer

A child of 3 to 6 must understand the question without reading and with as few words as possible, and must find out by themselves whether the answer is right. So every obstacle follows one more pattern (rule 30):

1. **Show everything the child needs, visually, even several times when there is room.** Use every means: the setup of the scene itself (the gaps in the deck, the plate in front of the bear), a speech or thought bubble (the bear's bubble with five apples), a pointer at the place where something goes, a highlight on what matters, and Piko acting it out (he runs to a button and presses it, and the question appears). Showing the same thing twice is good, not redundant: for example the wanted amount in the bear's bubble *and* as empty places on its plate.
2. **Audio only when the picture is not enough.** If the question cannot be shown clearly, understandably and unambiguously with pictures alone, a short spoken instruction is added. Language is the last means, not the first (section 7).
3. **Mistakes are allowed.** Nothing stops the child before they answer, and a wrong answer costs nothing but a try. The child may try again as often as they like (help comes as in section 8).
4. **A right answer is confirmed by the world.** The bridge is finished and the child and Piko walk on; the obstacle opens (the bear steps aside, the barrier swings up). A short sound and the open way confirm that it was right.
5. **A not-yet-right answer gets direct feedback.** As long as the bridge does not work or the obstacle is still there, the child sees and hears at once that the answer is not right yet: the piece falls back, the seesaw hangs crooked, what has no partner wiggles, the bear shakes its head. Never "wrong", never a punishment, and never a silent wait in which the child cannot tell whether anything happened.

**Showing the question is not help.** Rules 13 and 26 say "no help at the start". That stays: at the start nobody shows *how* to solve it or what the answer is (no hand that drags, no counting along, no right piece that glows). But *what* is asked (where the gap is, what the bear wants, which basket must match) may and should be shown from the start, with every means above. Help (section 8) begins only where the scene shows the action or the answer.
- **As little language as possible.** See section 5.
- **Simple start screen.** There is no growing home map, just a simple start screen.
- **The child can go "home" at any time,** and progress is kept. Resetting progress is only possible in the parent area.

## 4. Two views: map and scene

The game switches between two views.

1. **Map view:** the whole map of the mission is visible, with Piko, the paths, the places and the goal (his parents). The child always sees where Piko has to go. On the map the child only taps the next place, and Piko walks there. A station shows only its barrier, closed or open (the node is a black box); a bridge shows whether it is broken or whole. The barrier stands across the path, and the child and Piko stop in front of a closed one; once it is open they walk between its posts. A broken bridge opens its scene from either bank, and a tap on the bridge itself works too (rule 25).
2. **Scene view:** when Piko reaches a place with a task (a bear sitting in the way, a broken bridge), a separate, detailed scene opens. It shows a beautiful landscape with sky, hills, flowers, butterflies and birds, and the task is played there with large, simple elements:
   - A scene is put together from two templates: the **place** (section 4a) and the **task**. The place draws the structure and its one need (the **obstacle**: the hungry bear in front of the station's barrier, the bridge's missing deck); the task is played on that obstacle, with its other props (the tree, the pile of planks) in a free area. So a scene always shows exactly one problem.
   - At a station, a hungry bear sits on the path in front of the closed barrier, the station's way out. The tree grows right beside it, and a plate lies in front of it. The bear says "I'm hungry! Bring me three apples, and I'll let you through." Its thought bubble shows what it wants as the things themselves (three apples, or the digit 3 with three small apples). The plate is either empty or already holds some apples (complete). The child drags apples straight from the tree onto the plate (or onto the bear). Once the child stops, the bear matches the plate to its bubble, pair by pair. Exactly right, it eats, says thank you, gets up and steps off the path, and the barrier swings open. Otherwise what has no partner wiggles, and it says "I want three apples. That's too many." (or "too few") and waits (section 4b).
   - At a bridge, the river has posts and rails but no deck; the empty deck lights up and Piko says only "The bridge is broken. Fix it to cross!". No instructions, no counting. The task is the deck: the planks of a pattern or number row lie over the river with gaps in it, or a seesaw spans the river, the child's basket on the near bank and the other on the far bank. The planks or things to choose from wait right above the bridge, where they go. Once the task is solved, the bridge holds (a chime and a bounce), and the child and Piko walk over it. Bridges need no animal.
   - The tasks: put apples from the tree onto the bear's plate (count, complete, digit and amount; section 4b); drag the plank that continues a pattern of colours or numbers into each gap of the bridge's deck; put the same things, in the same number, into the child's basket of the seesaw bridge as lie in the basket over there, until it lies level (a higher level mixes two kinds in different numbers).
   - **Help only when needed:** if the child does nothing for a while, Piko shows the next step with his hand and the things that matter glow: the tree, the plate and the bear's bubble at a station; the gap and the planks, or the seesaw's baskets, at a bridge (section 8).
3. **Back to the map:** once the task is solved, with or without help, Piko says nothing (only a fed animal says thank you): the place rewards with a sound and a small animation (the bear steps off the path and the barrier opens, the bridge bounces once), and Piko hops twice. The child and Piko walk through the barrier, between its posts, or over the bridge. Behind it stands a **slide** (see "Slides" below): the picture follows them to it, they climb its ladder, slide down together and leave the picture, and the map comes back with the way open. There they walk through the barrier; after a bridge they already stand on the far bank, because they crossed it in the scene. Then they continue to where the child wanted to go (rule 24).

If the child needs help level 4 (avoid) and another way exists, a signpost in the scene points back to the map, where the start of the other way is highlighted.

### Slides: the fun way out

Behind the last obstacle of every node and on the far side of every bridge stands a slide, so that the child and Piko also have fun. A slide is no task and asks nothing: it is the reward of the open way. Once the way is open, the picture follows the child and Piko to it; they climb its ladder and slide down together, then leave. There are nine kinds with different forms (`src/view/slides.js`): straight, waves, spiral, tube, zigzag, elephant (the chute is its trunk), rainbow, snake and camel (two humps). Each place always has the same slide, and places differ, so the child meets new slides on the way.

### The bridges

| Bridge | Skill | What is missing, how it reacts |
| --- | --- | --- |
| Plank bridge | `pattern`, `number-sequence` | planks in a row; a wrong plank falls back |
| Seesaw | `compare-sets` | hangs crooked until both baskets hold the same |
| Shape bridge | `shapes` | plates with holes shaped like forms; only the stone of the same form and size clicks in; level 3 turns the stones (from age 5) |
| Stairs bridge | `order-size` | a stair built from the bottom up, each block one longer; a wrong block tips over and rolls back; then a ramp down |
| Building-plan bridge | `position` | a grid of fields; the crate's lid shows the plan (never mirrored); a tile that does not belong there slides back |
| Ball bridge | `chance` (from age 5) | balls of a colour are missing; ball machines with visible balls; the choice of the machine with the better chance is measured, not the luck; after three wrong balls in a row the better machine surely gives the colour; wrong balls stay in the tray and roll back at the end |

The bridges with gaps share one block (`src/tasks/GapDeckView.js`); each adds only its look and its rule for when a piece fits.

## 4a. Places and tasks are templates

A scene is a **place** plus a **task**: a seesaw bridge and a pattern bridge differ only in their task. Every place has exactly one **obstacle**, its broken part, and a task is played on it, so a scene never shows two problems. A task type names the obstacles it can be played on (`obstacles`): counting feeds an `animal` (the bear at a station), patterns, number rows and the seesaw make a `deck` (bridge). A new task can learn a new obstacle later (for example counting planks onto a deck).

- **Place template** (`src/data/places/<id>.json` and `src/places/<id>/`): where it stands in the graph (a station node or a bridge edge), the structure in the scene and its marker on the map (`src/places/<id>/marker.js`), its obstacle (`obstacle` in the data; `animal()` for an animal, `deck()` for a deck), its one short line if it has one (`line`), a free area, the reward and the way out. So far: `gate`, the station (a node: a barrier across the path and, in front of it, its obstacle, a hungry bear; fed, the bear steps off the path and the barrier opens) and `bridge` (obstacle: the missing deck; line "The bridge is broken."; the bridge bounces, walk over it).
- **Task** (`src/tasks/<id>/`): only the math. It is played on the place's obstacle and brings its own setup: it draws its other props in the free area. It says nothing beyond the obstacle's wish (the animal's "Bring me five apples"); the bridge tasks are wordless. Help (the hand, counting aloud) comes only after a pause or mistakes.
- **Building blocks** (`src/view/`): the hungry animal with its thought bubble and its own voice (`animal.js`), the glow that shows what a line is about (`highlight.js`), the arrow that stays where things go (`pointer.js`), drag and drop with drop targets (`drag.js`), and the drawn things (`draw.js`), and the wait for "once the child stops" (`settle.js`). New places and tasks are put together from them.
- The generator picks the place from the mission template (station or bridge) and the task from the skill the child should practise, among the task types that fit that place's obstacle.

## 4b. Feeding the hungry bear

The count tasks (count, complete, digit and amount) are played on the bear that sits in front of the station's barrier. The tree grows right beside it, and its plate lies in front of it, so picking and giving are one short drag. There is nothing to carry and no walking: small children drag the apple from the tree straight to the bear anyway, so that is the way to play.

1. **Pick and give:** the child drags apples from the tree onto the plate, or onto the bear itself (they land on the plate). Apples can also go back onto the tree. Nobody counts along: the child counts. The plate is either empty at the start or already holds some apples (complete: the child brings the rest). On the lower levels its places are numbered, with more places than wanted.
2. **The child stops, the bear looks:** when nothing was put on or taken off for a few seconds (rule 29, "once the child stops"), the bear matches the plate to its bubble, one apple on the plate with one in the bubble, pair after pair.

**The bear checks the amount**, like a real one would: exactly right, it eats the apples, says thank you ("Thank you! Yummy!"), gets up and steps off the path, and the barrier opens. Too few: the apples in its bubble without a partner wiggle, it growls and says "I want five apples. That's too few.", and waits for more. Too many: the apples on the plate without a place wiggle, it shakes its head and says "That's too many."; the child takes some back to the tree. Each refusal is a mistake for the learner model. This is where the skill is measured. The child sees what was missing or too much, and nobody says "wrong".

**No help at the start.** Only after a pause or a mistake does Piko show the next step: his hand drags an apple from the tree onto the plate (after "too many": from the plate back to the tree), and the bubble and the plate glow. He shows the action, never the answer: how many is the child's to find. Next, Piko has a go himself ("Let me try!"): he fills the plate to his own count, aloud, and is right only about half the time; the child can still change it before the bear looks, and a refusal of Piko's untouched try is not the child's mistake. Only where no other way is left does the emergency solution put exactly the right amount on the plate, and the bear looks at once. This setup belongs to the count tasks only; other tasks bring their own.

## 5. Graphics and offline use

- The look is bright, friendly and detailed in the scene view, and clear and simple in the map view.
- Graphics come from free asset packs with a CC0 license (Kenney: trees, bushes, grass, flowers, clouds, and animal heads as profile pictures), or are drawn in code (characters, fruit, hills). All graphics are stored in the repository and bundled with the game. Nothing is loaded from the internet, so the game stays fully playable offline.
- Every third-party asset and its license is listed in `ASSETS.md`.

## 6. Controls

- **Only two gestures:** tap and drag. No swiping, no long press, no multi-finger gestures for the child.
- **Tap to move:** the child taps a place and Piko walks there by himself. No steering needed.
- **Stations and bridges:** tapping a station where the bear still sits opens its scene. A broken bridge opens from either bank, or when the bridge itself is tapped.
- **Walking by itself:** going through an opened barrier or over a mended bridge, and the last stretch home, need no tap.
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

No help is given at the start of a task: only the question is shown (rule 30), never how to solve it or the answer. Help comes only when the child is inactive for a while or makes mistakes.

1. **Hint, without words (Piko knows where):** Piko shows the next step with his hand, and what matters glows: the tree, the plate and the bear's bubble at a station; the gap and the planks, or the two baskets of the seesaw, at a bridge. This is always right: Piko knows where things are.
2. **Piko's try (Piko guesses the math):** Piko says "Let me try!" and has a go himself, counting aloud: he fills the plate, puts a plank into the gap, or fills the seesaw's basket. He is right only about half the time (`src/core/piko.js`): a wrong amount is one too many or too few, a wrong plank falls back (that is not the child's mistake). The child sees whether it fits, and checks or corrects it.
3. **Emergency solution (not Piko's):** only where no other way is left and the child failed too often, the task is solved right, so the game goes on: the plate gets exactly the right amount and the bear looks at once, every gap gets its plank, the seesaw gets what lies over there. It is always right, it is not presented as Piko's, and it is not part of his roughly 50 %. The learner model counts it as help level 3.
4. **Avoid:** because there are several paths, the child can take another one. The hard task comes back later in an easier form.

**Failing is allowed where there is another way.** As long as a place has a way around it, there is help (levels 1 and 2) but never the answer: after Piko's try comes avoid, and the child tries the other way. Only where no other way is left does the emergency solution come (level 3), so the child always gets home.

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

- **station:** a node with a barrier; inside, a bear sitting in the way, with a source (tree, bush) beside it.
- **choice:** a crossing with a signpost. The **short route** has fewer places and one task that stretches the child: a little harder than their level, or a skill they have not met yet (a bridge or a station right on the way). Failing it is allowed. The **detour** goes out to one side, has at least two places more, and costs one task more: two easier tasks, preferably skills the child already knows. Both meet again at a junction. A station with no way around stays at the child's level.

**Size of a round = the least number of tasks on the way home.** How complex a round is, is not the network itself but the number of tasks the child must solve on the shortest way to the goal (`minTasks`). Every segment adds one: a station one, a choice one on its short route (its detour costs two). A growth table in the mission template (data) says which segments a round has, by finished rounds: one station, then one choice, then two or three segments. Older children start bigger (`startByAge`): up to 4 years one task on the shortest way, at 5 two, from 6 three; from there the round grows with the finished rounds. If the child needed a lot of help in the last tasks, the next round is one step smaller. Each generated round is checked (short route has fewer places, is shorter and costs fewer tasks, its task is not easier than the detour's, the round has exactly its size in tasks on the shortest way, places keep their distance, paths don't cross, rivers only cross their own bridge); a round that fails is generated again.

### Graph

The path network of a mission. The generator builds it from the learner model and the region. Its size depends on the child's level: the youngest children get only start, one station and goal; later there are several paths.

### Nodes

A node is a place where Piko can stand. Node types:

- **Start and goal.**
- **Station:** a node, a black box with a barrier as its way out and its obstacles inside; so far one, a hungry bear with a task on it, for example three apples for the bear.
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

1. **The place explains itself; no helper explains.** A node or edge shows by itself what
   it needs: in front of the barrier sits a hungry bear whose thought bubble shows what it wants, a
   bridge shows its gaps. A creature may *be* the need (the hungry animal): it says what it wants
   and how it feels, never how to get it, and it shows nothing. The place is only the structure
   and its one need (the obstacle), the task is only the math and is played on that obstacle, so a
   scene shows exactly one problem.
   The child does the task alone, so a wrong answer is possible (counting: the bear looks only
   once the child stops, and eats only the exact amount, section 4b). *(Test: no guards,
   helpers or pointers in the scenes or the regions, the station has a hungry bear that never
   shows how, every place has one obstacle and every task is only put where its obstacle is, the
   bridge draws no deck of its own, the scene builds one place and one task, the task views draw
   no structure, and the animal checks the amount and refuses a wrong one.)*
2. **Every task trains a skill from skills.md,** with levels, prerequisites and a minimum age.
   *(Test: every task type's skills exist in `skills.json` with `maxLevel`, `needs` and
   `fromAge`, and every level generates a task.)*
3. **What the child needs lies visibly nearby,** in the same scene, like the apple tree a short
   right beside the hungry bear, at every place. *(Test: every region has a source, and the counting view grows it in the scene.)*

**Feedback**

4. **The result is visible and needs no judgement.** For example, the bear's bubble shows the
   apples it wants, and its plate has numbered places on the lower levels, marked with digits,
   so the child can compare. *(Test: count tasks have numbered places on the plate on the lower
   levels, and the bubble shows the amount.)*
5. **No "wrong" said aloud, no points, no stars.** A mistake is counted for the learner model,
   but the child only meets the situation: what has no partner wiggles, and the bear says what it
   wants and whether it is too many or too few. The situation itself is the reward. *(Test: no
   spoken line says "wrong" or "right", in any language, and nothing draws a score, stars or
   badges.)*
6. **After solving, Piko says nothing and the way opens.** The place rewards with a sound and a
   small animation: at a station the fed bear steps off the path and the barrier opens, at a bridge the
   bridge bounces once. Piko says nothing and hops twice. Only a creature whose need was met
   (the hungry animal) says thank you, once. *(Test: the task and the place say nothing when it
   is solved, no place has a thank-you line, and only the fed animal says `count.thanks`, once.)*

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

13. **Help levels:** no help at the start. After a pause or mistakes, first a hint without
    words (Piko's hand shows where, always right), then Piko's own try at the math (right only
    about half the time; the child checks it), and finally the detour. Where another way exists,
    there is never the answer: after Piko's try comes the detour, and failing is allowed. Only
    where no other way is left comes the emergency solution: always right, not Piko's, not part
    of his rate, only so the game goes on. A failed stretch task costs no level. *(Tests:
    `help.test.js`, `piko.test.js` (Piko is right about half the time), `learner.test.js`; here:
    the tasks say and show nothing at the start, the hand comes only as help, Piko's try uses
    his guess, and the emergency solution never guesses.)*
14. **Nobody counts along; the child counts.** Picking, giving and filling a basket say no
    number. Only Piko's try (help level 2) counts aloud, each item once. *(Test: no number is
    spoken while picking, handing over or filling; only Piko's try counts.)*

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

19. **As few words as possible; pictures and symbols carry the meaning.** At the start of a task
    there is one short line at most (the animal's wish, or "The bridge is broken."), no
    instructions. Every spoken line is short: at most 9 words. Where a picture can say it (dots, a digit, a glowing target, a hand
    that taps on the map), the picture says it and the line is left out. *(Test: word count of every line in
    every language.)*
20. **A math question is unambiguous in simple words plus picture.** The request names the amount
    and the thing ("Bring me five apples, and I'll let you through."), or points at the digit in the
    bubble, and the picture shows the same amount (the apples or the digit in the animal's bubble,
    numbered places). The animal's answers name it too ("I want five apples. That's too many."). *(Test: every request line contains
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

24. **Through the opened way.** When a barrier opens or a bridge is mended, the child's character and
    Piko go through it together, in the scene view and on the map: in the scene they walk through
    the barrier (between its posts) or over the bridge until both have left the picture; on the
    map they stop in front of a closed barrier and walk between its posts once it is open; after a mended bridge the map shows them
    on the other bank right away (they crossed it in the scene, so it is not shown twice).
    This holds for every new kind of node and edge. *(Test: every place view's `exitPath` ends past
    the right edge, and the bridge's path goes over the bridge; the map stops in front of a closed
    station and calls `passThrough` after a solved task.)*

**Bridges**

25. **A bridge opens from either side.** Tapping the place on either bank of a broken bridge, or
    the bridge itself, brings the child and Piko to the bridge and opens its scene view. This holds
    for every kind of bridge, now and later. *(Test: a tap on the near bank, on the far bank and on
    the bridge opens the scene; the map knows every bridge from its edge, not from its kind.)*

**Pointing**

26. **The things a line is about glow while it is said.** Every line about things in the scene
    (the bear's bubble, the plate, the missing deck) makes them glow one after another,
    starting with the line, not before. The glow, Piko's hop and the animal's moving mouth (and
    its deeper voice) show who speaks and what about. As help only, Piko shows the next action
    with his hand (a tap or a drag), never the answer (sections 4b and 8). *(Test: lines in a
    scene start the glow, the animal's lines about the amount and the bridge's line point at
    something, and Piko's hand shows one step with one item, never the amount.)*

27. **A number is always shown with its amount.** In the animal's thought bubble the amount is the
    things themselves (the digit with small apples below it). Wherever else a digit appears (the
    numbered places on the plate, the numbered planks), the matching dots are shown with it, in
    rows of up to five, so the child can count when the digit is not known yet. *(Test: the
    bubble draws the items, not dots, and every place that draws a digit also draws `dotRows`
    for the same number.)*

**Reason for the action** (an abstract rule for every node and edge, now and later)

28. **Math is solved for a purpose: every task has a situation that needs it** (why: section 3,
    "Why math is always solved for a purpose"). The child never solves math because a game asks
    for math. The scene creates a situation that can only be
    resolved with the math, and that situation is at the same time the explanation: a visual
    hint that says *what* to do and *why*, with as few words as possible. The one short line
    only names it ("I'm hungry! Bring me five apples.", "The bridge is broken."). The place provides the situation (its
    obstacle), and the task is the action that meets exactly that need; solving it is what opens
    the way.
    - **The situation must fit the kind of math, and the child's world.** The station's hungry
      animal is the situation for *bringing an exact amount*: it wants food (which a small child
      understands better than a machine that wants fruit), shows the amount in its thought bubble,
      eats only when it is exactly right, and says thank you. It is only one example
      of the rule, not a pattern to copy. A
      different kind of task needs a different situation, also at the same kind of node: sorting
      might need a box with shape holes, one-to-one a row of chicks that each want one corn,
      ordinal a row of doors. A bridge has no animal: there the missing deck is
      the situation, and the pattern planks or the seesaw are the deck.
    - **Check for every new task and every new place**, with the sound off: (1) Is it clear what
      blocks the way? (2) Does a picture show what is wanted (dots, a digit, a shape, a gap)?
      (3) Does solving it visibly lift the block, by itself (the bear steps off the path and the
      barrier opens, the bridge holds)? (4) Is the situation one the child knows from life? If an answer is no,
      the task needs its own situation before it is built.
    - A scene never shows a need that the task does not meet, and never two needs.
    - **The map shows only the way through, closed or open:** a node's barrier (the node is a
      black box), a broken or whole bridge. The obstacles inside a node and the task (the bear,
      the tree, the fruit, the amount) appear only in the scene view.
    *(Test: every place names one obstacle, every task is only put where its obstacle is, the
    bridge has no animal, machine or ticket, the scene builds exactly one place and one task (see
    rule 1), and no map marker draws an obstacle inside a node or the task. The four
    questions are checked by playing.)*

    | Task | Place | Situation (what blocks, what is wanted, what lifts it) |
    | --- | --- | --- |
    | count, complete, digit and amount | station | a hungry bear sits in front of the closed barrier; its bubble shows how many apples it wants (or a digit); with exactly that many on its plate it eats, says thank you and steps aside, and the barrier opens |
    | pattern row, number row | bridge | "The bridge is broken."; the deck over the river is missing; the planks lie with gaps; the last right plank makes the bridge whole |
    | seesaw | bridge | the seesaw is the bridge and hangs crooked; the basket over there shows what is wanted; level, it can be walked over |

**Nodes and obstacles** (an abstract rule for every node and edge, now and later)

29. **A node is a black box; an obstacle is the task** (why and how: section 3, "A node is a
    black box; an obstacle is the task"). A node is like a little village: it can hold things to
    play with or look at (a slide, an ice-cream van) and 0 to n obstacles, which are the math
    tasks; it may be crossed once all of them are cleared (with none, right away); its way out is
    a barrier; the barrier is no task, it opens once every obstacle inside is cleared, and the
    child and Piko walk through it, between its posts. On the map a node shows only its barrier.
    An edge is one obstacle. Every obstacle visibly blocks the way and shows by itself what it
    needs; the material lies right beside it, and the child puts it straight in, with no carrier
    and no walking; it reacts with its body, never with "wrong"; and solved, it clears the way.
    Every task names when its obstacle looks: per piece, live, or once the child stops (for an
    amount, so the child decides when it is enough). *(Test: every task type names `checks`
    (`piece`, `live` or `settle`); counting has no basket and no walking, drops on the bear land
    on its plate, the bear looks only once the child stops and matches the plate to its bubble;
    the station has a barrier across the path, the way out goes through it, and it opens only in
    the reward; the map marker draws only the barrier, across the way.)*

**Child-friendly controls** (an abstract rule for every obstacle, now and later)

30. **Show the question, allow the mistake, confirm the right answer** (why and how: section 3,
    "Show the question, allow the mistake, confirm the right answer"). Everything the child needs
    to understand the question is shown visually, several times when there is room, with every
    means: the setup of the scene, a speech or thought bubble, a pointer, a highlight, Piko
    acting it out (running to a button and pressing it). A spoken instruction is added only when
    the pictures cannot make the question clear and unambiguous. Mistakes are allowed. A right
    answer is confirmed by the world: the bridge is finished and they walk on, the obstacle opens.
    As long as it is not right, the child gets direct feedback that it is not right yet (the piece
    falls back, the seesaw hangs crooked, the bear shakes its head), never "wrong" and never
    silence. Showing *what* is asked is allowed from the start; showing *how* to solve it or the
    answer stays help (rules 13 and 26, section 8). *(Check for every new obstacle, with the
    sound off: can the child tell what is asked, and after each try whether it is right yet? If
    not, add a picture first, and a spoken line only if a picture cannot do it. Test: every task
    reports a wrong try as a mistake and ends in `onSolved`, and every place has a reward that
    opens the way.)*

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
