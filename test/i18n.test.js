import { describe, it, expect, beforeAll } from 'vitest';
import { setLanguage, setVariantPicker, t } from '../src/core/i18n.js';
import de from '../src/data/lang/de.json';
import { isSpoken } from './spoken.js';

/** The count lines with an amount, each with its sentence for exactly one item. */
const COUNT_LINES = [['count.request', 'count.requestOne'], ['count.tooMany', 'count.tooManyOne'], ['count.tooFew', 'count.tooFewOne']];
const line = (manyKey, oneKey, id, n) =>
  n === 1 ? t(oneKey, { item: { key: `item.${id}.one` } }) : t(manyKey, { n: { key: `number.${n}` }, items: { key: `item.${id}.many` } });

describe('German count sentences', () => {
  beforeAll(() => {
    setLanguage(de);
    setVariantPicker(() => 0); // first variant
  });

  it('use the right number word and plural', () => {
    expect(line('count.request', 'count.requestOne', 'apple', 1)).toBe('Bring mir einen Apfel, dann lass ich dich durch.');
    expect(line('count.request', 'count.requestOne', 'apple', 5)).toBe('Bring mir fünf Äpfel, dann lass ich dich durch.');
    expect(line('count.request', 'count.requestOne', 'berry', 1)).toBe('Bring mir eine Beere, dann lass ich dich durch.');
    expect(line('count.tooMany', 'count.tooManyOne', 'berry', 3)).toBe('Ich möchte drei Beeren. Das sind zu viele.');
    expect(line('count.tooMany', 'count.tooManyOne', 'apple', 1)).toBe('Ich möchte einen Apfel. Das sind zu viele.');
    expect(line('count.tooFew', 'count.tooFewOne', 'apple', 4)).toBe('Ich möchte vier Äpfel. Das sind zu wenig.');
  });

  it('never leaves a raw key or placeholder in a spoken count line', () => {
    for (const id of ['apple', 'berry'])
      for (let n = 1; n <= 10; n++)
        for (const [many, one] of COUNT_LINES) {
          const s = line(many, one, id, n);
          expect(s).not.toMatch(/[{}]|\b(number|item|gate|count)\.\w/);
        }
  });

  it('keeps plain params such as a name', () => {
    expect(t('piko.helloName', { name: 'Mia' })).toBe('Hallo Mia!');
  });
});

describe('spoken variants', () => {
  const spoken = Object.entries(de).filter(([k]) => isSpoken(k));
  const variants = (v) => (Array.isArray(v) ? v : [v]);
  const placeholders = (s) => [...new Set([...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]))].sort().join(",");

  it('has no sounds that a speech voice spells out letter by letter', () => {
    for (const [k, v] of spoken)
      for (const s of variants(v)) expect(s, k).not.toMatch(/\b(m+h+|h+m+|hm|ps+t|ups|äh+m*|öh+|grr+|brr+)\b/i);
  });

  it('gives every variant the same placeholders', () => {
    for (const [k, v] of spoken) {
      const all = variants(v);
      for (const s of all) expect(placeholders(s), k).toBe(placeholders(all[0]));
    }
  });

  it('varies the start, the end and the questions', () => {
    for (const k of ['intro.lost', 'intro.parents', 'intro.tap', 'end.thanks', 'count.hungry', 'count.request', 'count.tooMany', 'count.tooFew', 'count.thanks', 'bridge.broken'])
      expect(variants(de[k]).length, k).toBeGreaterThanOrEqual(3);
  });

  it('picks the variant chosen by the picker', () => {
    setVariantPicker(() => 1);
    expect(t('end.thanks')).toBe(de['end.thanks'][1]);
    setVariantPicker((n) => Math.floor(Math.random() * n));
  });
});

describe('place wording', () => {
  it('a place says a task line in its own words when it has them, else the plain line', async () => {
    const { placeLine } = await import('../src/core/places.js');
    const { setLanguage } = await import('../src/core/i18n.js');
    setLanguage({ ...de, 'gate.piko.myTry': ['Am Tor probier ich!'] });
    expect(placeLine('gate', 'piko.myTry')).toBe('gate.piko.myTry');
    expect(placeLine('bridge', 'piko.myTry')).toBe('piko.myTry');
    expect(placeLine('gate', { key: 'piko.myTry', params: { n: 1 } })).toEqual({ key: 'gate.piko.myTry', params: { n: 1 } });
    setLanguage(de);
  });
});
