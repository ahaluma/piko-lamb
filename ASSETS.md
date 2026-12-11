# Assets and licenses

All graphics and sounds are bundled with the game, nothing is loaded from the internet,
so the game works offline.

| Asset | Source | License |
| --- | --- | --- |
| All graphics (characters, landscape, props) | Drawn in code: `src/view/draw.js`, `src/view/landscape.js` | Same as this repository |
| Profile animals, app icons (`public/icons/`) | Drawn in code: `src/ui/avatars.js` (icons rendered from it) | Same as this repository |
| Sound effects | Synthesised in code: `src/core/sfx.js` | Same as this repository |
| Voice | The browser's speech synthesis, text from `src/data/lang/` | n/a |

## Planned

Free asset packs with a CC0 license (for example from kenney.nl) will replace the drawn
graphics. Put them under `public/assets/<pack>/`, add a row per pack here with its name,
URL and license, and keep the pack's license file next to it.
