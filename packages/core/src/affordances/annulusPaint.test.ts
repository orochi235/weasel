import { describe, expect, it } from 'vitest';
import { PATH_M, PATH_Z, pathContainsPoint, pathDistanceToPoint, type PolygonPath } from '@weasel-js/geom';
import { annulusCommands } from './annulusPaint';

const PAINT = { paint: { color: '#000' } };
type Pt = [number, number];

/** The fill and stroke paths of an ellipse at the origin, 100 by 80, with a cut from (l, t) to (r, b). */
function ring(l: number, t: number, r: number, b: number) {
  const shape = { kind: 'annulus' as const, cx: 0, cy: 0, rx: 100, ry: 80, innerX: l, innerY: t, innerWidth: r - l, innerHeight: b - t };
  const cmds = annulusCommands(shape, { rx: 100, ry: 80 }, 0, (x, y) => [x, y], PAINT, { ...PAINT, width: 1 });
  const pathOf = (key: 'fill' | 'stroke') =>
    cmds.flatMap((c) => (c.kind === 'path' && c[key] ? [c.path as PolygonPath] : []))[0];
  return { fill: pathOf('fill'), stroke: pathOf('stroke') };
}

function contoursOf(path: PolygonPath | undefined): { pts: Pt[]; closed: boolean }[] {
  const out: { pts: Pt[]; closed: boolean }[] = [];
  let i = 0;
  for (const cmd of path?.commands ?? []) {
    if (cmd === PATH_Z) { out[out.length - 1]!.closed = true; continue; }
    if (cmd === PATH_M) out.push({ pts: [], closed: false });
    out[out.length - 1]!.pts.push([path!.coords[i++]!, path!.coords[i++]!]);
  }
  return out;
}

const areaOf = (pts: Pt[]) => Math.abs(pts.reduce((sum, [x, y], i) => {
  const [nx, ny] = pts[(i + 1) % pts.length]!;
  return sum + x * ny - nx * y;
}, 0)) / 2;

/** A point of the 96-sided ellipse, `i` samples round. */
const onEllipse = (i: number): Pt => [100 * Math.cos((2 * Math.PI * i) / 96), 80 * Math.sin((2 * Math.PI * i) / 96)];
const [cornerX, cornerY] = onEllipse(12);

describe('annulusCommands strokes the outline of what it fills', () => {
  it.each<[string, [number, number, number, number], number]>([
    ['a cut wholly inside', [-30, -20, 30, 20], 2],
    ['a cut whose corners poke out, one part a side', [-80, -60, 80, 60], 4],
    ['a cut crossing one side, off center', [20, -30, 140, 10], 1],
    ['one corner poking out', [10, 10, 75, 60], 1],
    ['a cut taller than the ellipse', [-20, -200, 20, 200], 2],
    ['a side reaching just the ellipse\'s extreme', [-30, -20, 100, 20], 1],
    ['a corner on the ellipse', [0, 0, cornerX, cornerY], 2],
    ['a corner past the ellipse by rounding', [0, 0, cornerX * (1 + 1e-15), cornerY * (1 + 1e-15)], 2],
    ['a cut beside the ellipse', [150, 0, 200, 20], 1],
    ['a vertical cut with no width', [0, -200, 0, 200], 1],
    ['a horizontal cut with no height', [-200, 0, 200, 0], 1],
    ['a cut of no size', [0, 0, 0, 0], 1],
    ['a cut over all of it', [-200, -200, 200, 200], 0],
  ])('%s', (_name, cut, count) => {
    const { fill, stroke } = ring(...cut);
    const contours = contoursOf(stroke);
    expect(contours).toHaveLength(count);
    for (const { pts, closed } of contours) {
      expect(closed).toBe(true);
      for (const [x, y] of pts) expect(pathDistanceToPoint(fill!, x, y)).toBeLessThan(1e-3);
    }
    // Two contours round one part are the ellipse and the hole in it.
    const areas = contours.map(({ pts }) => areaOf(pts));
    const holed = contours.length === 2 && areaOf([[cut[0], cut[1]], [cut[2], cut[1]], [cut[2], cut[3]], [cut[0], cut[3]]]) < 5000;
    const outlined = holed ? areas[0]! - areas[1]! : areas.reduce((a, b) => a + b, 0);
    const filled = contoursOf(fill).reduce((sum, { pts }) => sum + areaOf(pts), 0);
    expect(outlined).toBeCloseTo(filled, 0);
  });
});

it('excludes the cutout from the fill used to align the stroke', () => {
  const { stroke } = ring(-20, -20, 20, 20);
  expect(pathContainsPoint(stroke!, 0, 0)).toBe(false);
  expect(pathContainsPoint(stroke!, 30, 0)).toBe(true);
});

it('insets the outer ellipse and keeps paint up to the cutout', () => {
  const shape = { kind: 'annulus' as const, cx: 0, cy: 0, rx: 40, ry: 40, innerX: -20, innerY: -20, innerWidth: 40, innerHeight: 40 };
  const [fill] = annulusCommands(shape, shape, 4, (x, y) => [x, y], PAINT, undefined);
  const path = (fill as { path: PolygonPath }).path;
  expect(pathContainsPoint(path, 19, 0)).toBe(false);
  expect(pathContainsPoint(path, 22, 0)).toBe(true);
  expect(pathContainsPoint(path, 35, 0)).toBe(true);
  expect(pathContainsPoint(path, 37, 0)).toBe(false);
});

it('insets an eccentric ellipse by ten pixels along a diagonal normal', () => {
  const shape = { kind: 'annulus' as const, cx: 0, cy: 0, rx: 100, ry: 20, innerX: 0, innerY: 0, innerWidth: 0, innerHeight: 0 };
  const support = (inset: number) => {
    const [cmd] = annulusCommands(shape, shape, inset, (x, y) => [x, y], PAINT, undefined);
    const path = (cmd as { path: PolygonPath }).path;
    return Math.max(...contoursOf(path).flatMap(({ pts }) => pts.map(([x, y]) => (x + y) / Math.SQRT2)));
  };
  expect(support(0) - support(10)).toBeGreaterThan(9.9);
});

it('keeps a zoomed ellipse within half a screen pixel of its analytic edge', () => {
  const shape = { kind: 'annulus' as const, cx: 0, cy: 0, rx: 40, ry: 40, innerX: -20, innerY: -20, innerWidth: 40, innerHeight: 40 };
  const [fill] = annulusCommands(shape, shape, 0, (x, y) => [100 * x, 100 * y], PAINT, undefined);
  const path = (fill as { path: PolygonPath }).path;
  const angle = Math.PI / 96;
  expect(pathContainsPoint(path, 3999.4 * Math.cos(angle), 3999.4 * Math.sin(angle))).toBe(true);
});
