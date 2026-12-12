import { extent } from '../../core/amounts.js';

/**
 * Where everything of the automatic door is in the close-up, without pictures. The stage is
 * 1280 x 720 with the ground at y = 645; from left to right: Piko and the child, the basket,
 * the machine (display, slot with the tube under it, button), the door, and the slide behind it.
 */
export { STAGE } from '../stage.js';
import { STAGE } from '../stage.js';

export const AT = {
  piko: { x: 96, y: 650 },
  child: { x: 222, y: 648 },
  basket: { x: 400, rim: 539 },
  machine: { x: 520, y: 300, width: 250, height: 342 },
  display: { x: 548, y: 326, width: 194, height: 114 },
  tube: { x: 548, y: 478, width: 58, height: 152 },
  slot: { x: 577, y: 462, reach: 125 }, // `reach`: how near a ball must be let go
  button: { x: 690, y: 520, r: 44 },
  flap: { x: 686, y: 605 },
  door: { x: 860, top: 436, width: 120 },
  lamp: { x: 860, y: 408 },
  sign: { x: 860, y: 352 },
  slide: { x: 884, y: 273 }, // where the slide's cell starts (its ground line meets the stage's)
};

/** The basket holds its balls in rows of 5, 4, 3 and 2: 14 at most. */
export const BASKET_ROOM = 14;
export const BASKET_BALL = 20; // radius

export function basketSpots() {
  const spots = [];
  [5, 4, 3, 2].forEach((n, row) => {
    for (let i = 0; i < n; i++) spots.push({ x: AT.basket.x + (i - (n - 1) / 2) * 38, y: AT.basket.rim - 7 - row * 25 });
  });
  return spots;
}

/**
 * Where the balls sit in the tube, from the bottom up, for a machine that may hold up to `room`
 * balls (all that are in it at the start and all of the basket). Few balls are big and in one
 * pile; many are smaller, first zigzag, then two side by side. Returns { r, spots }.
 */
export function tubeSpots(room) {
  const t = AT.tube;
  const cx = t.x + t.width / 2;
  const floor = t.y + t.height - 5;
  if (room <= 4) return { r: 17, spots: Array.from({ length: 4 }, (_, i) => ({ x: cx, y: floor - 17 - i * 35 })) };
  if (room <= 8) return { r: 13, spots: Array.from({ length: 8 }, (_, i) => ({ x: cx + (i % 2 ? 9 : -9), y: floor - 13 - i * 17 })) };
  return { r: 10.5, spots: Array.from({ length: 14 }, (_, i) => ({ x: cx + (i % 2 ? 11.5 : -11.5), y: floor - 10.5 - Math.floor(i / 2) * 21 })) };
}
export const TUBE_ROOM = 14;

/**
 * What the display shows for a task: { digit, balls, hidden }.
 *   digit:  null, or { x, y, size, text } - the numeral, on the left
 *   balls:  the amount as [{ x, y, r }], in the order of the task's spots
 *   hidden: the amount is not shown until the answer is compared (display.amount === 'after');
 *           then the digit stands alone in the middle and moves aside for the comparison
 */
export function displayLayout(params) {
  const d = AT.display;
  const pad = 8;
  const { numeral, amount, spots } = params.display;
  const digitWidth = numeral ? (params.target >= 10 ? 74 : 54) : 0;
  const box = { x: d.x + pad + digitWidth, y: d.y + pad, width: d.width - 2 * pad - digitWidth, height: d.height - 2 * pad };
  const ext = extent(spots);
  const size = Math.min(40, box.width / (2 * ext.x + 1), box.height / (2 * ext.y + 1));
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  const hidden = numeral && amount === 'after';
  return {
    digit: numeral ? { text: String(params.target), size: 84, x: d.x + pad + digitWidth / 2, y: d.y + d.height / 2, alone: { x: d.x + d.width / 2, y: d.y + d.height / 2 } } : null,
    balls: spots.map((s) => ({ x: cx + s.x * size, y: cy + s.y * size, r: (size / 2) * 0.92 })),
    hidden,
  };
}

/**
 * Where the balls of the machine go when the answer is compared: the first ones lie down at the
 * balls of the display, one each; balls that are left over line up above the machine.
 * Returns [{ x, y, r, extra }] for `inside` balls.
 */
export function compareSpots(shown, inside) {
  const extras = Math.max(0, inside - shown.length);
  const m = AT.machine;
  return Array.from({ length: inside }, (_, i) => {
    if (i < shown.length) {
      const b = shown[i];
      return { x: b.x + b.r * 0.45, y: b.y + b.r * 0.45, r: b.r * 0.8, extra: false };
    }
    const k = i - shown.length;
    return { x: m.x + m.width / 2 + (k - (extras - 1) / 2) * 44, y: m.y - 78 - (k % 2) * 6, r: 19, extra: true };
  });
}
