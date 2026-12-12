import { describe, it, expect } from 'vitest';
import { newProfile, validateProfile, initialLearner } from '../src/core/profiles.js';
import { addSeconds, secondsToday, isTimeUp, lastDays, today } from '../src/core/playtime.js';
import skills from '../src/data/skills.json';

describe('profiles', () => {
  it('a new profile is invalid until it has a name', () => {
    const p = newProfile('a');
    expect(validateProfile(p)).toContain('parent.error.name');
    p.name = 'Mia';
    expect(validateProfile(p)).toEqual([]);
  });

  it('rejects values out of range', () => {
    const p = { ...newProfile('a'), name: 'Mia', age: 12, countsTo: 50, dailyMinutes: 1, gender: 'x' };
    expect(validateProfile(p)).toEqual(['parent.error.age', 'parent.error.countsTo', 'parent.error.minutes', 'parent.error.gender']);
  });

  it('starts counting at the level the parents gave', () => {
    const at = (countsTo) => initialLearner(skills, { countsTo }).skills.count.level;
    expect(at(2)).toBe(1);
    expect(at(4)).toBe(2);
    expect(at(6)).toBe(3);
    expect(at(10)).toBe(4);
    expect(at(20)).toBe(4); // the top level is only reached by playing
  });
});

describe('play time', () => {
  const day = (d, h = 10) => new Date(2026, 11, d, h);

  it('adds up seconds per local day', () => {
    let r = addSeconds(undefined, 60, day(1));
    r = addSeconds(r, 90, day(1, 18));
    r = addSeconds(r, 30, day(2));
    expect(secondsToday(r, day(1))).toBe(150);
    expect(secondsToday(r, day(2))).toBe(30);
    expect(today(day(1))).toBe('2026-12-01');
  });

  it('time is up when the daily minutes are used', () => {
    const r = addSeconds(undefined, 10 * 60 - 1, day(3));
    expect(isTimeUp(r, 10, day(3))).toBe(false);
    expect(isTimeUp(addSeconds(r, 1, day(3)), 10, day(3))).toBe(true);
    expect(isTimeUp(r, 10, day(4))).toBe(false);
  });

  it('keeps only the last 30 days', () => {
    let r;
    for (let d = 1; d <= 40; d++) r = addSeconds(r, 60, new Date(2026, 0, d));
    expect(Object.keys(r.days)).toHaveLength(30);
    expect(r.days['2026-01-01']).toBeUndefined();
  });

  it('lists the last 7 days oldest first', () => {
    const r = addSeconds(undefined, 120, day(10));
    const week = lastDays(r, 7, day(10));
    expect(week).toHaveLength(7);
    expect(week[6]).toEqual({ day: '2026-12-10', minutes: 2 });
    expect(week[0].day).toBe('2026-12-04');
  });
});
