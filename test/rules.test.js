/**
 * Checks the "Rules for nodes and edges" (concept.md, section 10) where a machine can check them.
 * Test names start with the rule number. A new task type is checked automatically once it is
 * listed in TASK_TYPES below (the same list as src/tasks/index.js), a new place template once it
 * is in src/core/places.js and PLACE_VIEWS below.
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { countCollect, countComplete, countNumeral } from '../src/tasks/count-collect/logic.js';
import { patternRow } from '../src/tasks/pattern-row/logic.js';
import { numberRow } from '../src/tasks/number-row/logic.js';
import { balance } from '../src/tasks/balance/logic.js';
import { shapes } from '../src/tasks/shapes/logic.js';
import { orderSize } from '../src/tasks/order-size/logic.js';
import { position } from '../src/tasks/position/logic.js';
import { chance } from '../src/tasks/chance/logic.js';
import { PLACES, placeForSlot } from '../src/core/places.js';
import { createRng } from '../src/core/random.js';
import { Graph } from '../src/core/graph.js';
import { introLines, END_LINES, TUTORIAL_ROUNDS } from '../src/core/story.js';
import { generateMission } from '../src/core/generator.js';
import { createLearner } from '../src/core/learner.js';
import { languages } from '../src/data/lang/index.js';
import skills from '../src/data/skills.json';
import template from '../src/data/missions/piko-lost.json';
import { dotRows } from '../src/view/dots.js';
import meadow from '../src/data/regions/meadow.json';
import { isSpoken, spokenKeys } from './spoken.js';
import forest from '../src/data/regions/forest.json';

const TASK_TYPES = [countCollect, countComplete, countNumeral, patternRow, numberRow, balance, shapes, orderSize, position, chance];
const REGIONS = { meadow, forest };
/** Task views (the math part of a scene) and place views (structure, its need, reward, way out). */
const VIEWS = ['src/tasks/count-collect/view.js', 'src/tasks/pattern-row/view.js', 'src/tasks/number-row/view.js', 'src/tasks/balance/view.js', 'src/tasks/shapes/view.js', 'src/tasks/order-size/view.js', 'src/tasks/position/view.js', 'src/tasks/chance/view.js'];
const PLACE_VIEWS = { gate: 'src/places/gate/view.js', bridge: 'src/places/bridge/view.js' };
const PLACE_BASE = 'src/places/PlaceView.js';
const PLACE_MARKERS = { gate: 'src/places/gate/marker.js', bridge: 'src/places/bridge/marker.js' };
const DRAG = 'src/view/drag.js';
const raw = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
/** Base classes of task views: a view's source is read together with the bases it extends (its own methods first). */
const BASES = { GapDeckView: 'src/tasks/GapDeckView.js', PatternRowView: 'src/tasks/pattern-row/view.js' };
const src = (path) => {
  const s = raw(path);
  const base = BASES[s.match(/extends (\w+) \{/)?.[1]];
  return base && base !== path ? `${s}\n${src(base)}` : s;
};
/** A source file without its comments. */
const code = (path) => src(path).replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const variants = (v) => (Array.isArray(v) ? v : [v]);
const linesOf = (type) => [...type.lines.ask, ...type.lines.other];
/** Every task line in a place's own wording, where the place has one. */
const placeLines = (lang) => Object.values(PLACES).flatMap((p) => TASK_TYPES.flatMap(linesOf).map((k) => `${p.id}.${k}`).filter((k) => k in lang));
/** Everything that draws a scene or a map: no helper stands there to explain (rule 1). */
const ALL_DRAWING = [...VIEWS, ...Object.values(PLACE_VIEWS), ...Object.values(PLACE_MARKERS), PLACE_BASE, 'src/view/draw.js', 'src/view/animal.js', 'src/scenes/MissionScene.js', 'src/scenes/EncounterScene.js'];

/** The body of a method `name(...) {` in a source file (up to the closing brace at the same indent). */
function methodBody(code, name) {
  const m = code.match(new RegExp(`\\n([ \\t]*)(?:async )?${name}\\([^)]*\\) \\{\\n`));
  if (!m) return null;
  const start = m.index + m[0].length;
  const end = code.indexOf(`\n${m[1]}}\n`, start);
  return code.slice(start, end);
}

describe('rules for nodes and edges', () => {
  it('1: the place explains itself: no helper explains, and every task has a place', () => {
    for (const file of ALL_DRAWING) expect(src(file), file).not.toMatch(/drawGuard|placeHelper|Pointer|bridgeKeeper|\.guards\b/);
    for (const region of Object.values(REGIONS)) {
      expect(region.guards, region.id).toBeUndefined();
      expect(region.bridgeKeeper, region.id).toBeUndefined();
    }
    for (const place of Object.values(PLACES)) {
      expect(place.helper, place.id).toBeUndefined();
      expect(PLACE_VIEWS[place.id], place.id).toBeTruthy();
    }
    // The gate's need is a hungry animal; counting is played on it and never brings one of its own.
    expect(src(PLACE_VIEWS.gate)).toMatch(/this\.hungry = new HungryAnimal\(scene/);
    expect(code('src/tasks/count-collect/view.js')).not.toMatch(/new HungryAnimal\(/);
    expect(src('src/tasks/count-collect/view.js')).toMatch(/this\.animal = ctx\.animal;/);
    // The animal only says what it wants and how it feels: it never shows how (no hand, no counting).
    expect(code('src/view/animal.js')).not.toMatch(/tapHand|dragHand|speakNumber/);
    for (const type of TASK_TYPES) for (const slot of type.attachTo) expect(placeForSlot(slot).slot).toBe(slot);
  });

  it('1 and 29: the fruit goes straight from the tree onto the bear, and the counting can go wrong', () => {
    const count = src('src/tasks/count-collect/view.js');
    // Nothing to carry and no walking: a fruit is dragged from the tree onto the plate (or onto
    // the bear, which means the plate), and back onto the tree.
    expect(count).not.toMatch(/basket|this\.bag\b|goTo\(|ctx\.walk/);
    const targets = methodBody(count, 'dropTargets');
    expect(targets).toMatch(/target\.box\('plate'/);
    expect(targets).toMatch(/target\.circle\('plate', \(\) => this\.animal\.bodyPoint\(\)/);
    expect(targets).toMatch(/target\.box\('tree'/);
    // The plate holds every fruit there is, so too many is possible ...
    expect(methodBody(count, 'capacity')).toMatch(/this\.params\.items/);
    // ... the bear looks only once the child stops (a grab cancels the wait, a change starts it) ...
    expect(count).toMatch(/this\.settle = settle\(scene, \(\) => this\.check\(\)[,)]/);
    expect(count).toMatch(/onStart: \(\) => this\.settle\.cancel\(\)/);
    expect(methodBody(count, 'changed')).toMatch(/this\.settle\.arm\(\)/);
    // ... matches the plate to its bubble pair by pair, and eats only exactly the right amount;
    // otherwise what has no partner wiggles, it is a mistake, and it says too many or too few.
    const check = methodBody(count, 'check');
    expect(check).toMatch(/countCollect\.check\(this\.params, given\)/);
    expect(check).toMatch(/pulse\(this\.scene, plate\[i\]\.obj[\s\S]*pulse\(this\.scene, this\.wanted\[i\]/);
    expect(check).toMatch(/if \(result === 'ok'\) \{\n\s+await this\.feed\(\)/);
    expect(check).toMatch(/wiggle\([\s\S]*this\.mistake\(\)[\s\S]*count\.tooMany[\s\S]*count\.tooFew/);
    // Piko's own try, untouched by the child, is not the child's mistake.
    expect(check).toMatch(/if \(!this\.byPiko\) this\.mistake\(\)/);
  });

  it('29: the obstacle is the task: every task says when its obstacle looks', () => {
    for (const type of TASK_TYPES) expect(['piece', 'live', 'settle'], type.id).toContain(type.checks);
    expect(countCollect.checks).toBe('settle');
    // A node is a black box: its barrier is its way out, its obstacle (the bear) sits in front of it.
    const station = src(PLACE_VIEWS.gate);
    expect(station).toMatch(/this\.buildGate\(\);[\s\S]*this\.hungry = new HungryAnimal\(/);
    // The barrier stands across the path: one post behind the walkers, one in front of them.
    expect(methodBody(station, 'buildGate')).toMatch(/post\(back\.x, back\.y, back\.h, y - \d+\), post\(front\.x, front\.y, front\.h, y \+ \d+\)/);
    // It is no task: it opens only in the reward, after the bear stepped off the path.
    expect(methodBody(station, 'reward')).toMatch(/targets: a\.c[\s\S]*targets: this\.bar/);
    for (const name of ['intro', 'area', 'animal']) expect(methodBody(station, name) ?? '', name).not.toMatch(/this\.bar/);
  });

  it('1 and 28: one problem per scene: every place gives one reason (its obstacle), and a task is only played on it', () => {
    // Every place has exactly one broken part ...
    for (const place of Object.values(PLACES)) expect(['animal', 'deck'], place.id).toContain(place.obstacle);
    // ... a task names the obstacles it is played on, and is only put where there is one.
    for (const type of TASK_TYPES) {
      expect(type.obstacles?.length, type.id).toBeGreaterThan(0);
      for (const slot of type.attachTo) expect(type.obstacles, `${type.id} at ${slot}`).toContain(placeForSlot(slot).obstacle);
    }
    // Every place gets tasks.
    for (const place of Object.values(PLACES)) expect(TASK_TYPES.some((t) => t.attachTo.includes(place.slot)), place.id).toBe(true);
    // The bridge draws no deck of its own (no planks, no holes): the task is the deck. The deck
    // tasks lay their pieces on it.
    const bridge = src(PLACE_VIEWS.bridge);
    expect(bridge).not.toMatch(/drawPlank|HOLES/);
    // Rule 28: the reason belongs to the place; a bridge has no animal, machine or ticket.
    expect(bridge).not.toMatch(/HungryAnimal|Panel|ticket/i);
    expect(bridge).toMatch(/deck\(\) \{\n\s+return \{ x0: this\.x0, x1: this\.x1, y: this\.deckY \}/);
    expect(src('src/tasks/pattern-row/view.js')).toMatch(/this\.rowY = deck \? deck\.y/);
    // On a bridge the pieces wait right above it, where they go.
    expect(src('src/tasks/pattern-row/view.js')).toMatch(/this\.pileCenter = deck \? \{ x: \(deck\.x0 \+ deck\.x1\) \/ 2, y: deck\.y - \d+ \}/);
    expect(src('src/tasks/balance/view.js')).toMatch(/this\.pileX = deck \? \[deck\.x0/);
    expect(src('src/tasks/balance/view.js')).toMatch(/this\.pivot = deck \? \{ x: \(deck\.x0 \+ deck\.x1\) \/ 2, y: deck\.y \}/);
    // The scene builds exactly one place view and one task view.
    const enc = src('src/scenes/EncounterScene.js');
    expect((enc.match(/new PLACE_VIEWS\[/g) ?? []).length).toBe(1);
    expect((enc.match(/new View\(this/g) ?? []).length).toBe(1);
  });

  it('28 and 29: the map shows only the node\'s barrier, closed or open, never what is inside or the task', () => {
    for (const [id, path] of Object.entries(PLACE_MARKERS)) expect(code(path), id).not.toMatch(/Panel|machine|ticket|animal|bear|drawItem|drawSource|digits\(|dotRows/i);
    // The barrier stands across the way (perpendicular on the isometric ground), so the walkers
    // pass between its posts; the post nearer the bottom is drawn in front of them.
    const gate = code(PLACE_MARKERS.gate);
    expect(gate).toMatch(/const perp = \{ x: -g0\.y, y: g0\.x \/ 2 \}/);
    expect(gate).toMatch(/post\(back, back\.y - \d\), post\(front, front\.y \+ \d\)/);
    expect(src('src/scenes/MissionScene.js')).toMatch(/through: node \? this\.wayThrough\(node\.id\)/);
  });

  it('1: a task is only the math: the task view draws no structure or helper', () => {
    for (const file of VIEWS) {
      const code = src(file);
      expect(code, file).not.toMatch(/exitPath|pikoSpot|buildGate|buildBridge/);
    }
  });

  it('2: every task trains a known skill with levels, prerequisites and a minimum age', () => {
    for (const type of TASK_TYPES) {
      for (const skill of type.skills) {
        const def = skills[skill];
        expect(def, `${type.id}: ${skill}`).toBeDefined();
        expect(def.maxLevel).toBeGreaterThanOrEqual(1);
        expect(Array.isArray(def.needs)).toBe(true);
        expect(def.fromAge).toBeGreaterThanOrEqual(2);
        for (let level = 1; level <= def.maxLevel; level++) {
          for (let seed = 0; seed < 20; seed++) {
            const params = type.generate({ difficulty: level, rng: createRng(seed), region: meadow });
            expect(JSON.parse(JSON.stringify(params))).toEqual(params); // plain data
          }
        }
      }
    }
  });

  it('3: what the child needs lies nearby: a task that needs the source shows it next to it, at every place', () => {
    for (const region of Object.values(REGIONS)) expect(region.source?.item?.id).toBeTruthy();
    expect(TASK_TYPES.filter((t) => t.needsSource).length).toBeGreaterThan(0);
    expect(methodBody(src('src/tasks/count-collect/view.js'), 'showTree')).toMatch(/drawSource\(scene, T\.x, T\.y, source\)/);
  });

  it('4: on the lower count levels the plate has numbered places, and the bubble shows the amount', () => {
    for (const type of [countCollect, countComplete]) {
      for (const level of [1, 2]) {
        for (let seed = 0; seed < 50; seed++) {
          const p = type.generate({ difficulty: level, rng: createRng(seed), region: forest });
          expect(p.slots, `${type.id} level ${level}`).toBe(true);
          expect(p.items).toBeGreaterThan(p.count - (p.prefilled ?? 0)); // enough on the tree, with some left over
        }
      }
    }
    const view = src('src/tasks/count-collect/view.js');
    expect(methodBody(view, 'buildPlate')).toMatch(/for \(let i = 0; i < cap; i\+\+\)[\s\S]*if \(!this\.slots\) continue;[\s\S]*digits\(i \+ 1\)/);
    expect(methodBody(view, 'buildDisplay')).toMatch(/const bubble = this\.animal\.bubble/);
  });

  it('5: no "wrong" said aloud, no points, no stars', () => {
    const wrong = { de: /\b(falsch|richtig)\b/i, en: /\b(wrong|right|correct)\b/i, ne: /गलत|सही/ };
    for (const [code, lang] of Object.entries(languages)) {
      for (const key of spokenKeys(lang)) for (const s of variants(lang[key])) expect(s, `${code} ${key}`).not.toMatch(wrong[code]);
    }
    for (const file of [...ALL_DRAWING, 'src/scenes/HudScene.js']) expect(code(file), file).not.toMatch(/\b(score|stars?|badges?)\b/i);
  });

  it('6: on success Piko says nothing: the way opens and he hops twice; only the fed animal says thank you, once', () => {
    for (const file of VIEWS) {
      const body = methodBody(src(file), 'succeed');
      if (body === null) continue; // the view inherits succeed()
      expect(body.match(/\b(speak|speakNumber|say|pikoSay)\(/g) ?? [], file).toEqual([]);
      expect(body, file).toMatch(/onSolved\(/);
    }
    for (const path of [PLACE_BASE, ...Object.values(PLACE_VIEWS)]) {
      const body = methodBody(src(path), 'reward');
      if (body !== null) expect(body.match(/\b(speak|say|speakNumber|pikoSay)\(/g) ?? [], path).toEqual([]);
    }
    for (const place of Object.values(PLACES)) expect(place.thanks, place.id).toBeUndefined();
    const feed = methodBody(src('src/tasks/count-collect/view.js'), 'feed');
    expect(feed.match(/\bsay\(/g)).toHaveLength(1);
    expect(feed).toMatch(/this\.animal\.say\('count\.thanks'\)/);
    const solved = methodBody(src('src/scenes/EncounterScene.js'), 'onSolved');
    expect(solved).not.toMatch(/\b(speak|say|pikoSay)\(/);
    expect(solved).toMatch(/repeat: 1/); // two hops
  });

  it('7: the game draws no text to read, only digits (and Piko\'s sleeping "z z z")', () => {
    for (const file of [...VIEWS, ...Object.values(PLACE_VIEWS), ...Object.values(PLACE_MARKERS), PLACE_BASE, 'src/view/draw.js', 'src/scenes/MissionScene.js', 'src/scenes/EncounterScene.js', 'src/scenes/HudScene.js']) {
      const calls = src(file).match(/\.text\([^,]+,[^,]+,[^,]+/g) ?? [];
      for (const c of calls) expect(c, file).toMatch(/digits\(|'z z z'/);
    }
  });

  it('8 + 11: every line a character says exists in every language, with at least two variants', () => {
    const keys = new Set([...TASK_TYPES.flatMap(linesOf), ...Object.values(languages).flatMap(placeLines), ...Object.values(PLACES).map((p) => p.line).filter(Boolean)]);
    for (const key of keys) {
      for (const [code, lang] of Object.entries(languages)) {
        expect(lang[key], `${code} ${key}`).toBeDefined();
        expect(variants(lang[key]).length, `${code} ${key}`).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('9: no sound words that a voice spells out, in any language', () => {
    const bad = /(^|[\s,.!?¡¿])(m+h+|h+m+|hm|ps+t|sh+|ups|äh+m*|öh+|grr+|brr+|uh+|um+|whoa)(?=$|[\s,.!?])/i;
    for (const [code, lang] of Object.entries(languages)) {
      for (const [key, value] of Object.entries(lang)) {
        if (!isSpoken(key)) continue;
        for (const s of variants(value)) expect(s, `${code} ${key}`).not.toMatch(bad);
      }
    }
  });

  it('14: nobody counts along: the child counts; only Piko\'s try (help) counts aloud, each item once', () => {
    const view = src('src/tasks/count-collect/view.js');
    for (const name of ['onDrop', 'check', 'feed', 'intro', 'activate', 'showNextStep']) expect(methodBody(view, name), name).not.toMatch(/speakNumber/);
    expect(methodBody(view, 'fillTo')).toMatch(/if \(count\) speakNumber\(said\)/);
    expect(methodBody(view, 'pikoTry')).toMatch(/count: true/);
    for (const name of ['putIn', 'onDrop', 'intro', 'check']) expect(methodBody(src('src/tasks/balance/view.js'), name), `balance ${name}`).not.toMatch(/speakNumber|countFar/);
  });

  it('16: a solved task keeps its way open, in both directions', () => {
    const l = createLearner(skills);
    l.missionsCompleted = 10;
    for (let seed = 0; seed < 30; seed++) {
      const m = generateMission({ template, regions: REGIONS, learner: l, taskTypes: TASK_TYPES, skills, seed });
      const g = new Graph(m);
      const solved = new Set(Object.keys(m.tasks));
      const there = g.findPath(m.start, m.goal, { solved });
      const back = g.findPath(m.goal, m.start, { solved });
      expect(there?.length, `seed ${seed}`).toBeGreaterThan(1);
      expect(back?.length, `seed ${seed}`).toBeGreaterThan(1);
    }
  });

  it('18: everything a child taps or drags in a task has a big hit area', () => {
    for (const file of [...VIEWS, PLACE_BASE, DRAG, 'src/scenes/EncounterScene.js', 'src/scenes/HudScene.js']) {
      for (const m of src(file).matchAll(/makeHit\([^,]+,\s*(\d+)/g)) expect(Number(m[1]), file).toBeGreaterThanOrEqual(44);
      for (const m of src(file).matchAll(/radius:\s*(\d+)/g)) expect(Number(m[1]), file).toBeGreaterThanOrEqual(44);
    }
    // The drag block never makes a hit area smaller than MIN_HIT = 44.
    expect(src(DRAG)).toMatch(/MIN_HIT = 44/);
    expect(src(DRAG)).toMatch(/makeHit\(obj, Math\.max\(MIN_HIT, radius\)/);
  });

  it('18: every task drags through the shared drag-and-drop block', () => {
    for (const file of VIEWS) {
      const code = src(file);
      expect(code, file).not.toMatch(/on\('drag(start|end)?'/);
      expect(code, file).not.toMatch(/draggable: true/);
    }
    for (const file of ['src/tasks/count-collect/view.js', 'src/tasks/pattern-row/view.js', 'src/tasks/balance/view.js']) expect(src(file), file).toMatch(/draggable\(this, obj/);
  });
});

describe('few words', () => {
  it('19: every spoken line is short (at most 9 words), in every language', () => {
    for (const [code, lang] of Object.entries(languages)) {
      for (const key of spokenKeys(lang)) {
        for (const s of variants(lang[key])) expect(s.split(/\s+/).length, `${code} ${key}: ${s}`).toBeLessThanOrEqual(9);
      }
    }
  });

  it('20: every math request names the amount and the item, or points at the digit', () => {
    const numberWord = { de: /Zahl/, en: /number/, ne: /अङ्क/ };
    for (const [code, lang] of Object.entries(languages)) {
      for (const type of TASK_TYPES.filter((t) => t.id.startsWith('count'))) {
        const own = Object.keys(PLACES).flatMap((p) => linesOf(type).map((k) => `${p}.${k}`)).filter((k) => k in lang);
        for (const key of [...linesOf(type), ...own].filter((k) => /request|tooMany|tooFew/.test(k))) {
          for (const s of variants(lang[key])) {
            const ok = /\{item\}/.test(s) || (/\{items\}/.test(s) && (/\{n\}/.test(s) || numberWord[code].test(s)));
            expect(ok, `${code} ${key}: ${s}`).toBe(true);
          }
        }
      }
    }
  });

  it('21: the controls are explained only in the first 2 rounds; later starts are short', () => {
    expect(TUTORIAL_ROUNDS).toBe(2);
    expect(introLines({ missionsCompleted: 0 })).toContain('intro.tap');
    expect(introLines({ missionsCompleted: 1 })).toContain('intro.tap');
    expect(introLines({ missionsCompleted: 2 })).toEqual(['intro.parents']);
    expect(introLines({ missionsCompleted: 9 })).toEqual(['intro.parents']);
    expect(introLines({ missionsCompleted: 0, resumed: true })).toEqual([]);
    const intro = methodBody(src('src/scenes/MissionScene.js'), 'intro');
    expect(intro).toMatch(/introLines\(/);
    expect(intro).not.toMatch(/'intro\.\w+'(?!\))/); // no line outside the plan
  });

  it('22: the end only says thank you, once', () => {
    expect(END_LINES).toEqual(['end.thanks']);
    const finish = methodBody(src('src/scenes/MissionScene.js'), 'finish');
    const calls = finish.match(/\b(speak|pikoSay|say)\(/g) ?? [];
    expect(calls).toHaveLength(1);
    expect(finish).toMatch(/speak\(END_LINES/);
  });
});

describe('way home', () => {
  it('23: the last stretch is free only when every way is open and no task is left on it', () => {
    const l = createLearner(skills);
    l.missionsCompleted = 10;
    for (let seed = 0; seed < 30; seed++) {
      const m = generateMission({ template, regions: REGIONS, learner: l, taskTypes: TASK_TYPES, skills, seed });
      const g = new Graph(m);
      expect(g.freePath(m.start, m.goal, new Set()), `seed ${seed}`).toBeNull();
      const all = new Set(Object.keys(m.tasks));
      const path = g.freePath(m.start, m.goal, all);
      expect(path?.[0]).toBe(m.start);
      expect(path?.[path.length - 1]).toBe(m.goal);
    }
  });

  it('23: the map starts the home run after a solved task and when arriving at a place', () => {
    const code = src('src/scenes/MissionScene.js');
    expect(methodBody(code, 'startHomeRun')).toMatch(/freePath\(/);
    expect((code.match(/this\.startHomeRun\(\)/g) ?? []).length).toBeGreaterThanOrEqual(2);
  });
});

describe('through the opened way', () => {
  it('24: every place leads out through the barrier or over the bridge, and Piko leaves too', () => {
    const base = src(PLACE_BASE);
    expect(methodBody(base, 'exitPath')).toMatch(/exitSpot\(\)/);
    expect(methodBody(base, 'exitSpot')).toMatch(/this\.W \+ \d+/);
    for (const [id, path] of Object.entries(PLACE_VIEWS)) {
      const exit = methodBody(src(path), 'exitPath');
      if (exit) expect(exit, id).toMatch(/this\.exitSpot\(\),?\s*\]/); // ends past the right edge
      expect(methodBody(src(path), 'exitSpot'), id).toBeNull();
    }
    // Bridge: up onto the mended bridge, across it, and down on the far bank.
    expect(methodBody(src(PLACE_VIEWS.bridge), 'exitPath')).toMatch(/this\.x0[\s\S]*this\.x1[\s\S]*exitSpot/);
    // Station: the fed bear steps off the path and the barrier opens; then through it and out.
    const gate = src(PLACE_VIEWS.gate);
    expect(methodBody(gate, 'exitPath')).toMatch(/this\.gateX[\s\S]*exitSpot\(\)/);
    expect(methodBody(gate, 'reward')).toMatch(/targets: a\.c[\s\S]*targets: this\.bar/);
    const enc = methodBody(src('src/scenes/EncounterScene.js'), 'onSolved');
    expect(enc).toMatch(/this\.place\.reward\([\s\S]*this\.place\.exitPath\(\)/);
    expect(enc).toMatch(/this\.slideOut\(path\[path\.length - 1\]\)/);
    // Behind the way out stands a slide: both climb it, slide down together and leave the picture.
    const slide = methodBody(src('src/scenes/EncounterScene.js'), 'slideOut');
    expect(slide).toMatch(/last\.x \+ \d+/); // a step further, so Piko (behind) also leaves
    expect(slide).toMatch(/slide\.foot[\s\S]*slide\.top[\s\S]*rideDown\([\s\S]*slide\.out/);
  });

  it('slides: 7 to 10 kinds, each with its own chute from the top down to the meadow; every place gets one', async () => {
    const { SLIDE_KINDS, KINDS, slideFor } = await import('../src/view/slides.js');
    expect(SLIDE_KINDS.length).toBeGreaterThanOrEqual(7);
    expect(SLIDE_KINDS.length).toBeLessThanOrEqual(10);
    const top = { x: 300, y: 200 };
    const end = { x: 1000, y: 600 };
    for (const k of SLIDE_KINDS) {
      const f = KINDS[k].path({ top, end, W: 1280, H: 720 });
      const a = f(0);
      const b = f(1);
      expect(Math.hypot(a.x - top.x, a.y - top.y), k).toBeLessThan(2);
      expect(Math.hypot(b.x - end.x, b.y - end.y), k).toBeLessThan(2);
      for (let i = 0; i <= 50; i++) expect(f(i / 50).y, `${k} stays above the meadow`).toBeLessThanOrEqual(end.y + 45);
    }
    const kinds = new Set(Array.from({ length: 40 }, (_, i) => slideFor(`n${i}`)));
    expect(kinds.size).toBeGreaterThan(4);
    expect(slideFor('n3')).toBe(slideFor('n3'));
  });

  it('24: on the map they stop in front of a closed gate and go through once it opens', () => {
    const code = src('src/scenes/MissionScene.js');
    expect(methodBody(code, 'step')).toMatch(/unsolvedTaskAt\(next\)\) to = this\.besideNode/);
    expect(methodBody(code, 'closeEncounter')).toMatch(/passThrough\(taskId/);
    const pass = methodBody(code, 'passThrough');
    expect(pass).toMatch(/edge\.from === this\.pikoAt/); // a bridge is crossed
    expect(pass).toMatch(/besideNode\(this\.pikoAt/); // a gate is walked through
  });
});

describe('bridges', () => {
  it('25: a bridge opens from either bank and from the bridge itself, for every kind of bridge', () => {
    const code = src('src/scenes/MissionScene.js');
    // Any task on an edge counts as a bridge, whatever its type.
    expect(methodBody(code, 'bridgeAt')).toMatch(/edges\.find\(\(e\) => e\.taskId/);
    expect(methodBody(code, 'onPlaceTap')).toMatch(/this\.wantBridge = bridgeTask \?\? this\.bridgeAt\(id\)/);
    expect(methodBody(code, 'arrive')).toMatch(/this\.wantBridge/);
    expect(methodBody(code, 'createMarkers')).toMatch(/onBridgeTap\(edge\)/);
    expect(src(PLACE_MARKERS.bridge)).toMatch(/zone\.on\('pointerdown', \(\) => onTap/);
    expect(methodBody(code, 'onBridgeTap')).toMatch(/onPlaceTap\(end, edge\.taskId\)/);
  });
});

describe('pointing', () => {
  /** The full text of every call `name(...)` in a source file (balanced parentheses). */
  function calls(code, name) {
    const out = [];
    let i = code.indexOf(`${name}(`);
    while (i >= 0) {
      let depth = 0;
      let j = i + name.length;
      for (; j < code.length; j++) {
        if (code[j] === '(') depth++;
        else if (code[j] === ')' && --depth === 0) break;
      }
      out.push(code.slice(i, j + 1));
      i = code.indexOf(`${name}(`, j);
    }
    return out;
  }

  it('27: a number is always shown with its amount', () => {
    // In the animal's bubble: the things themselves (the digit with small items), not dots.
    const display = methodBody(src('src/tasks/count-collect/view.js'), 'buildDisplay');
    expect(display).toMatch(/drawItem\(scene, x, y, this\.params\.item/);
    expect(display).not.toMatch(/add\.circle/);
    // Everywhere else a digit is drawn, the matching dots are drawn with it.
    for (const file of [...VIEWS, 'src/view/draw.js']) {
      const code = src(file);
      const digitCalls = code.match(/digits\(([^)]*\)?)\)/g) ?? [];
      for (const call of digitCalls) {
        const n = call.slice('digits('.length, -1);
        expect(code, `${file}: ${call}`).toMatch(new RegExp(`dotRows\\(${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`));
      }
    }
    const lines = dotRows(7, { gap: 10 });
    expect(lines).toHaveLength(7);
    expect(new Set(lines.map((p) => p.y)).size).toBe(2); // rows of up to five
  });

  it('26: what a line talks about lights up while it is said', () => {
    expect(methodBody(src('src/scenes/EncounterScene.js'), 'pikoSay')).toMatch(/onStart: \(\) => highlight\(this, point\)/);
    expect(methodBody(src('src/view/animal.js'), 'say')).toMatch(/onStart: point \? \(\) => highlight\(this\.scene, point\)/);
    expect(methodBody(src('src/tasks/TaskView.js'), 'say')).toMatch(/this\.ctx\.piko\.say\(key, opts\)/);
    for (const path of VIEWS) {
      const code = src(path);
      for (const c of calls(code, 'this.say').filter((c) => !/^this\.say\(key/.test(c))) expect(c, `${path}: ${c}`).toMatch(/point: /);
      expect(calls(code, 'speak'), path).toEqual([]);
    }
    // The animal's lines about the amount point at the bubble.
    const count = src('src/tasks/count-collect/view.js');
    expect(methodBody(count, 'intro')).toMatch(/this\.animal\.say\(this\.requestLine\(\), \{ point:/);
    expect(methodBody(count, 'check')).toMatch(/this\.animal\.say\(line, \{ point:/);
    // The bridge's one line points at the missing deck.
    expect(methodBody(src(PLACE_VIEWS.bridge), 'intro')).toMatch(/this\.sayLine\(/);
  });

  it('26 and 13: no help at the start: the tasks say and show nothing besides the one line; the hand comes only as help', () => {
    for (const path of VIEWS) {
      const code = src(path);
      for (const name of ['intro', 'activate']) {
        const body = methodBody(code, name);
        if (body !== null) expect(body, `${path} ${name}`).not.toMatch(/showNextStep|tapHand|dragHand|rhythm\(|countFar|this\.say\(/);
      }
    }
    // The bridge tasks are wordless; their place says the one line.
    for (const type of [patternRow, numberRow, balance]) expect(linesOf(type), type.id).toEqual([]);
    expect(PLACES.bridge.line).toBe('bridge.broken');
    for (const path of ['src/tasks/count-collect/view.js', 'src/tasks/pattern-row/view.js', 'src/tasks/balance/view.js']) {
      expect(methodBody(src(path), 'help'), path).toMatch(/level === 1\)( \{\n\s+| )this\.showNextStep\(\)/);
    }
  });

  it('13: Piko knows where, but his try at the math is only a guess; the emergency solution is separate and always right', () => {
    for (const [path, guess, right] of [
      ['src/tasks/count-collect/view.js', /guessAmount\(this\.params\.count/, /fillTo\(this\.params\.count/],
      ['src/tasks/pattern-row/view.js', /guessChoice\(right/, /this\.rightPiece\(gap\)/],
      ['src/tasks/balance/view.js', /guessAmount\(target\[k\]/, /fillTo\(this\.params\.far/],
    ]) {
      const code = src(path);
      const help = methodBody(code, 'help');
      expect(help, path).toMatch(/level === 2\) this\.pikoTry\(\)/);
      expect(help, path).toMatch(/level === 3\) this\.solve\(\)/);
      // Piko's try (help level 2) is his own guess, right only about half the time (core/piko.js) ...
      expect(methodBody(code, 'pikoTry'), path).toMatch(guess);
      expect(methodBody(code, 'pikoTry'), path).toMatch(/piko\.myTry/);
      // ... the emergency solution never guesses: it uses the right answer and is not said to be Piko's.
      const solve = methodBody(code, 'solve');
      expect(solve, path).toMatch(right);
      expect(solve, path).not.toMatch(/guess|piko\.say|myTry/);
    }
    // A wrong plank of Piko's falls back without counting as the child's mistake.
    expect(methodBody(src('src/tasks/pattern-row/view.js'), 'pikoTry')).not.toMatch(/this\.mistake\(\)/);
    // The emergency solution comes only where no other way is left.
    expect(src('src/core/help.js')).toMatch(/if \(this\.canFail && this\.level === HELP\.SOLVE\) this\.level = HELP\.AVOID;/);
  });

  it('26: Piko\'s hand shows the next step, one item at a time, never the answer', () => {
    for (const path of ['src/tasks/count-collect/view.js', 'src/tasks/pattern-row/view.js', 'src/tasks/balance/view.js']) {
      const next = methodBody(src(path), 'showNextStep');
      expect(next, path).toMatch(/dragHand\(/);
      // It shows one move and never how many or which: that is the child's to find.
      expect(next, path).not.toMatch(/params\.count|params\.sequence|for \(|forEach/);
    }
    // Counting: from the tree onto the plate, or (after "too many") from the plate back onto the tree.
    expect(methodBody(src('src/tasks/count-collect/view.js'), 'showNextStep')).toMatch(/this\.refused === 'less'[\s\S]*dragHand\([\s\S]*this\.treePoint\(\)[\s\S]*dragHand\([\s\S]*this\.spots\[/);
  });

});

describe('child-friendly controls', () => {
  it('30: every task reacts to a wrong try and reports it, and a solved task ends in the place opening the way', () => {
    // number-row inherits its checks from pattern-row.
    for (const path of VIEWS) {
      const code = src(path);
      expect(code, path).toMatch(/this\.mistake\(\)/);
      expect(code, path).toMatch(/this\.ctx\.onSolved\(/);
    }
    for (const id of Object.keys(PLACE_VIEWS)) expect(methodBody(src(PLACE_VIEWS[id]), 'reward'), id).not.toBeNull();
  });

  it('30: the question is shown from the start: what is asked glows, and an arrow stays where things go until solved', () => {
    for (const path of ['src/tasks/count-collect/view.js', 'src/tasks/pattern-row/view.js', 'src/tasks/balance/view.js']) {
      const code = src(path);
      const intro = methodBody(code, 'intro');
      expect(intro, path).toMatch(/highlight\(|point: /);
      expect(intro, path).toMatch(/this\.arrow = pointer\(/);
      expect(methodBody(code, 'succeed'), path).toMatch(/this\.arrow\?\.stop\(\)/);
    }
    // The arrow shows where, never which piece: it is never placed at a piece to choose from.
    expect(src('src/view/pointer.js')).not.toMatch(/pile|choices|tok/);
  });

  it('30: the bear never waits in silence: thought dots show it is about to look', () => {
    const count = src('src/tasks/count-collect/view.js');
    expect(count).toMatch(/onArm: \(ms\) => this\.animal\.ponder\(ms\)/);
    expect(count).toMatch(/onCancel: \(\) => this\.animal\.stopPondering\(\)/);
  });
});
