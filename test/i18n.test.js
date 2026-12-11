import { describe, it, expect, beforeAll } from 'vitest';
import { setLanguage, t } from '../src/core/i18n.js';
import de from '../src/data/lang/de.json';

const line = (manyKey, oneKey, id, n) =>
  n === 1 ? t(oneKey, { item: { key: `item.${id}.one` } }) : t(manyKey, { n: { key: `number.${n}` }, items: { key: `item.${id}.many` } });

describe('German guard sentences', () => {
  beforeAll(() => setLanguage(de));

  it('use the right number word and plural', () => {
    expect(line('guard.request', 'guard.requestOne', 'apple', 1)).toBe('Hallo! Ich habe Hunger. Bring mir einen Apfel, dann darfst du durch!');
    expect(line('guard.request', 'guard.requestOne', 'apple', 5)).toBe('Hallo! Ich habe Hunger. Bring mir fünf Äpfel, dann darfst du durch!');
    expect(line('guard.request', 'guard.requestOne', 'berry', 1)).toBe('Hallo! Ich habe Hunger. Bring mir eine Beere, dann darfst du durch!');
    expect(line('guard.less', 'guard.lessOne', 'berry', 3)).toBe('Oh, das sind zu viele! Ich möchte nur drei Beeren.');
    expect(line('guard.less', 'guard.lessOne', 'apple', 1)).toBe('Oh, das sind zu viele! Ich möchte nur einen Apfel.');
    expect(line('guard.more', 'guard.want', 'apple', 4)).toBe('Hmm, das sind noch zu wenig. Ich möchte vier Äpfel.');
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
