import { STAGE } from '../stage.js';

/**
 * Where everything of the seesaw bridge is in the close-up, without pictures. Piko and the child
 * stand on the near bank beside the pile; the board lies over a rock in the river with a wide,
 * flat basket on each end; the slide is on the far bank.
 *
 * Things on the board are given in the board's own measure (x along the board from the rock,
 * y up from its top is negative); `onBoard` turns them into stage points for a tilt.
 */
export const AT = {
  piko: { x: 36, y: 650 },
  child: { x: 128, y: 648 },
  left: 300, // the edges of the two banks
  right: 880,
  pivot: { x: 590, y: 608 }, // the top of the board over the rock
  slide: { x: 896, y: 273 },
  pile: { x: 234, y: STAGE.ground },
};

export const BOARD = { half: 272, thick: 22 };
export const BASKET = { near: -172, far: 172, width: 192, rim: -46, reach: { x: 125, y: 150 } };
export const ITEM = 17; // radius of an apple
export const DEGREES = 4; // the board's angle for one thing more on a side
export const MAX_ANGLE = 9;

/** The board's angle in degrees for a tilt (positive: the far side is down). */
export const angleOf = (tilt) => Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, tilt * DEGREES));

/** A point of the board on the stage, for the board's angle in degrees. */
export function onBoard(p, angle) {
  const a = (angle * Math.PI) / 180;
  return { x: AT.pivot.x + p.x * Math.cos(a) - p.y * Math.sin(a), y: AT.pivot.y + p.x * Math.sin(a) + p.y * Math.cos(a) };
}

const PER_ROW = 5;
/**
 * Where `n` things lie in a basket, on the board: in one row on the rim, each to be counted;
 * more than five lie in a second row on top. `side` is 'near' or 'far'.
 */
export function basketSpots(side, n) {
  const spots = [];
  for (let row = 0; row * PER_ROW < n; row++) {
    const inRow = Math.min(PER_ROW, n - row * PER_ROW);
    const step = ITEM * 2 + 2;
    for (let i = 0; i < inRow; i++) spots.push({ x: BASKET[side] + (i - (inRow - 1) / 2) * step, y: BASKET.rim - ITEM - row * (ITEM * 2 - 4) });
  }
  return spots;
}

/** Where the things of the pile lie on the near bank, from the ground up, for a pile of `n`. */
export function pileSpots(n) {
  const spots = [];
  const rows = [4, 3, 4, 3];
  let row = 0;
  let inRow = 0;
  for (let i = 0; i < n; i++) {
    if (inRow === rows[row % rows.length]) {
      row += 1;
      inRow = 0;
    }
    const width = rows[row % rows.length];
    spots.push({ x: AT.pile.x + (inRow - (width - 1) / 2) * (ITEM * 2 + 1), y: AT.pile.y - ITEM + 2 - row * (ITEM * 2 - 5) });
    inRow += 1;
  }
  return spots;
}
