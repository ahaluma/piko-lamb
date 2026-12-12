/**
 * Which language keys are spoken by Piko or the game (and so follow the rules for spoken lines:
 * short, several variants, no sound words). Everything else is a word list (numbers), the parent
 * area or the page around the game.
 */
const NOT_SPOKEN = ['meta', 'ui', 'parent', 'number'];

export const isSpoken = (key) => !NOT_SPOKEN.includes(key.split('.')[0]);
export const spokenKeys = (lang) => Object.keys(lang).filter(isSpoken);
