import { describe, it, expect } from 'vitest';
import { HelpLadder, HELP } from '../src/core/help.js';

describe('HelpLadder', () => {
  it('climbs after a pause and after mistakes, up to avoid', () => {
    const levels = [];
    const h = new HelpLadder({ idleMs: 1000, onLevel: (l) => levels.push(l) });
    h.tick(999);
    expect(h.level).toBe(HELP.NONE);
    h.tick(1);
    expect(h.level).toBe(HELP.HINT);
    h.mistake();
    h.mistake();
    h.mistake();
    h.mistake();
    expect(h.level).toBe(HELP.AVOID);
    expect(levels).toEqual([1, 2, 3, 4, 4]);
  });
  it('activity resets the pause timer', () => {
    const h = new HelpLadder({ idleMs: 1000 });
    h.tick(900);
    h.activity();
    h.tick(900);
    expect(h.level).toBe(HELP.NONE);
  });
});
