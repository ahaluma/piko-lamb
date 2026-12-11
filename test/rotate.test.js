/** The "turn the phone" picture must stop the game underneath and lead back to landscape. */
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');

describe('turn the phone', () => {
  it('pauses the game and its speech while the picture shows, and a tap asks for landscape', () => {
    const code = src('src/view/rotate.js');
    expect(code).toMatch(/stopSpeech\(\);\s*game\.pause\(\)/);
    expect(code).toMatch(/game\?\.resume\(\)/);
    expect(code).toMatch(/overlay\.addEventListener\('pointerup', \(\) => enterGameScreen\(\)\)/);
    // The same condition as the CSS that shows the picture.
    expect(src('src/ui/style.css')).toMatch(/@media \(orientation: portrait\) and \(max-width: 1024px\) \{ body\.mode-game #rotate/);
    expect(code).toMatch(/\(orientation: portrait\) and \(max-width: 1024px\)/);
    expect(src('src/game.js')).toMatch(/watchOrientation\(/);
  });

  it('the installed app is fullscreen by itself and never asks again (no browser notice)', () => {
    const manifest = JSON.parse(src('public/manifest.webmanifest'));
    expect(manifest.display).toBe('fullscreen');
    const code = src('src/view/screen.js');
    expect(code).toMatch(/if \(isAppFullscreen\(\)\) \{\s*lock\('landscape'\);\s*return;/);
    expect(code).toMatch(/!document\.fullscreenElement && !isAppFullscreen\(\)/);
  });

  it('the installed app is landscape everywhere, so the turn picture is not needed there', () => {
    expect(JSON.parse(src('public/manifest.webmanifest')).orientation).toBe('landscape');
    const code = src('src/view/screen.js');
    expect(code).not.toMatch(/lock\('portrait'/);
    expect(code).toMatch(/const again = \(\) => lock\('landscape'\);\s*document\.addEventListener\('visibilitychange'[^\n]*again\(\)/);
    expect(src('src/main.js')).toMatch(/keepAppLandscape\(\)/);
  });

  it('the installed app never shows the turn picture and never pauses for it', () => {
    expect(src('src/ui/style.css')).toMatch(/body\.app #rotate \{ display: none !important; \}/);
    expect(src('src/view/rotate.js')).toMatch(/!document\.body\.classList\.contains\('app'\)/);
    expect(src('src/view/screen.js')).toMatch(/if \(!isInstalledApp\(\)\) return;\s*\/\/[^\n]*\n\s*document\.body\.classList\.add\('app'\)/);
  });
});
