import { describe, it, expect, beforeAll } from 'vitest';
import { setLanguage, setVariantPicker, t } from '../src/core/i18n.js';
import de from '../src/data/lang/de.json';
import { isSpoken } from './spoken.js';

const line = (manyKey, oneKey, id, n) =>
  n === 1 ? t(oneKey, { item: { key: `item.${id}.one` } }) : t(manyKey, { n: { key: `number.${n}` }, items: { key: `item.${id}.many` } });

describe('German count sentences', () => {
  beforeAll(() => {
    setLanguage(de);
    setVariantPicker(() => 0); // first variant
  });

  it('use the right number word and plural', () => {
    expect(line('gate.count.request', 'gate.count.requestOne', 'apple', 1)).toBe('Das Ticket kostet einen Apfel.');
    expect(line('gate.count.request', 'gate.count.requestOne', 'apple', 5)).toBe('Das Ticket kostet fünf Äpfel.');
    expect(line('gate.count.request', 'gate.count.requestOne', 'berry', 1)).toBe('Das Ticket kostet eine Beere.');
    expect(line('count.less', 'count.lessOne', 'berry', 3)).toBe('Zu viele! Nur drei Beeren.');
    expect(line('count.less', 'count.lessOne', 'apple', 1)).toBe('Zu viele! Nur einen Apfel.');
    expect(line('count.more', 'gate.count.want', 'apple', 4)).toBe('Noch mehr! Wir brauchen vier Äpfel.');
  });

  it('never leaves a raw key or placeholder in a spoken count line', () => {
    for (const id of ['apple', 'berry'])
      for (let n = 1; n <= 10; n++)
        for (const [many, one] of [['gate.count.request', 'gate.count.requestOne'], ['count.less', 'count.lessOne'], ['count.more', 'gate.count.want'], ['gate.count.want', 'gate.count.wantOne']]) {
          const s = line(many, one, id, n);
          expect(s).not.toMatch(/[{}]|\b(number|item|gate|count)\./);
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
    for (const k of ['intro.lost', 'intro.parents', 'intro.tap', 'end.thanks', 'gate.count.request', 'count.request', 'count.less', 'count.more', 'row.ask', 'row.wrong', 'balance.ask'])
      expect(variants(de[k]).length, k).toBeGreaterThanOrEqual(3);
  });

  it('picks the variant chosen by the picker', () => {
    setVariantPicker(() => 1);
    expect(t('end.thanks')).toBe(de['end.thanks'][1]);
    setVariantPicker((n) => Math.floor(Math.random() * n));
  });
});

describe('place wording', () => {
  it('a place says a task line in its own words when it has them', async () => {
    const { placeLine } = await import('../src/core/places.js');
    const { setLanguage } = await import('../src/core/i18n.js');
    const { languages } = await import('../src/data/lang/index.js');
    setLanguage(languages.de);
    expect(placeLine('gate', 'count.request')).toBe('gate.count.request');
    expect(placeLine('bridge', 'count.request')).toBe('count.request');
    expect(placeLine('gate', { key: 'count.want', params: { n: 1 } })).toEqual({ key: 'gate.count.want', params: { n: 1 } });
  });
});
