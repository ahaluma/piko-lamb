/**
 * Checks the "Rules for nodes and edges" (concept.md, section 10) where a machine can check them.
 * Test names start with the rule number. A new task type is checked automatically once it is
 * listed in TASK_TYPES below (the same list as src/tasks/index.js).
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { countCollect, countComplete, countNumeral } from '../src/tasks/count-collect/logic.js';
import { patternBridge } from '../src/tasks/pattern-bridge/logic.js';
import { numberBridge } from '../src/tasks/number-bridge/logic.js';
import { balanceBridge } from '../src/tasks/balance-bridge/logic.js';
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
import forest from '../src/data/regions/forest.json';

const TASK_TYPES = [countCollect, countComplete, countNumeral, patternBridge, numberBridge, balanceBridge];
const REGIONS = { meadow, forest };
const VIEWS = ['src/tasks/count-collect/view.js', 'src/tasks/pattern-bridge/view.js', 'src/tasks/number-bridge/view.js', 'src/tasks/balance-bridge/view.js'];
const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const variants = (v) => (Array.isArray(v) ? v : [v]);
const linesOf = (type) => [...type.lines.ask, type.lines.thanks, ...type.lines.other];

/** The body of a method `name(...) {` in a source file (up to the closing brace at the same indent). */
function methodBody(code, name) {
  const m = code.match(new RegExp(`\\n([ \\t]*)(?:async )?${name}\\([^)]*\\) \\{\\n`));
  if (!m) return null;
  const start = m.index + m[0].length;
  const end = code.indexOf(`\n${m[1]}}\n`, start);
  return code.slice(start, end);
}

describe('rules for nodes and edges', () => {
  it('1: every task type has a character who asks, and every region has that character', () => {
    for (const type of TASK_TYPES) {
      expect(['guard', 'bridgeKeeper'], type.id).toContain(type.helper);
      expect(type.helper === 'guard' ? type.attachTo : ['bridge'], type.id).toEqual(type.attachTo);
      for (const [id, region] of Object.entries(REGIONS)) {
        const has = type.helper === 'guard' ? region.guards?.length > 0 : Boolean(region.bridgeKeeper);
        expect(has, `${type.id} in ${id}`).toBe(true);
      }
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

  it('3: what the child needs lies nearby: tasks with a source only at stations, every region has one', () => {
    for (const type of TASK_TYPES) if (type.needsSource) expect(type.attachTo, type.id).toEqual(['station']);
    for (const region of Object.values(REGIONS)) expect(region.source?.item?.id).toBeTruthy();
  });

  it('4: the lower count levels show exactly as many numbered places as asked for', () => {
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
    expect(methodBody(view, 'buildTray')).toMatch(/for \(let i = 0; i < n; i\+\+\)[\s\S]*digits\(i \+ 1\)/);
  });

  it('6: on success only the thank-you is said, and Piko says nothing', () => {
    for (const file of VIEWS) {
      const body = methodBody(src(file), 'succeed');
      if (body === null) continue; // the view inherits succeed()
      const calls = body.match(/\b(speak|speakNumber|say|keeperSay|pikoSay)\(/g) ?? [];
      expect(calls, file).toHaveLength(1);
      expect(body, file).toMatch(/speak\('guard\.thanks'|keeperSay\(this\.lines\.thanks/);
    }
    for (const type of TASK_TYPES) expect(type.lines.thanks, type.id).toMatch(/\.thanks$/);
    const solved = methodBody(src('src/scenes/EncounterScene.js'), 'onSolved');
    expect(solved).not.toMatch(/\b(speak|say|pikoSay)\(/);
    expect(solved).toMatch(/repeat: 1/); // two hops
  });

  it('7: the game draws no text to read, only digits (and Piko\'s sleeping "z z z")', () => {
    for (const file of [...VIEWS, 'src/view/draw.js', 'src/scenes/MissionScene.js', 'src/scenes/EncounterScene.js', 'src/scenes/HudScene.js']) {
      const calls = src(file).match(/\.text\([^,]+,[^,]+,[^,]+/g) ?? [];
      for (const c of calls) expect(c, file).toMatch(/digits\(|'z z z'/);
    }
  });

  it('8 + 11: every line a character says exists in every language, with at least two variants', () => {
    for (const type of TASK_TYPES) {
      for (const key of linesOf(type)) {
        for (const [code, lang] of Object.entries(languages)) {
          expect(lang[key], `${code} ${key}`).toBeDefined();
          expect(variants(lang[key]).length, `${code} ${key}`).toBeGreaterThanOrEqual(2);
        }
      }
    }
  });

  it('9: no sound words that a voice spells out, in any language', () => {
    const bad = /(^|[\s,.!?¡¿])(m+h+|h+m+|hm|ps+t|sh+|ups|äh+m*|öh+|grr+|brr+|uh+|um+|whoa)(?=$|[\s,.!?])/i;
    for (const [code, lang] of Object.entries(languages)) {
      for (const [key, value] of Object.entries(lang)) {
        if (!/^(piko|guard|intro|end|bridge)\./.test(key)) continue;
        for (const s of variants(value)) expect(s, `${code} ${key}`).not.toMatch(bad);
      }
    }
  });

  it('14: when the guard checks the tray, no number is said again', () => {
    const body = methodBody(src('src/tasks/count-collect/view.js'), 'guardCounts');
    expect(body).toBeTruthy();
    expect(body).not.toMatch(/speakNumber|number\./);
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
    for (const file of [...VIEWS, 'src/scenes/EncounterScene.js', 'src/scenes/HudScene.js']) {
      for (const m of src(file).matchAll(/makeHit\([^,]+,\s*(\d+)/g)) expect(Number(m[1]), file).toBeGreaterThanOrEqual(44);
    }
  });
});

describe('few words', () => {
  const spokenKeys = (lang) => Object.keys(lang).filter((k) => /^(piko|guard|intro|end|bridge)\./.test(k));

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
      for (const type of TASK_TYPES.filter((t) => t.helper === 'guard')) {
        for (const key of [...type.lines.ask, ...type.lines.other].filter((k) => /request|want|more|less/.test(k))) {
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
  it('24: every task view leads out through the gate or over the bridge, and Piko leaves too', () => {
    const base = src('src/tasks/TaskView.js');
    expect(methodBody(base, 'exitPath')).toMatch(/exitSpot\(\)/);
    for (const path of VIEWS) {
      const code = src(path);
      const exit = methodBody(code, 'exitSpot');
      // Either its own exit past the right edge, or it inherits one (number bridge from pattern bridge).
      if (exit) expect(exit, path).toMatch(/this\.W \+ \d+/);
    }
    // The seesaw lies in the river: the way out goes up onto the beam and across it.
    expect(methodBody(src('src/tasks/balance-bridge/view.js'), 'exitPath')).toMatch(/pivot[\s\S]*half/);
    // Gate: the guard gives a ticket; it goes into the box at the gate, and only then the gate opens.
    const gate = src('src/tasks/count-collect/view.js');
    expect(methodBody(gate, 'exitPath')).toMatch(/boxSpot\(\)[\s\S]*exitSpot\(\)/);
    expect(methodBody(gate, 'succeed')).toMatch(/giveTicket\(\)/);
    expect(methodBody(gate, 'succeed')).not.toMatch(/this\.bar/);
    expect(methodBody(gate, 'atExitPoint')).toMatch(/targets: this\.bar/);
    const enc = methodBody(src('src/scenes/EncounterScene.js'), 'onSolved');
    expect(enc).toMatch(/exitPath\(\)/);
    expect(enc).toMatch(/last\.x \+ \d+/); // a step further, so Piko (behind) also leaves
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
    expect(methodBody(code, 'bridgeMarker')).toMatch(/onBridgeTap\(edge\)/);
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

  it('27: a number is always shown with its dots', () => {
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

  it('26: every helper has a pointer and points at what its lines talk about', () => {
    for (const path of VIEWS) {
      const code = src(path);
      if (path.includes('number-bridge')) continue; // uses the pattern bridge's keeper and lines
      expect(code, path).toMatch(/this\.pointer = new Pointer\(/);
      const said = [...calls(code, 'this.keeperSay'), ...calls(code, 'this.helperSay')].filter((c) => !/^this\.\w+Say\(key/.test(c));
      expect(said.length, path).toBeGreaterThan(0);
      for (const c of said) {
        if (/helper\.hello|lines\.thanks|guard\.thanks/.test(c)) continue;
        expect(c, `${path}: ${c}`).toMatch(/point: /);
      }
      // The guard's own lines go through helperSay, never straight to speak().
      expect(calls(code, 'speak').filter((c) => /guard\.(request|want|more|less|complete)/.test(c)), path).toEqual([]);
    }
    expect(methodBody(src('src/tasks/TaskView.js'), 'helperSay')).toMatch(/onStart: \(\) => this\.pointer\.show\(point\)/);
  });
});
