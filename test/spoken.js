/**
 * Which language keys are spoken by Piko or the game (and so follow the language rules 7 to 12
 * and 19 of concept.md section 10). Everything else is a word list (numbers, items), the parent
 * area or the page around the game.
 */
const NOT_SPOKEN = ['meta', 'ui', 'parent', 'number', 'item'];

export const isSpoken = (key) => !NOT_SPOKEN.includes(key.split('.')[0]);
export const spokenKeys = (lang) => Object.keys(lang).filter(isSpoken);
