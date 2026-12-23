import { describe, expect, it } from 'vitest';
import {
  PathBuilder, pathAnchorPoints, pathContainsPoint, polygonFromPoints, segmentBetween, type PathConstraint, type PolygonPath,
} from '@weasel-js/geom';
import { constraintGlyphs, constraintMarkAt } from './constraintGlyphs';
import { constraintMarkStrokes } from './constraintMarkLayout';

const STYLE = { stroke: 'ok', conflictStroke: 'bad' };
const SQUARE = [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }];

const colorOf = (cmd: unknown) => (cmd as { stroke: { paint: { color: string } } }).stroke.paint.color;

type Points = Parameters<typeof constraintMarkStrokes>[0];

/** The middle of the box round `points`. */
function middle(points: readonly { x: number; y: number }[]) {
  const mid = (ks: number[]) => (Math.min(...ks) + Math.max(...ks)) / 2;
  return { x: mid(points.map((p) => p.x)), y: mid(points.map((p) => p.y)) };
}

/** Whether a click halfway along every stroke of mark `i` finds it rather than another. */
const found = (on: Points, marks: PathConstraint[], i: number, shape?: Parameters<typeof constraintMarkAt>[4]) =>
  constraintMarkStrokes(on, marks, shape)[i]!.every(({ points: [a, b] }) =>
    constraintMarkAt(on, marks, { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, 8, shape) === i);

describe('constraintGlyphs', () => {
  it('draws one mark per constraint, a conflicting one in the conflict color', () => {
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'parallel', segments: [[0, 1], [3, 2]] },
      { kind: 'fixed', anchor: 0 },
    ];
    const marks = constraintGlyphs(SQUARE, constraints, new Set([1]), STYLE);
    expect(marks.map(colorOf)).toEqual(['ok', 'bad', 'ok']);
  });

  it('sets a segment mark off the segment, not on it', () => {
    const [mark] = constraintGlyphs(SQUARE, [{ kind: 'length', segment: [0, 1], length: 100 }], new Set(), STYLE);
    const coords = (mark as { path: { coords: Float32Array } }).path.coords;
    const ys = Array.from(coords).filter((_, i) => i % 2 === 1);
    expect(Math.min(...ys.map(Math.abs))).toBeGreaterThan(5);
  });

  it('finds the mark under a point, inside the shape, and draws the selected one heavier', () => {
    const constraints: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'vertical', segment: [1, 2] },
    ];
    expect(constraintMarkAt(SQUARE, constraints, { x: 50, y: 12 }, 8)).toBe(0);
    expect(constraintMarkAt(SQUARE, constraints, { x: 88, y: 50 }, 8)).toBe(1);
    expect(constraintMarkAt(SQUARE, constraints, { x: 50, y: -12 }, 8)).toBe(-1);
    const widths = constraintGlyphs(SQUARE, constraints, new Set(), STYLE, 1)
      .map((cmd) => (cmd as { stroke: { width: number } }).stroke.width);
    expect(widths).toEqual([1.5, 3]);
  });

  it('marks a tangent inside the shape by its anchor, where a click finds it', () => {
    const [mark] = constraintGlyphs(SQUARE, [{ kind: 'tangent', anchor: 2 }], new Set(), STYLE);
    expect(mark).toBeDefined();
    const inward = 13 / Math.SQRT2;
    expect(constraintMarkAt(SQUARE, [{ kind: 'tangent', anchor: 2 }], { x: 100 - inward, y: 100 - inward }, 8)).toBe(0);
  });

  it('finds a mark by a click on any of its drawn strokes, a length\'s tick tips and a pin\'s bar ends included', () => {
    // The bottom edge's length bar sits 12 inside it, its ticks 8 to each side and 3 across.
    expect(constraintMarkAt(SQUARE, [{ kind: 'length', segment: [0, 1], length: 100 }], { x: 58, y: 15 }, 8)).toBe(0);
    // A pin on anchor 0 points in along the diagonal; its bar is 17 in and 7 to each side.
    const d = Math.SQRT1_2;
    const barEnd = { x: 17 * d - 7 * d, y: 17 * d + 7 * d };
    expect(constraintMarkAt(SQUARE, [{ kind: 'fixed', anchor: 0 }], barEnd, 8)).toBe(0);
  });

  it('sets each later mark on one segment or anchor a step along, so each is found on its own', () => {
    const onEdge: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'length', segment: [1, 0], length: 100 },
    ];
    // The H keeps its place 12 inside the bottom edge's middle; the length bar sits 20 along the edge from it.
    expect(constraintMarkAt(SQUARE, onEdge, { x: 50, y: 12 }, 8)).toBe(0);
    expect(constraintMarkAt(SQUARE, onEdge, { x: 50, y: 14 }, 8)).toBe(0);
    expect(constraintMarkAt(SQUARE, onEdge, { x: 70, y: 12 }, 8)).toBe(1);
    const onAnchor: PathConstraint[] = [{ kind: 'fixed', anchor: 0 }, { kind: 'coincident', anchors: [0, 1] }];
    const d = Math.SQRT1_2;
    expect(constraintMarkAt(SQUARE, onAnchor, { x: 11 * d, y: 11 * d }, 8)).toBe(0);
    // The ring turns a quarter round the anchor from the pin, 13 out.
    expect(constraintMarkAt(SQUARE, onAnchor, { x: -13 * d, y: 13 * d }, 8)).toBe(1);
  });

  it('sets a mark on the side of its segment the shape\'s fill takes, where the anchors\' centroid is in a notch', () => {
    const u = [[0, 0], [100, 0], [100, 100], [70, 100], [70, 30], [30, 30], [30, 100], [0, 100]].map(([x, y]) => ({ x, y }));
    const shape = polygonFromPoints(u) as PolygonPath;
    const filled = { contains: (p: { x: number; y: number }) => pathContainsPoint(shape, p.x, p.y) };
    const notchTop: PathConstraint[] = [{ kind: 'horizontal', segment: [4, 5] }];
    expect(constraintMarkAt(u, notchTop, { x: 50, y: 18 }, 8, filled)).toBe(0);
    expect(constraintMarkAt(u, notchTop, { x: 50, y: 42 }, 8, filled)).toBe(-1);
    // An open path, with no fill to test, still goes by the centroid.
    expect(constraintMarkAt(u, notchTop, { x: 50, y: 42 }, 8)).toBe(0);
  });

  it('keeps a later mark within a short segment, a row further in once the segment is full', () => {
    const edge = [{ x: 0, y: 0 }, { x: 30, y: 0 }, { x: 30, y: 100 }, { x: 0, y: 100 }];
    const marks: PathConstraint[] = [
      { kind: 'horizontal', segment: [0, 1] },
      { kind: 'length', segment: [0, 1], length: 30 },
      { kind: 'equalLength', segments: [[0, 1], [2, 3]] },
    ];
    const strokes = constraintMarkStrokes(edge, marks);
    const [letter, length] = strokes.map((s) => s!.flatMap(({ points }) => points));
    expect(middle(letter)).toEqual({ x: 15, y: 12 });
    expect(middle(length)).toEqual({ x: 15, y: 28 });
    // Ticks cross the edge itself, however little room it has.
    expect(middle(strokes[2]!.slice(0, 2).flatMap(({ points }) => points))).toEqual({ x: 15, y: 0 });
    marks.forEach((_, i) => expect(found(edge, marks, i), `mark ${i}`).toBe(true));
  });

  it('crosses a curved segment\'s own stroke with ticks, not the line between its ends', () => {
    // An arch over (0, 0) to (100, 0) reaching y = -90, and a straight base run back the other way.
    const path = new PathBuilder().moveTo(100, 0).lineTo(0, 0).curveTo(0, -120, 100, -120, 100, 0).close().build() as PolygonPath;
    const points = pathAnchorPoints(path);
    const segment = (a: number, b: number) => segmentBetween(path, a, b);
    const arch = segment(1, points.length === 2 ? 0 : 2)!;
    const equal: PathConstraint[] = [{ kind: 'equalLength', segments: [arch, [0, 1]] }];
    const [strokes] = constraintMarkStrokes(points, equal, { segment });
    const ticks = middle(strokes!.slice(0, 2).flatMap((s) => s.points));
    expect(ticks.x).toBeCloseTo(50, 1);
    expect(ticks.y).toBeCloseTo(-90, 0);
    expect(middle(strokes!.slice(2).flatMap((s) => s.points)).y).toBeCloseTo(0, 5);
    // A pair no segment joins is measured straight, and marked there.
    const [chord] = constraintMarkStrokes(points, equal);
    expect(middle(chord!.slice(0, 2).flatMap((s) => s.points)).y).toBeCloseTo(0, 5);
  });

  it('gives every mark on one anchor a place of its own', () => {
    const shape = polygonFromPoints(SQUARE) as PolygonPath;
    const filled = { contains: (p: { x: number; y: number }) => pathContainsPoint(shape, p.x, p.y) };
    const corner: PathConstraint[] = [
      { kind: 'fixed', anchor: 0 }, { kind: 'coincident', anchors: [0, 2] }, { kind: 'tangent', anchor: 0 },
      { kind: 'onPath', anchor: 0, segment: [1, 2] }, { kind: 'coincident', anchors: [0, 1] },
    ];
    const centers = constraintMarkStrokes(SQUARE, corner, filled).map((s) => middle(s!.flatMap(({ points }) => points)));
    expect(centers[0].x).toBeGreaterThan(0);
    expect(centers[0].y).toBeGreaterThan(0);
    centers.forEach((c, i) => centers.slice(i + 1).forEach((d) => expect(Math.hypot(c.x - d.x, c.y - d.y)).toBeGreaterThan(8)));
    corner.forEach((_, i) => expect(found(SQUARE, corner, i, filled), `mark ${i}`).toBe(true));
  });

  it('draws nothing for a constraint naming an anchor the path lacks', () => {
    expect(constraintGlyphs(SQUARE, [{ kind: 'fixed', anchor: 9 }], new Set(), STYLE)).toEqual([]);
  });
});
