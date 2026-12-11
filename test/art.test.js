import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { ART, keys } from '../src/view/art.js';
import { PICTURE_ANIMALS } from '../src/ui/avatars.js';
import { ANIMALS } from '../src/core/profiles.js';

describe('Kenney pictures', () => {
  it('every kind of picture the game uses is bundled', () => {
    for (const [pack, prefix] of [['background-elements', 'cloud'], ['foliage-pack', 'pine-'], ['foliage-pack', 'tree-'], ['foliage-pack', 'bush-'], ['foliage-pack', 'grass-'], ['foliage-pack', 'flower-']]) {
      expect(keys(pack, prefix).length, `${pack}/${prefix}`).toBeGreaterThan(0);
    }
    for (const id of PICTURE_ANIMALS) {
      expect(ART[`animal-pack/${id}`], id).toBeTruthy();
      expect(ANIMALS).toContain(id);
    }
  });

  it('every pack keeps its CC0 license file and is listed in ASSETS.md', () => {
    const assets = readFileSync(new URL('../ASSETS.md', import.meta.url), 'utf8');
    for (const pack of new Set(Object.keys(ART).map((k) => k.split('/')[0]))) {
      const license = new URL(`../src/assets/kenney/${pack}/License.txt`, import.meta.url);
      expect(existsSync(license), pack).toBe(true);
      expect(readFileSync(license, 'utf8')).toMatch(/CC0/);
      expect(assets, pack).toContain(`src/assets/kenney/${pack}/`);
    }
  });
});
