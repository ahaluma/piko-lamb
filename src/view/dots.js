/**
 * The dots that go with a digit (rule: a number is never shown without its dots): rows of up to
 * five, centred on (cx, cy). Returns the dot positions, so callers can also make dot objects.
 */
export function dotRows(n, { cx = 0, cy = 0, gap = 8 } = {}) {
  const rows = [];
  for (let left = n; left > 0; left -= 5) rows.push(Math.min(5, left));
  const out = [];
  rows.forEach((k, row) => {
    for (let i = 0; i < k; i++) out.push({ x: cx + (i - (k - 1) / 2) * gap, y: cy + (row - (rows.length - 1) / 2) * gap });
  });
  return out;
}
