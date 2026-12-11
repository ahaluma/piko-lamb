import de from './de.json';
import en from './en.json';
import ne from './ne.json';

/** All available languages. Add a new language by adding its JSON file here (same keys as de.json). */
export const languages = { de, en, ne };
export const defaultLanguage = 'de';
export const languageCodes = Object.keys(languages);

/** The best language for a list of browser languages such as ['ne-NP', 'en-US']. */
export function matchLanguage(preferred = []) {
  for (const p of preferred) {
    const code = String(p).toLowerCase().split(/[-_]/)[0];
    if (languages[code]) return code;
  }
  return defaultLanguage;
}
