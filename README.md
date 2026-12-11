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
```

## Deployment

Every push to `main` builds the game and deploys `dist/` to GitHub Pages
(`.github/workflows/pages.yml`). In the repository settings, Pages must use
**Source: GitHub Actions**. Serving the branch directly does not work, because the
browser cannot run the unbuilt source.

## Pages and profiles

- **Landing page** (portrait): Piko, "who plays?" and one big round picture per child.
  Tapping the picture starts the game. That tap is also the user gesture that browsers need
  before they allow sound, speech and fullscreen.
- **Parent page** (`#eltern`, portrait, behind a multiplication question): create and edit child
  profiles (name, age, gender, picture: an animal or a photo, counts safely up to, play minutes
  per day), a learning report per child, "play yourself" (a guest round that saves nothing),
  install as app, and technical notes.
- **Play time:** counted per child and day while the game is visible. When it is used up, Piko
  gets sleepy after the current task and the game goes back to the landing page; the child's
  picture shows a moon until the next day.
- **Privacy:** profiles, photos and reports stay in the browser's localStorage on this device.
  There is no account and no server.
- **Android and iOS:** Android/Chrome gets fullscreen and landscape lock in the game and an
  install button. iPhone/iPad have no fullscreen API and no orientation lock; installed via
  "Add to Home Screen" the game runs without browser bars, and a picture asks to turn the
  device where the game is held upright. The pages get a compact layout when a phone is held sideways (for example right after a game), so the child always lands on the start page.

## How to play (prototype)

- Tap your picture on the landing page to start a round.
- You play your own character, with your profile picture as its head. The map shows the
  whole way to Piko's parents. Tap a place and your character walks there; Piko follows.
- At a gate or a broken bridge, a scene opens. The guard asks for some apples or berries
  (and shows the amount as dots): drag them from the tree onto the tray. Without slots on the
  tray, the guard takes it when you pause, or when you tap the guard.
- At a broken bridge, drag the plank that continues the pattern into each gap.
- When the task is solved, Piko walks on and the map comes back.
- The house button goes home. The round is kept and continues next time.

The path network is generated for every round from the learner model (`src/core/generator.js`).
It is built from segments: a *station* (a guard on the way) or a *choice* (a short route with a
task at the child's level, or a long detour with an easier task and at least two places more).
The `growth` table in the mission template says which segments a round has: one station at the
start, a choice after 2 rounds, then more segments after 4, 7 and 10 rounds. A child who needed a
lot of help recently gets one step smaller. Every round is checked: the short route has fewer
places, nothing overlaps, and rivers only cross their own bridge.

## Structure

```
src/
  core/         engine-independent logic, unit tested
    graph.js      path network: nodes, edges, locks, routes
    generator.js  builds a mission from a template, regions, learner model and task types
    learner.js    learner model: skill levels, history
    profiles.js   child profiles: fields, validation, starting level
    playtime.js   play seconds per day, daily limit
    help.js       help ladder: hint, simplify, demonstrate, avoid
    tasks.js      task type registry
    i18n.js       language files and speech (the child never sees text)
    random.js, storage.js, sfx.js
  data/         content as data
    missions/     mission templates (growth table: which segments a round has)
    regions/      look, guards, sources, decoration
    tasks/        difficulty tables per task type
    lang/         one JSON file per language (German first)
    skills.json
  tasks/        task types, one folder each (logic.js + view.js), see src/tasks/README.md
  ui/           landing page, parent page, install, avatars (plain DOM, no Phaser)
  game.js       starts and stops the Phaser game for a profile
  scenes/       Mission (map view), Encounter (scene view), Hud (Phaser)
  view/         2.5D projection, procedural drawings, scene landscape
test/           vitest unit tests
```

## Extending

- **New task type:** add a folder under `src/tasks/`, register it in `src/tasks/index.js`,
  add its skill to `src/data/skills.json`. The generator uses it wherever its `attachTo` place
  (station, bridge) appears.
- **New mission:** add a template to `src/data/missions/`.
- **New language:** add `src/data/lang/<code>.json` and list it in `src/data/lang/index.js`.
  Recorded audio can replace speech synthesis per key (see `src/core/i18n.js`).
- **New region:** add `src/data/regions/<id>.json` and list it in the mission template.

## Prototype limits

- Graphics are drawn in code (see ASSETS.md), voice uses the browser's speech synthesis (German voice if installed).
- Piko does not yet make deliberate mistakes for the child to correct.
- Only one mission template.
- Profiles live on one device; there is no sync between devices.
