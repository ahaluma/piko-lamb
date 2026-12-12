# Piko the Lamb: Skill Map

> **Note:** this document describes the first version of the game. The game is being rebuilt
> (see README.md, "The rebuild"); this document is rewritten at the end of the rebuild.

Status: in use, December 2026. Built so far: `count`, `complete`, `numeral-set`, `pattern`,
`number-sequence`, `compare-sets`, `shapes`, `order-size`, `position`, `chance`.

This map turns the long list of early math skills (about 150 items in 16 chapters, numbered
1.1 to 16.8 below) into what the game needs: a small core for version 1, an age band for each
skill, prerequisites, and the place in the world where the skill shows up as a task.
See [concept.md](concept.md) for the world model. Skills are data (`src/data/skills.json`);
this document is the plan for that file and for the task types still to be built.

## 1. Rules for the map

- **Nothing to read, nothing to say.** The child answers by tapping and dragging. The game may
  speak (number words, Piko's question), but a skill that needs the child to speak, read or
  explain is not a task.
- **No sums.** Numbers and digits may appear. Composing, splitting and completing sets are
  shown with objects in a backpack, a basket or a tray, never as "5 + 3 = ?".
- **Tasks come from the situation.** Every skill has a place in the world (section 2)
  that shows what it needs; there are no characters, Piko says the question.
- **One skill, many situations.** A skill should appear with different objects, places and
  task types over time, so that the child learns the idea and not one screen.
- **Knowing, not guessing.** The learner model already levels up only after two clean solves in
  a row. Tasks with few choices (2 or 3) need that streak most, because guessing is likely.
- **Levels 1 to 3 per skill.** As in `skills.json`, each skill has three levels. Level 1 is
  meant for the youngest age band in which the skill appears; a skill can grow across bands.

## 2. Places in the world

| Place | In the repo | What it asks for |
| --- | --- | --- |
| **Station** | `station` | Sets and numbers: bring, give, fill or split. The obstacle is the task (concept.md, rules 28 and 29), and each kind of task needs its own obstacle: bringing an amount has the hungry bear sitting in front of the station's barrier; sorting, one-to-one or ordinal need their own (a shape box, chicks that each want one corn, a row of doors). A source (tree, bush) is beside it. |
| **Bridge (obstacle)** | `bridge` | Put the missing pieces back: patterns, sequences, shapes, sizes. The missing deck is the situation; the task's pieces are the deck. Piko says only "The bridge is broken." No animal, no machine. |
| **Signpost (crossing)** | `signpost` (new) | One short choice that repairs the sign: digits, comparing, positions. |
| **Route choice (map)** | the graph itself | Choosing between short and long ways. Observed, never a task. |

A signpost task must never decide which way the child walks; the child still chooses the
route on the map. The task only fixes the sign (for example, the sign has fallen over and the
child picks the right board to put it back).

## 3. Core skills for version 1

Twenty skills: nineteen task skills, including the two that already exist (`count`, `pattern`),
plus `route`, which is observed only. IDs are short, lower case and kebab-case, like the
existing ones. "Source" names the items in the original list.

### Numbers and sets (gate and signpost)

| ID | Skill | Source | From age | Levels 1 / 2 / 3 | Needs | Place | In-world example |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `one-to-one` | Give each one exactly one | 2.4, 2.15 | 3–4 | 2–3 / 4–5 / up to 6, with leftovers | none | gate | Each of the hen's chicks gets one corn; is a chick left without one? |
| `subitize` | See small sets at a glance | 2.1 | 3–4 | 1–3 / up to 4 / up to 5, dice and scattered | none | gate, signpost | The animal's bubble shows a basket of pears for a moment; the child picks the card with as many dots. |
| `count` (exists) | Count out a set for a number | 2.3, 2.5, 2.10 | 3–4 | 1–3 / 2–5 / 3–6 without slots | `one-to-one` | gate | The hungry bear in front of the barrier wants 4 apples; put them from the tree onto its plate. (`count-collect`) |
| `compare-sets` (exists) | More, fewer, the same | 2.8, 2.6 | 3–4 | very different / differ by 2 / differ by 1 or equal, spread out | `count` (until `subitize` exists) | bridge | The seesaw: the basket over there holds 3 apples; put 3 in your basket until it is level. Level 3 mixes two kinds in different numbers. (`balance`) |
| `ordinal` (new) | First, second, third | not in the list | 4–5 | 1st–3rd / up to 5th / up to 5th, from the other end | `count` | gate | "Bring me the apple from the third tree." |
| `match-sets` | The same amount, shown differently | 2.7, 1.15 | 4–5 | dots to objects up to 4 / up to 6 / fingers and dice up to 8 | `count`, `subitize` | gate | The animal's bubble shows 5 dots; the child picks the basket with 5 plums. |
| `numerals` | Number word and digit | 1.1, 1.2, 1.4 | 4–5 | 1–3 / 1–5 / 1–10, with 6 and 9 | `count` | signpost | The owl says "four"; the child picks the board with 4 to put the sign back. |
| `numeral-set` (exists) | Digit and amount | 1.14 | 4–5 | 1–3 / 1–5 / 1–10 | `numerals`, `count` | gate | Like `count`, but the bear's bubble shows the digit 6 with the apples. (`count-numeral`) |
| `complete` (exists) | Fill up to a given total | 2.13, 3.3 | 4–5 | tray of 4–5 / tray of 6 / ten-frame | `count` | gate | The bear wants 6 and 4 apples are on its plate; bring the rest. (`count-complete`) |
| `number-sequence` (exists) | Number order, next and missing | 1.6–1.9 | 4–5 | dots 1–5 / digits 1–5 / digits 1–10, two gaps | `numerals` | bridge | The planks are numbered 1, 2, _, 4, 5; put the missing plank in. (`number-row`) |
| `count-back` (new) | Counting backward | not in the list | 5–6 | from 5 / from 10 / from 10, two gaps | `number-sequence` | bridge | The planks go down the hill: 5, 4, _, 2, 1. |
| `split` | Split a set in two, several ways | 2.11, 3.1, 3.2 | 5–6 | 4–5 / 6–7 / up to 10, find a second way | `count`, `complete` | gate | Two hungry squirrels share 6 nuts: one tray each, both trays full. |
| `five-frame` | See 5 and 10 as structure | 3.7, 2.14 | 5–6 | 6–7 as 5 and more / up to 10 / ten-frame at a glance | `subitize`, `complete` | gate | The tray is a ten-frame; the screen shows 7 as a full row of 5 and 2. |

### Patterns, shapes and order (bridge)

| ID | Skill | Source | From age | Levels 1 / 2 / 3 | Needs | Place | In-world example |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `pattern` (exists) | Continue and fill a repeating pattern | 4.1–4.3 | 3–4 | AB / AAB, ABB / ABC, AABB | none | bridge | The row of planks goes red, blue, red, _; drag the matching plank. (`pattern-row`) |
| `pattern-error` | Find the wrong piece | 4.8 | 5–6 | AB / AAB / ABC | `pattern` | bridge | One plank doesn't fit the pattern; tap it and swap it. |
| `shapes` (exists) | Basic shapes, any size or turn | 7.1, 7.3, 7.4 | 3–4 | circle, square, triangle / plus rectangle, sizes, one stone too big or small / turned (from age 5) | none | bridge | The shape bridge: the plates over the river have holes shaped like forms; pick the stone that fits. (`shapes`) |
| `sort` | Sort by one feature, then two | 5.1, 5.2, 5.10 | 3–4 | colour / shape or size / two features | `shapes` from level 2 | gate | The goat only eats red berries; put the red ones in her basket. |
| `order-size` (exists) | Order by size, length, height | 5.5, 5.6, 10.1, 10.2 | 3–4 | 3 blocks with dots / 4 with dots, one too many / 5 close in length, no dots, one too many | none | bridge | The stairs bridge: build the stair from the bottom up, each block one longer than the last. (`order-size`) Stepping stones (size, number line) come later. |
| `position` (exists) | On, under, next to, between, left, right | 6.1–6.3 | 3–4 | 1 row of 3, 2 colours / 1 row of 4, 3 colours or forms / 2 rows of 3, colour and form, front and back | none | bridge (later also signpost) | The building-plan bridge: the crate's lid shows the plan; lay the tiles on the deck where the plan has them, never mirrored. (`position`) |
| `chance` (new, exists) | Sure, possible, impossible; more and less likely | not in the list | 5–6 | sure and impossible / clearly more likely / close, three machines, share not number | `compare-sets` | bridge | The ball bridge: pick the ball machine with the better chance for the colour the gap needs. The choice is measured, not the luck. (`chance`) |

### Observed, not a task

| ID | Skill | Source | Where | What the game records |
| --- | --- | --- | --- | --- |
| `route` | Plan and compare routes | 6.6, 8.11, 15.6 | the map | Which route the child takes at a choice, compared with their level on the short route's skill. Already built into the generator. |

### Suggested build order

1. **Variants of what exists** (no new task type): `complete` and `five-frame` are
   `count-collect` with pre-filled slots or a ten-frame tray; `numeral-set` is `count-collect`
   with a digit instead of dots; `count-back` and `number-sequence` are `pattern-row` with
   numbered planks. A variant may still get its own task type folder if that is cleaner.
2. **New gate tasks:** `one-to-one`, `subitize`, `match-sets`, `ordinal`, `split`, `sort`.
3. **New bridge tasks:** `shapes`, `order-size`, `pattern-error`.
4. **Signpost as a place:** `numerals`, `position`. Until it exists these skills can be asked
   at a gate. `compare-sets` is built as the seesaw (`balance`); until
   `subitize` exists it needs `count` at level 2 instead.

## 4. Prerequisites

An arrow means "comes before". Skills without an arrow into them are open from the start.

```mermaid
graph LR
  oneToOne[one-to-one] --> count[count]
  subitize[subitize] --> compareSets[compare-sets]
  count --> compareSets
  subitize --> matchSets[match-sets]
  subitize --> fiveFrame[five-frame]
  count --> matchSets
  count --> ordinal[ordinal]
  count --> numerals[numerals]
  count --> numeralSet[numeral-set]
  count --> complete[complete]
  count --> split[split]
  numerals --> numeralSet
  numerals --> numberSequence[number-sequence]
  numberSequence --> countBack[count-back]
  complete --> split
  complete --> fiveFrame
  pattern[pattern] --> patternError[pattern-error]
  shapes[shapes] --> sort[sort]
  orderSize[order-size]
  position[position]
```

Rule for the generator (built, `src/core/skills.js`): a skill becomes available when every
prerequisite has reached **level 2**, and the child is at least in the skill's first age band
(from the profile). An older child starts with all skills of younger bands open at level 1;
"counts safely up to" already sets the start level of `count` and can also open `numerals` and
`complete` when it is 10 or more.

## 5. Deferred to a later version

These suit the age group but are not needed for the first worlds. Most fit the same places.

| Source | Topic | Why later |
| --- | --- | --- |
| 1.5, 1.10–1.13 | Two-digit numbers, number line, comparing and sorting digits | Needs `numerals` and `number-sequence` first; a number line needs its own view. |
| 2.2, 2.9, 2.16, 2.17 | Seeing larger sets in parts, ordering sets, grouping, spread-out sets | Grow out of `subitize`, `compare-sets` and `five-frame`; can become their level 3 later. |
| 3.4–3.6, 3.8–3.10, 3.12 | "One more", neighbours, distances, equal groups, even and odd, doubles, skip counting | Good later gate and bridge tasks once `split` and `five-frame` work. |
| 4.4, 4.5, 4.7, 4.9, 4.10 | Patterns with two features, growing patterns, comparing patterns, making patterns | Next steps after `pattern-error`; growing patterns fit a bridge well. |
| 5.3, 5.4, 5.8, 5.9 | Common properties, differences, different sortings, categories | Extensions of `sort`. |
| 6.4–6.13 | Copy layouts, grids, mazes, rotation, mirror images, puzzles | Need new views (grid, puzzle); a maze could become a region obstacle. |
| 7.2, 7.5–7.13 | Shape properties, composing shapes, symmetry, area, solids | Extensions of `shapes`; symmetry fits a bridge (butterfly gate). |
| 8.2–8.5, 8.7–8.10 | Combining clues, elimination, conditions, if-then, contradictions, rules from examples | Fun as "which key opens the gate" tasks, but mostly 5–6 and harder without words. |
| 9.1–9.3, 9.6 | Combinations (hats and shirts) | Possible as dressing up the child's character; not core math for version 1. |
| 10.3–10.10 | Measuring with units, area, volume, weight, measuring errors | Partly needs real objects (see the list's own note); `order-size` covers the start. |
| 11.1–11.5 | Time order, before and after, duration | Fits the story (morning, evening) but is not about number. |
| 12.1–12.6 | Picture tables and simple data | Later, for 5–6 year olds; could use what the child collected in a round. |
| 13.1–13.4, 13.6 | Certain, possible, impossible; more likely | A later "bag of berries" gate; low priority. |
| 14.1–14.9 | Instructions, robot steps, debugging steps | A good later task type ("lead the beetle with arrows"), needs its own view. |

## 6. Left out

**Too advanced for 3 to 6:**

| Source | Topic | Reason |
| --- | --- | --- |
| 1.16, 1.17, 3.11 | Tens and ones, place value, numbers ending in 3 | Place value is school content and needs two-digit reading. |
| 9.4, 9.5 | Listing combinations in order, hidden constraints | Systematic enumeration is beyond most children under 6. |
| 8.6 | Necessary versus sufficient conditions | Too abstract to show without words. |
| 13.5 | Not over-reading small samples | Needs an understanding of chance that young children don't have yet. |

**Needs speaking, reading or explaining:**

| Source | Topic | Reason |
| --- | --- | --- |
| 1.3 | Say the number word | The child would have to speak; `numerals` covers the same idea the other way round (the game speaks, the child taps). |
| 4.6 | Describe the rule of a pattern | Choosing a rule like "always alternating" needs words; finding errors (`pattern-error`) shows the rule instead. |
| 5.7 | Form categories and justify them | The justification needs words; the sorting part is in `sort`. |
| 8.1 | Check if a statement is true | A statement has to be read or understood as a sentence. |
| 15.7, 16.7 | Justify a solution, explain what was found | Needs speech. |

**Chapters 15 and 16 are ways of thinking, not tasks.** They are not built as task types.
The game can observe some of them from what it already records (mistakes, help level, timing,
route) and later show them in the parent report, without changing levels:

| Source | Behaviour | Signal in the game |
| --- | --- | --- |
| 15.1, 16.1 | Looks before acting | Time before the first drag, compared with the child's usual time. |
| 15.5, 15.10, 16.5 | Learns from feedback | After a mistake, the next try changes one thing instead of a new random pick. |
| 14.8, 15.11 | Tries systematically | Choices are tried in order rather than repeated. |
| 16.4 | Knows versus guesses | Very fast taps with mistakes versus calm, correct choices. |
| 15.6, 16.2 | Compares ways, picks a plan | `route`: which way the child takes at a choice. |
| 15.8, 16.8 | Transfers to a new situation | A skill solved cleanly in a task type the child has not seen before. |
| 16.3, 16.6 | Watches progress, checks the result | Takes apples off the bear's plate again before it looks. |

## 7. Changes to the data when this is built

- `src/data/skills.json`: one entry per core skill, with `maxLevel` and `nameKey` as today,
  plus `ages` (first age band) and `needs` (prerequisite IDs).
- `src/data/lang/*.json`: a `parent.skill.<id>` name for each skill.
- Task types declare their skills and places as today (`skills`, `attachTo`); `signpost` is a
  new value for `attachTo`.
