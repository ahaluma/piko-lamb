# Piko the Lamb

A wordless browser game that helps children aged 3 to 6 build a deeper understanding of
mathematics. Piko the lamb has wandered off, and the child brings him back to his parents.
See [concept.md](concept.md) for the full concept and [skills.md](skills.md) for the skill map.

## Run it

```sh
npm install
npm run dev      # development server
npm test         # unit tests for the core
npm run build    # static build in dist/, works offline after the first visit
npm run test:e2e # plays the built game in headless Chrome (about 40 s)
```

The play-through tests (`e2e/play.mjs`) play a round to the end and start a second one, open a
bridge from the near bank and cross it, and turn a phone upright mid-game. They run side by side
with the unit tests on every pull request and before every deploy. Chrome is taken from
`CHROME_PATH` or the usual install paths.

## Deployment

Every push to `main` builds the game and deploys `dist/` to GitHub Pages
(`.github/workflows/pages.yml`). In the repository settings, Pages must use
**Source: GitHub Actions**. Serving the branch directly does not work, because the
browser cannot run the unbuilt source.

## Pages and profiles

- **Landing page** (portrait in a browser, landscape in the installed app): Piko, "who plays?" and one big round picture per child.
  Tapping the picture starts the game. That tap is also the user gesture that browsers need
  before they allow sound, speech and fullscreen.
- **Parent page** (`#eltern`, portrait in a browser, landscape in the installed app, behind a multiplication question): create and edit child
  profiles (name, age, gender, picture: an animal or a photo, counts safely up to, play minutes
  per day), a learning report per child, "play yourself" (a guest round that saves nothing),
  install as app, and technical notes.
- **Play time:** counted per child and day while the game is visible. It is only checked at the
  end of a round: when it is used up, Piko gets sleepy and the game goes back to the landing
  page, and the child's picture shows a moon until the next day. Otherwise the map stays and a
  big "next" button starts a new round. A round that is stopped early is not saved.
- **Privacy:** profiles, photos and reports stay in the browser's localStorage on this device.
  There is no account and no server.
- **Android and iOS:** Android/Chrome gets fullscreen and landscape lock in the game and an
  install button. Installed, the app starts fullscreen by itself (manifest `"display": "fullscreen"`),
  so Chrome's "swipe to exit fullscreen" notice does not come up; in a browser tab it does. iPhone/iPad have no fullscreen API and no orientation lock; installed via
  "Add to Home Screen" the game runs without browser bars, and a picture asks to turn the
  device where the game is held upright. While it shows, the game and its speech wait; a tap
  on it asks for fullscreen and landscape again (useful after coming back to the app). The pages get a compact layout when a phone is held sideways (for example right after a game), so the child always lands on the start page.

## How to play (prototype)

- Tap your picture on the landing page to start a round.
- You play your own character, with your profile picture as its head. The map shows the
  whole way to Piko's parents. Tap a place and your character walks there; Piko follows.
- At a place (a bear in the way, or a broken bridge), a scene opens. No helper explains: the place shows what it
  needs, with one short line at most. A bridge opens from either bank, or when you tap the
  bridge itself.
- **The obstacle is the task.** Every place has one obstacle that blocks the way and shows
  what it needs; the child puts the pieces straight in, the obstacle reacts by itself, and once
  solved it becomes the way. Places are templates: the place brings the structure, the obstacle
  (a hungry bear or a missing deck), a free area, the reward and the way out. The math task is a
  separate part and is played on the obstacle, so a scene always shows one problem.
  - **Station:** a node is a black box with a barrier as its way out. Inside, a hungry bear sits
    on the path in front of the closed barrier: "I'm hungry! Bring me five apples, and I'll let
    you through." Its thought bubble shows the apples. Fed with exactly that many, it says thank
    you and steps off the path, the barrier opens, and you walk through it.
  - **Bridge:** Piko says only "The bridge is broken." The deck over the river is missing. The
    task is the deck (the planks of a pattern, or a seesaw over the river); solved, the bridge
    holds and you walk over it.
- **Tasks** (the math):
  - **Count:** drag apples or berries straight from the tree onto the bear's plate (or onto the
    bear). Nobody counts along. When you stop for a few seconds, the bear matches the plate to
    its bubble, pair by pair: exactly right, it eats; otherwise what has no partner wiggles and
    it says "That's too many" or "too few". Some plates already hold a few. Counting is played
    at stations.
  - **Pattern row / number row** (bridge): drag the plank that continues the pattern (colours or
    numbers) into each gap.
  - **Seesaw** (bridge): put as many things of the same kind into your basket as lie in the one over
    there, until the seesaw is level. Harder: two kinds in different numbers.
- No help at the start. Only after a pause or a mistake does Piko show the next step with his
  hand.
- When the task is solved, Piko says nothing (only the fed bear says thank you): the bear steps
  aside and the barrier opens, or the bridge bounces. You and Piko walk through the barrier or
  over the bridge, and the map comes back.
- When no task is left on the way, the last stretch walks by itself and Piko runs home to his
  parents.
- The house button goes home. The round is kept and continues next time.

The path network is generated for every round from the learner model (`src/core/generator.js`).
Its size is the least number of tasks on the way home, not the number of paths. It is built
from segments, each adds one task to the shortest way: a *station* (a node with a barrier and a bear in the way, at the
child's level) or a *choice* (a short route with one task that stretches the child, a little
harder or a new skill, or a long detour with two easier tasks and at least two places more).
Where another way exists, Piko helps but does not give away the answer, so failing is allowed
and the child tries the detour; where no other way is left, he shows the solution.
The `growth` table in the mission template says which segments a round has: one station at the
start, a choice after 2 rounds, then more segments after 4, 7 and 10 rounds. Older children start
bigger (`startByAge`: 5 years two tasks on the shortest way, from 6 three; up to 4 one). A child
who needed a lot of help recently gets one step smaller. Every round is checked: the short route
has fewer places and fewer tasks, the shortest way has exactly the round's size in tasks,
nothing overlaps, and rivers only cross their own bridge.

## Structure

```
src/
  core/         engine-independent logic, unit tested
    graph.js      path network: nodes, edges, locks, routes
    generator.js  builds a mission from a template, regions, learner model and task types
    learner.js    learner model: skill levels, history
    profiles.js   child profiles: fields, validation, starting level
    playtime.js   play seconds per day, daily limit
    help.js       help ladder: hint (where), Piko's try (a guess), emergency solution, avoid
    piko.js       Piko's guess at the math: right about half the time
    tasks.js      task type registry (the math part of a scene)
    places.js     place templates (station `gate`, bridge): slot in the graph, place-phrased lines
    i18n.js       language files and speech (the child never sees text)
    random.js, storage.js, sfx.js
  data/         content as data
    missions/     mission templates (growth table: which segments a round has)
    regions/      look, sources, decoration
    tasks/        difficulty tables per task type
    places/       place templates as data
    lang/         one JSON file per language: de, en, ne (each written natively)
    skills.json
  tasks/        task types, one folder each (logic.js + view.js), see src/tasks/README.md:
                count-collect (also count-complete, count-numeral), pattern-row,
                number-row, balance (seesaw)
  places/       place views and map markers (station `gate`, bridge): structure, building blocks,
                reward, way out, see src/places/README.md
  ui/           landing page, parent page, install, avatars (plain DOM, no Phaser)
  game.js       starts and stops the Phaser game for a profile
  scenes/       Mission (map view), Encounter (scene view), Hud (Phaser)
  view/         building blocks: 2.5D projection, drawings, hungry animal (animal.js), drag and
                drop (drag.js), glow (highlight.js), the arrow that shows where things go
                (pointer.js), scene landscape, turn-the-phone picture
test/           vitest unit tests
```

## Extending

Read [docs/extending.md](docs/extending.md) first: it lists the rules every extension must keep
(math for a purpose, one problem per scene, no characters, spoken lines in three languages), the
shared building blocks to reuse, and what each new part implements on its own. In short:

- **New task type:** add a folder under `src/tasks/`, register it in `src/tasks/index.js`,
  add its skill to `src/data/skills.json`, and list it in `test/rules.test.js`. It must keep the
  rules in `concept.md` section 10 (the tests check them). It draws only its own props in the
  free area the place gives it, is played on the place's obstacle (`obstacles`: `animal`,
  `deck`), and says nothing beyond the obstacle's wish (any line with `point`); help only after
  a pause or mistakes. The generator uses it at the
  places in its `attachTo` (station, bridge), which must have one of its obstacles.
- **New place:** add `src/data/places/<id>.json`, list it in `src/core/places.js`, add a view
  under `src/places/<id>/` (a `PlaceView`) and register it in `src/places/index.js`, and list it
  in `test/rules.test.js`. See `src/places/README.md`.
- **New mission:** add a template to `src/data/missions/`.
- **New language:** add `src/data/lang/<code>.json` and list it in `src/data/lang/index.js`.
  Recorded audio can replace speech synthesis per key (see `src/core/i18n.js`).
- **New region:** add `src/data/regions/<id>.json` and list it in the mission template.

## Prototype limits

- Graphics are drawn in code (see ASSETS.md), voice uses the browser's speech synthesis in the
  child's language (German, English or Nepali voice, if the device has one).
- Piko does not yet make deliberate mistakes for the child to correct.
- Only one mission template.
- Profiles live on one device; there is no sync between devices.
