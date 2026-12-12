# Assets and licenses

All graphics and sounds are bundled with the game, nothing is loaded from the internet,
so the game works offline.

| Asset | Source | License |
| --- | --- | --- |
| The game world: figures, places, landscape | Drawn in code as vector shapes, in the game's own style | Same as this repository |
| Animal heads for profile pictures: panda, pig, penguin, elephant, giraffe, hippo, parrot, snake (`src/assets/kenney/animal-pack/`) | [Animal Pack](https://kenney.nl/assets/animal-pack) by Kenney | CC0 1.0 (`License.txt` in the folder) |
| Profile animals, app icons (`public/icons/`) | Drawn in code: `src/ui/avatars.js` (icons rendered from it) | Same as this repository |
| Sound effects | Synthesised in code: `src/core/sfx.js` | Same as this repository |
| Voice | The browser's speech synthesis, text from `src/data/lang/` | n/a |

The game world uses no asset packs. The eight animal heads from Kenney's pack are only used as
profile pictures on the pages; they are imported through `src/ui/art.js`, so Vite bundles them
with a hashed name. They are replaced by drawn heads when the pages are reworked.
