# Assets and licenses

All graphics and sounds are bundled with the game, nothing is loaded from the internet,
so the game works offline.

| Asset | Source | License |
| --- | --- | --- |
| Characters, props, hills, sky, sun, river, fruit | Drawn in code: `src/view/draw.js`, `src/view/landscape.js` | Same as this repository |
| Trees, pines, bushes, grass, flowers, rocks (`src/assets/kenney/foliage-pack/`) | [Foliage Pack](https://kenney.nl/assets/foliage-pack) by Kenney | CC0 1.0 (`License.txt` in the folder) |
| Clouds (`src/assets/kenney/background-elements/`) | [Background Elements](https://kenney.nl/assets/background-elements) by Kenney | CC0 1.0 (`License.txt` in the folder) |
| Animal heads for profile pictures: panda, pig, penguin, elephant, giraffe, hippo, parrot, snake (`src/assets/kenney/animal-pack/`) | [Animal Pack](https://kenney.nl/assets/animal-pack) by Kenney | CC0 1.0 (`License.txt` in the folder) |
| Profile animals, app icons (`public/icons/`) | Drawn in code: `src/ui/avatars.js` (icons rendered from it) | Same as this repository |
| Sound effects | Synthesised in code: `src/core/sfx.js` | Same as this repository |
| Voice | The browser's speech synthesis, text from `src/data/lang/` | n/a |

## Kenney pictures

Only the pictures the game uses are copied from the packs (the large "Retina" PNGs of the
Foliage Pack, renamed by what they show). They are imported through `src/view/art.js`, so Vite
bundles them with a hashed name and the game stays playable offline. To add one, copy the PNG
into its pack folder; `keys(pack, prefix)` finds it by name.

The Food Kit is a 3D pack with only small 64 px previews, so the fruit stays drawn in code.

## Planned

Characters (guards, Piko, the family) and the fruit are still drawn in code.
