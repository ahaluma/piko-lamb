/**
 * Phaser reuses a scene object for the next round, so every flag a scene turns on must be
 * turned off again in create(). (A home run left on froze the map in the next mission.)
 */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const SCENES = ['src/scenes/MissionScene.js', 'src/scenes/EncounterScene.js'];

describe('scenes start fresh', () => {
  for (const path of SCENES) {
    it(path, () => {
      const code = readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
      const start = code.indexOf('\n  create() {\n');
      const create = code.slice(start, code.indexOf('\n  }\n', start));
      // Flags set to true, and things only checked for being there (`if (this.x)`).
      const flags = new Set([...code.matchAll(/this\.(\w+) = true\b/g)].map((m) => m[1]));
      for (const m of code.matchAll(/if \(this\.(\w+)\) \{/g)) flags.add(m[1]);
      for (const f of flags) expect(create, `${f} is reset in create()`).toMatch(new RegExp(`this\\.${f} = `));
    });
  }
});
