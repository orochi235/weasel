import { lerp, trimNumber } from '@weasel-js/geom';

/** A point in a shape's 100 by 100 viewBox. */
export type Vertex = [number, number];

/** How many straight pieces a shape's outline takes for one of its curves. */
const CURVE_STEPS = 24;

/** Points along the quadratic Bézier from `from` through `ctrl` to `to`, without `from` and with `to`. */
export function quadTo(from: Vertex, ctrl: Vertex, to: Vertex, steps = CURVE_STEPS): Vertex[] {
  const out: Vertex[] = [];
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const ax = lerp(from[0], ctrl[0], t);
    const ay = lerp(from[1], ctrl[1], t);
    out.push([lerp(ax, lerp(ctrl[0], to[0], t), t), lerp(ay, lerp(ctrl[1], to[1], t), t)]);
  }
  return out;
}

/** Points along the ellipse round `center` with semi-axes `rx`, `ry`, from parameter angle `from` (left out) to `to`. */
export function arcTo(center: Vertex, rx: number, ry: number, from: number, to: number, steps = CURVE_STEPS): Vertex[] {
  const out: Vertex[] = [];
  for (let i = 1; i <= steps; i++) {
    const a = lerp(from, to, i / steps);
    out.push([center[0] + rx * Math.cos(a), center[1] + ry * Math.sin(a)]);
  }
  return out;
}

/** `verts` traced clockwise on screen, as `polygonSampler` takes them, reversed if they run the other way. */
export function clockwise(verts: Vertex[]): Vertex[] {
  let area = 0;
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area < 0 ? [...verts].reverse() : verts;
}

/** An SVG path through `verts`, closed, each number to `places` decimals. */
export function polygonPath(verts: readonly Vertex[], places: number): string {
  return verts.map(([x, y], i) => `${i === 0 ? 'M' : 'L'} ${trimNumber(x, places)} ${trimNumber(y, places)}`).join(' ') + ' Z';
}
