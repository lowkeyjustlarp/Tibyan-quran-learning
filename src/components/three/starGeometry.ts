import { Path, Shape } from "three";

/** Eight-point star outline (two overlapping squares), as a list of 2D points. */
export function starPoints(outer: number, inner: number, points = 8): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points * 2; i++) {
    const a = (Math.PI / points) * i + Math.PI / 2;
    const r = i % 2 === 0 ? outer : inner;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  return out;
}

/** Star shape with an optional circular window in the middle. */
export function starShape(outer: number, inner: number, hole = 0): Shape {
  const pts = starPoints(outer, inner);
  const s = new Shape();
  s.moveTo(pts[0][0], pts[0][1]);
  for (const [x, y] of pts.slice(1)) s.lineTo(x, y);
  s.closePath();
  if (hole > 0) {
    const h = new Path();
    h.absarc(0, 0, hole, 0, Math.PI * 2, true);
    s.holes.push(h);
  }
  return s;
}
