# Piko the Lamb

A wordless browser game that helps children aged 3 to 6 build a deeper understanding of
mathematics. Piko the lamb has wandered off, and the child brings him back to his parents.

## The rebuild

The game is being rebuilt step by step on the tested core of the first version. Each step ends
in a pull request.

| Step | What | State |
| --- | --- | --- |
| 1 | Frame and core: model, learner rules, the math of the automatic door, the services | done |
| 2 | Map and round: draw the network, walk, start, way home, end | done |
| 3 | Village with the automatic door and the slide | done |
| 4 | Help and Piko: hand, Piko's try, emergency solution, detour | done |
| 5 | Bridges: planks (pattern, number row) and seesaw | planks done, seesaw next |
| 6 | Landing page and parent area in the new look | |
| 7 | Ice-cream truck and backpack | |
| 8 | More bridges: shapes, stairs, building plan, balls | |
| 9 | Concept, skill map and guide rewritten | |

A round can be played: the child walks on the map, solves the automatic door of every village
(match an amount, match a digit, complete an amount) and mends the plank bridges (continue a
pattern, find the missing number), slides down and comes home. What it did there goes into the
learner model. A seesaw bridge still levels itself when the child stands in front of it, and
nothing is recorded about it. After a pause or a mistake Piko helps, one level at a time: his
hand shows the steps, he has a try himself, and at the end the right answer comes by itself, or
he offers another way where there is one.
[concept.md](concept.md), [skills.md](skills.md) and [docs/extending.md](docs/extending.md) still
describe the first version; they are rewritten in step 9.

## Run it

```sh
npm install
npm run dev      # development server
npm test         # unit tests for the core
npm run build    # static build in dist/, works offline after the first visit
npm run test:e2e # uses the built game in headless Chrome (a few seconds)
```

The browser tests (`e2e/play.mjs`) start the game from a child's picture, go home and start
again, turn a phone upright mid-game, and try the game from the parent area. They run side by
side with the unit tests on every pull request and before every deploy. Chrome is taken from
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
  page, and the child's picture shows a moon until the next day. A round that is stopped early
  is not saved.
- **Privacy:** profiles, photos and reports stay in the browser's localStorage on this device.
  There is no account and no server.
- **Android and iOS:** Android/Chrome gets fullscreen and landscape lock in the game and an
  install button. Installed, the app starts fullscreen by itself (manifest `"display": "fullscreen"`),
  so Chrome's "swipe to exit fullscreen" notice does not come up; in a browser tab it does. iPhone/iPad have no fullscreen API and no orientation lock; installed via
  "Add to Home Screen" the game runs without browser bars, and a picture asks to turn the
  device where the game is held upright. While it shows, the game and its speech wait; a tap
  on it asks for fullscreen and landscape again (useful after coming back to the app). The pages get a compact layout when a phone is held sideways (for example right after a game), so the child always lands on the start page.

## The model

A round is a path network between Piko and his parents, generated for every round from the
learner model (`src/core/generator.js`).

- **Node.** A *village* is a black box with playthings and obstacles. It is crossed when all its
  obstacles are solved; the last one is always the automatic door, with a slide behind it.
- **Edge.** A free path or a bridge. A bridge is exactly one obstacle: the deck is missing and
  the task is the deck. On the far bank a slide leads down.
- **Obstacle.** What blocks the way and carries one task: the automatic door, the plank bridge,
  the seesaw bridge (`src/data/obstacles.json`).
- **Task.** Only the math: generate, check, levels (`src/tasks/`). A task names the obstacles
  it can be played on. Amounts are asked in the villages, rows and comparing on the bridges.
- **Plaything.** Something without a task: the slide (7 to 10 kinds), later the ice-cream truck
  and the fruit trees.

**The automatic door** (`src/obstacles/door/logic.js`): a basket of balls, a machine with a
display, a slot and a button, and the door. The child throws in as many balls as the display
shows and presses the button. Right: the door opens. Not right: the balls line up against the
display, what is missing or left over shows, and everything falls back into the basket.

**The learner** (`src/core/learner.js`), per skill:

- A level is learned when three of the last four tasks were solved without help at the first
  try, on at least two different days.
- A learned level comes back after 2, 5 and 10 days, on the easy detour. When it no longer
  works, it is practised more often again.
- After two tasks that ended with the emergency solution or on the detour, the skill comes with
  smaller numbers. The level goes down only after four such tasks.

**Size of a round.** The least number of tasks on the way home, not the number of paths. A round
is built from segments: a *village* on the way (at the child's level) or a *choice* (a short
route with one task that stretches the child, or a long detour with two easier tasks). The
`growth` table of the mission template says which segments a round has; older children start
bigger (`startByAge`), and a child who needed a lot of help gets one step smaller. Every round
is checked: nothing overlaps, and rivers only cross their own bridge.

## Structure

```
src/
  core/         logic without pictures, unit tested
    graph.js      path network: nodes, edges, locks, routes
    generator.js  builds a mission from a template, regions, learner model and catalog
    catalog.js    the building blocks by id: obstacles, task types, playthings
    learner.js    learner model: moving up, coming back, struggling
    round.js      the one state of a round: phase, place, what is solved
    maplayout.js  where everything is on the map: places, ways, rivers, frame, camera
    director.js   plays steps strictly one after another
    amounts.js    how an amount is laid out as a picture (row, die, rows of five, scattered)
    help.js       help ladder: hint, Piko's try, emergency solution, avoid
    piko.js       Piko's guess at the math: right about half the time
    backpack.js   the fruit the child carries, kept over days
    profiles.js, playtime.js, progress.js, skills.js, story.js
    i18n.js       language files and speech (the child never sees text)
    drop.js, random.js, storage.js, sfx.js
  data/         content as data
    missions/     mission templates (growth table: which segments a round has)
    regions/      look and decoration
    tasks/        level tables per task type
    obstacles.json, playthings.json, skills.json
    lang/         one JSON file per language: de (en and ne are rewritten later)
  tasks/        the math, one folder per task type (logic.js)
  obstacles/    one folder per obstacle: logic.js (what is right), layout.js (what stands where)
  content.js    lists everything the game is made of
  services/     screen.js: fullscreen, landscape, turn picture, pause, canvas size
  playthings/   things without a task: slide/shapes.js (the eight slides as shapes)
  scenes/       Phaser scenes: Map (the round at a glance), Door (close-up of the automatic
                door with the slide), Hud (Home and next button)
  view/         the drawn look: paint.js (the map), doorart.js and slideart.js (SVG pictures
                made into textures by svg.js), face.js (the child's face)
  ui/           landing page, parent page, install, avatars (plain DOM, no Phaser)
  app.js        profiles and what is stored per child
  game.js       starts and stops the Phaser game for a profile
test/           vitest unit tests
e2e/            browser tests
```

## Tests

Rules are tested on what the game does, not on how the code is written. Every obstacle gets the
same three checks (`test/obstacles.test.js`): the question shows without sound, a wrong answer
is possible and noticed at once, the right answer opens the way. `test/round.test.js` plays
every generated round to the end, over the short ways and over the detours.
