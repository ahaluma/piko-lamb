import { STAGE } from '../stage.js';

/**
 * Where everything of the plank bridge is in the close-up, without pictures. From left to right:
 * Piko and the child on the near bank, the river with the bridge over it, and the slide on the
 * far bank. The planks to choose from wait on a board that hangs over the bridge.
 */
export const PLANK = { width: 92, height: 68 }; // a plank at full size

export const AT = {
  piko: { x: 52, y: 650 },
  child: { x: 172, y: 648 },
  left: 300, // the edges of the two banks
  right: 880,
  deck: STAGE.ground - 5, // the middle of a lying plank
  board: { x: 590, y: 336 }, // the middle of the planks on the board
  slide: { x: 896, y: 273 },
};

/**
 * The bridge of `n` planks side by side: { scale, pitch, reach, spots }. A long bridge has
 * narrower planks; `reach` is how far from a gap's middle a plank may be let go to go in.
 */
export function deckLayout(n) {
  const pitch = (AT.right - AT.left) / n;
  const scale = Math.min(1, (pitch - 6) / PLANK.width);
  return { scale, pitch, reach: { x: Math.max(pitch * 0.62, 56), y: 120 }, spots: Array.from({ length: n }, (_, i) => ({ x: AT.left + pitch * (i + 0.5), y: AT.deck })) };
}

export const BOARD_SCALE = 1.15;
const BOARD_PITCH = 136;

/** The board with `k` planks to choose from: { scale, width, shelf, spots }; each plank leans a little. */
export function boardLayout(k) {
  const first = AT.board.x - ((k - 1) * BOARD_PITCH) / 2;
  return {
    scale: BOARD_SCALE,
    width: k * BOARD_PITCH + 64,
    shelf: AT.board.y + (PLANK.height / 2) * BOARD_SCALE + 6,
    spots: Array.from({ length: k }, (_, i) => ({ x: first + i * BOARD_PITCH, y: AT.board.y, angle: i % 2 ? 4 : -3 })),
  };
}
