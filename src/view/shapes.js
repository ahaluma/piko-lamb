/**
 * Draws a basic form (circle, square, triangle, rectangle) into a Graphics object, centred on
 * (x, y), with half size r. Used for the holes and the stones of the shape bridge.
 */
export function shapePoints(shape, r) {
  if (shape === 'square') return [{ x: -r, y: -r }, { x: r, y: -r }, { x: r, y: r }, { x: -r, y: r }];
  if (shape === 'rectangle') return [{ x: -r * 1.45, y: -r * 0.7 }, { x: r * 1.45, y: -r * 0.7 }, { x: r * 1.45, y: r * 0.7 }, { x: -r * 1.45, y: r * 0.7 }];
  if (shape === 'triangle') return [{ x: 0, y: -r * 1.15 }, { x: r * 1.2, y: r * 0.9 }, { x: -r * 1.2, y: r * 0.9 }];
  return null;
}

export function fillShape(g, shape, x, y, r) {
  const pts = shapePoints(shape, r);
  if (!pts) g.fillCircle(x, y, r);
  else g.fillPoints(pts.map((p) => ({ x: x + p.x, y: y + p.y })), true);
}

export function strokeShape(g, shape, x, y, r) {
  const pts = shapePoints(shape, r);
  if (!pts) g.strokeCircle(x, y, r);
  else g.strokePoints(pts.map((p) => ({ x: x + p.x, y: y + p.y })), true);
}
