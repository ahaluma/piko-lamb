import { describe, it, expect, beforeAll } from 'vitest';
import { setLanguage, setVariantPicker, t } from '../src/core/i18n.js';
import de from '../src/data/lang/de.json';

const line = (manyKey, oneKey, id, n) =>
  n === 1 ? t(oneKey, { item: { key: `item.${id}.one` } }) : t(manyKey, { n: { key: `number.${n}` }, items: { key: `item.${id}.many` } });

describe('German guard sentences', () => {
  beforeAll(() => {
    setLanguage(de);
    setVariantPicker(() => 0); // first variant
  });

  it('use the right number word and plural', () => {
    expect(line('guard.request', 'guard.requestOne', 'apple', 1)).toBe('Hallo! Ich habe Hunger. Bring mir einen Apfel, dann darfst du durch!');
    expect(line('guard.request', 'guard.requestOne', 'apple', 5)).toBe('Hallo! Ich habe Hunger. Bring mir fünf Äpfel, dann darfst du durch!');
    expect(line('guard.request', 'guard.requestOne', 'berry', 1)).toBe('Hallo! Ich habe Hunger. Bring mir eine Beere, dann darfst du durch!');
    expect(line('guard.less', 'guard.lessOne', 'berry', 3)).toBe('Oh, das sind zu viele! Ich möchte nur drei Beeren.');
    expect(line('guard.less', 'guard.lessOne', 'apple', 1)).toBe('Oh, das sind zu viele! Ich möchte nur einen Apfel.');
    expect(line('guard.more', 'guard.want', 'apple', 4)).toBe('Das sind noch zu wenig. Ich möchte vier Äpfel.');
  });

  it('never leaves a raw key or placeholder in a spoken guard line', () => {
    for (const id of ['apple', 'berry'])
      for (let n = 1; n <= 10; n++)
        for (const [many, one] of [['guard.request', 'guard.requestOne'], ['guard.less', 'guard.lessOne'], ['guard.more', 'guard.want'], ['guard.want', 'guard.wantOne']]) {
          const s = line(many, one, id, n);
          expect(s).not.toMatch(/[{}]|\b(number|item|guard)\./);
        }
  });

  it('keeps plain params such as a name', () => {
    expect(t('piko.helloName', { name: 'Mia' })).toBe('Hallo Mia!');
  });
});

describe('spoken variants', () => {
  const spoken = Object.entries(de).filter(([k]) => /^(piko|guard|intro|end)\./.test(k));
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

  it('varies the start, the end and the guard', () => {
    for (const k of ['intro.lost', 'intro.parents', 'intro.tap', 'end.parentsThanksName', 'end.bye', 'guard.request', 'guard.less', 'guard.more', 'guard.thanks', 'bridge.ask', 'bridge.wrong', 'bridge.thanks'])
      expect(variants(de[k]).length, k).toBeGreaterThanOrEqual(3);
  });

  it('picks the variant chosen by the picker', () => {
    setVariantPicker(() => 1);
    expect(t('end.bye')).toBe(de['end.bye'][1]);
    setVariantPicker((n) => Math.floor(Math.random() * n));
  });
});
