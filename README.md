# Piko the Lamb

A wordless browser game that helps children aged 3 to 6 build a deeper understanding of
mathematics. Piko the lamb has wandered off, and the child brings him back to his parents.
See [concept.md](concept.md) for the full concept.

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

## How to play (prototype)

- Tap the lamb or the green button to start a round.
- The map shows the whole way to Piko's parents. Tap a place and Piko walks there.
- At a gate or a broken bridge, a scene opens. The guard asks for some apples or berries
  (and shows the amount as dots): drag them from the tree onto the tray. Without slots on the
  tray, the guard takes it when you pause, or when you tap the guard.
- At a broken bridge, drag the plank that continues the pattern into each gap.
- When the task is solved, Piko walks on and the map comes back.
- The house button goes home. The round is kept and continues next time.
- Parent area: hold two fingers on the start screen for 2 seconds (on a computer: hold the P key).
  It shows progress and can reset it.

The network grows with the child: the first rounds have one gate, after 2 rounds a bridge and a
detour appear, after 4 rounds two gates and a choice. Task difficulty follows the learner model.

## Structure

```
src/
  core/         engine-independent logic, unit tested
    graph.js      path network: nodes, edges, locks, routes
    generator.js  builds a mission from a template, regions, learner model and task types
    learner.js    learner model: skill levels, history
    help.js       help ladder: hint, simplify, demonstrate, avoid
    tasks.js      task type registry
    i18n.js       language files and speech (the child never sees text)
    random.js, storage.js, sfx.js
  data/         content as data
    missions/     mission templates (layouts that grow with the child)
    regions/      look, guards, sources, decoration
    tasks/        difficulty tables per task type
    lang/         one JSON file per language (German first)
    skills.json
  tasks/        task types, one folder each (logic.js + view.js), see src/tasks/README.md
  scenes/       Start, Mission (map view), Encounter (scene view), Hud (Phaser)
  view/         2.5D projection, procedural drawings, scene landscape
test/           vitest unit tests
```

## Extending

- **New task type:** add a folder under `src/tasks/`, register it in `src/tasks/index.js`,
  add its skill to `src/data/skills.json` and use the skill in a mission layout.
- **New mission:** add a template to `src/data/missions/`.
- **New language:** add `src/data/lang/<code>.json` and list it in `src/data/lang/index.js`.
  Recorded audio can replace speech synthesis per key (see `src/core/i18n.js`).
- **New region:** add `src/data/regions/<id>.json` and list it in the mission template.

## Prototype limits

- Graphics are drawn in code (see ASSETS.md), voice uses the browser's speech synthesis (German voice if installed).
- Piko does not yet make deliberate mistakes for the child to correct.
- Only one mission template and one child profile.
