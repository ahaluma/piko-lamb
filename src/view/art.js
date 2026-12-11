/**
 * Pictures from Kenney's free asset packs (CC0, see ASSETS.md). They are bundled with the game
 * (Vite gives every file a hashed URL), so the game stays playable offline.
 *
 * Texture keys are "<pack>/<name>", for example "foliage-pack/tree-2".
 */
const files = import.meta.glob('../assets/kenney/*/*.png', { eager: true, query: '?url', import: 'default' });

export const ART = Object.fromEntries(
  Object.entries(files).map(([path, url]) => {
    const [pack, file] = path.split('/').slice(-2);
    return [`${pack}/${file.replace(/\.png$/, '')}`, url];
  }),
);

/** All keys of one pack whose name starts with `prefix`, e.g. keys('foliage-pack', 'tree-'). */
export function keys(pack, prefix = '') {
  return Object.keys(ART)
    .filter((k) => k.startsWith(`${pack}/${prefix}`))
    .sort();
}

/** Queues every picture that is not loaded yet. Call from a scene's preload(). */
export function preloadArt(scene) {
  for (const [key, url] of Object.entries(ART)) if (!scene.textures.exists(key)) scene.load.image(key, url);
}

/** True when the picture is loaded (it is always bundled, but a test page may skip loading). */
export function hasArt(scene, key) {
  return scene.textures.exists(key);
}
