import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

describe('a round that was stopped early is not kept', () => {
  it('every round starts with a new mission, and a running one is never saved', () => {
    const scene = src('src/scenes/MissionScene.js');
    expect(scene).toMatch(/app\.newMission\(\)/);
    expect(scene).not.toMatch(/saveMission|currentMission/);
    const app = src('src/app.js');
    expect(app).not.toMatch(/saveMission|currentMission|load\(this\.key\('mission'\)\)/);
    // A round saved by an older version is thrown away.
    expect(app).toMatch(/newMission\(\) \{\n\s*this\.clearMission\(\)/);
  });
});
