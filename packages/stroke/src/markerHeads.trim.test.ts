import { describe, it, expect } from 'vitest';
import {
  type PolygonPath, pathFromD, polygonFromPoints, polylineFromPoints,
} from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { markerHeads, markerPlacements, type MarkerHead } from './markerHeads';
import { registerMarker } from './strokeMarkers';
import { tessellateStroke } from './tessellate/stroke';
import { strokeInsets } from './markerInset';

const INK = { kind: 'solid', color: '#000' } as const;
const LINE = polylineFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }]);

/** An arrow's tip, at its anchor, and the direction from its back to the tip. */
function tip(head: MarkerHead): { x: number; y: number; angle: number } {
  const c = head.path.coords;
  const bx = (c[2] + c[4]) / 2, by = (c[3] + c[5]) / 2;
  return { x: c[0], y: c[1], angle: Math.atan2(c[1] - by, c[0] - bx) };
}

/**
 * Whether the ribbon's butt end at `head` is square across the head's axis and
 * centered on its back: the ribbon vertices farthest along the axis lie on the
 * back's line across it, either side of the back's middle.
 */
function shaftEntersBack(head: MarkerHead, ribbon: ArrayLike<number>): boolean {
  const c = head.path.coords;
  const bx = (c[2] + c[4]) / 2, by = (c[3] + c[5]) / 2;
  const len = Math.hypot(c[0] - bx, c[1] - by);
  const ux = (c[0] - bx) / len, uy = (c[1] - by) / len;
  // Only the ribbon near this head: within a head's length of its back.
  const near: number[] = [];
  for (let i = 0; i < ribbon.length / 2; i++) {
    if (Math.hypot(ribbon[i * 2] - bx, ribbon[i * 2 + 1] - by) < len) near.push(i);
  }
  const along = (i: number) => (ribbon[i * 2] - bx) * ux + (ribbon[i * 2 + 1] - by) * uy;
  const far = Math.max(...near.map(along));
  const end = near.filter((i) => along(i) > far - 1e-3);
  if (end.length < 2 || Math.abs(far) > 1e-3) return false;
  const mx = end.reduce((sum, i) => sum + ribbon[i * 2], 0) / end.length;
  const my = end.reduce((sum, i) => sum + ribbon[i * 2 + 1], 0) / end.length;
  return Math.hypot(mx - bx, my - by) < 1e-3;
}

/** The ribbon's insets for `stroke`'s heads, as the renderer passes them. */
function insetsOf(stroke: Stroke, width: number): { startInset: number; endInset: number } {
  const { start, end } = strokeInsets(stroke, width);
  return { startInset: start, endInset: end };
}

/** A dot's center. */
function center(head: MarkerHead): [number, number] {
  const c = head.path.coords;
  let x = 0, y = 0;
  for (let i = 0; i < c.length; i += 2) { x += c[i]; y += c[i + 1]; }
  return [x / (c.length / 2), y / (c.length / 2)];
}

describe('markerHeads under a trim', () => {
  it('end head rides the window front', () => {
    const heads = markerHeads(LINE, { paint: INK, width: 2, markerEnd: 'arrow', trim: { end: 0.5 } }, 2, undefined);
    expect(heads).toHaveLength(1);
    const t = tip(heads[0]);
    expect(t.x).toBeCloseTo(50, 4);
    expect(t.y).toBeCloseTo(0, 4);
    expect(t.angle).toBeCloseTo(0, 4);
  });

  it('mid markers appear only inside the span', () => {
    const path = polylineFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 20, y: 0 }, { x: 30, y: 0 }]);
    const stroke: Stroke = { paint: INK, width: 1, markerMid: 'dot', trim: { end: { anchor: 2 } } };
    const heads = markerHeads(path, stroke, 1, undefined);
    expect(heads).toHaveLength(1);
    expect(center(heads[0])[0]).toBeCloseTo(10, 4);
  });

  it('closed subpath cut gets no start/end head', () => {
    const square = polygonFromPoints([{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }, { x: 0, y: 10 }]);
    const stroke: Stroke = { paint: INK, width: 1, markerStart: 'arrow', markerEnd: 'arrow', trim: { end: 0.5 } };
    expect(markerHeads(square, stroke, 1, undefined)).toEqual([]);
  });

  it('draws no head for an empty window', () => {
    const stroke: Stroke = { paint: INK, width: 2, markerEnd: 'arrow', trim: { start: 0.6, end: 0.4 } };
    expect(markerHeads(LINE, stroke, 2, undefined)).toEqual([]);
  });

  it('head meets the ribbon on a cornered path', () => {
    const cornered = {
      ...polylineFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]),
      corners: [null, { shape: 'round', radius: 20 }, null],
    } as PolygonPath;
    const stroke: Stroke = { paint: INK, width: 2, cap: 'butt', markerEnd: 'arrow', trim: { end: { anchor: 1 } } };
    const heads = markerHeads(cornered, stroke, 2, undefined);
    expect(heads).toHaveLength(1);
    expect(shaftEntersBack(heads[0], tessellateStroke(cornered, stroke, insetsOf(stroke, 2)).vertices)).toBe(true);
  });

  it('a curving shaft enters the back of the head along its own direction', () => {
    const arc = pathFromD('M0 0 C40 -60 100 -60 120 0');
    const stroke: Stroke = { paint: INK, width: 4, cap: 'butt', markerEnd: 'arrow', markerStart: 'arrow', trim: { end: 0.8 } };
    const heads = markerHeads(arc, stroke, 4, undefined);
    expect(heads).toHaveLength(2);
    const ribbon = tessellateStroke(arc, stroke, insetsOf(stroke, 4)).vertices;
    for (const head of heads) expect(shaftEntersBack(head, ribbon)).toBe(true);
  });
});

describe('seated heads whose insets meet', () => {
  // A head whose inset is its size: `size` 8 stops the line 8 short.
  const unitInset = () => registerMarker({
    id: 'app-unit-inset', inset: 1,
    path: ({ size }) => polygonFromPoints([{ x: 0, y: 0 }, { x: -size, y: size / 2 }, { x: -size, y: -size / 2 }]),
  });
  const ELBOW = pathFromD('M0 0 L6 0 L6 6');
  const sites = (stroke: Stroke, spaces = {}) => Object.fromEntries(
    markerPlacements(ELBOW, stroke, 1, undefined, spaces).map((at) => [at.role, { x: at.x, y: at.y, angle: at.angle }]),
  );

  it('sits both heads on the line\'s ends when the two insets eat it together', () => {
    const dispose = unitInset();
    try {
      const got = sites({ paint: INK, width: 1, markerStart: { key: 'app-unit-inset', size: 8 }, markerEnd: { key: 'app-unit-inset', size: 8 } });
      expect(got.start.x).toBeCloseTo(0, 9);
      expect(got.start.y).toBeCloseTo(0, 9);
      expect(Math.abs(got.start.angle)).toBeCloseTo(Math.PI, 9);
      expect(got.end.x).toBeCloseTo(6, 9);
      expect(got.end.y).toBeCloseTo(6, 9);
      expect(got.end.angle).toBeCloseTo(Math.PI / 2, 9);
    } finally {
      dispose();
    }
  });

  it('seats each head on its end of the shared cut on a line long enough', () => {
    const dispose = unitInset();
    try {
      const stroke: Stroke = { paint: INK, width: 1, markerStart: { key: 'app-unit-inset', size: 2 }, markerEnd: { key: 'app-unit-inset', size: 4 } };
      const got = sites(stroke);
      // The end's cut is 4 back, at (6, 2), and the head 4 on from it along the shaft.
      expect(got.end.x).toBeCloseTo(6, 9);
      expect(got.end.y).toBeCloseTo(6, 9);
      expect(got.start.x).toBeCloseTo(0, 9);
    } finally {
      dispose();
    }
  });

  it('measures a world head\'s and a { px } head\'s insets each in its own space', () => {
    const dispose = unitInset();
    try {
      // x doubles on screen and y halves: the elbow is 12 + 3 long there.
      const stretch = { metric: { p: 2, q: 0, r: 0.5 }, pxPerUnit: 1 };
      const stroke: Stroke = {
        paint: INK, width: 1,
        markerStart: { key: 'app-unit-inset', size: 10 }, markerEnd: { key: 'app-unit-inset', size: { px: 4 } },
      };
      // The start cuts to x = 10 in world; the end, 4 on screen, to x = 5.5: the cuts cross.
      const got = sites(stroke, { end: stretch });
      expect(got.end.x).toBeCloseTo(12, 9);
      expect(got.end.y).toBeCloseTo(3, 9);
      expect(got.end.angle).toBeCloseTo(Math.PI / 2, 9);
      expect(got.start.x).toBeCloseTo(0, 9);
    } finally {
      dispose();
    }
  });
});

describe('mid heads on cut corners', () => {
  const mids = (path: PolygonPath) => markerPlacements(path, { paint: INK, width: 2, markerMid: 'dot' }, 2, 0.01)
    .filter((at) => at.role === 'mid');

  it('puts one head on a rounded vertex, halfway along its cut, on the bisector', () => {
    const elbow = {
      ...polylineFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }]),
      corners: [null, { shape: 'round', radius: 20 }, null],
    } as PolygonPath;
    const got = mids(elbow);
    expect(got).toHaveLength(1);
    // The quarter circle about (80, 20), halfway round.
    expect(got[0].x).toBeCloseTo(80 + 20 * Math.SQRT1_2, 1);
    expect(got[0].y).toBeCloseTo(20 - 20 * Math.SQRT1_2, 1);
    expect(got[0].angle).toBeCloseTo(Math.PI / 4, 6);
  });

  it('gives a closed contour one head per authored vertex but its first, its first corner cut across the seam', () => {
    const square = {
      ...polygonFromPoints([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 100 }, { x: 0, y: 100 }]),
      corners: Array(4).fill({ shape: 'round', radius: 10 }),
    } as PolygonPath;
    const got = mids(square);
    expect(got).toHaveLength(3);
    const d = 10 - 10 * Math.SQRT1_2;
    expect(got.map((at) => [at.x, at.y])).toEqual([
      [expect.closeTo(100 - d, 1), expect.closeTo(d, 1)],
      [expect.closeTo(100 - d, 1), expect.closeTo(100 - d, 1)],
      [expect.closeTo(d, 1), expect.closeTo(100 - d, 1)],
    ]);
  });
});

describe('a seated head held at a fixed angle', () => {
  // Tip at the anchor, rear base one size unit back, inset one, always pointing along +x.
  const fixedTip = () => registerMarker({
    id: 'app-fixed-tip', inset: 1, orient: 0,
    path: ({ size }) => polygonFromPoints([{ x: 0, y: 0 }, { x: -size, y: size / 2 }, { x: -size, y: -size / 2 }]),
  });

  it('keeps its back on the shaft\'s cut and turns about it, at either end', () => {
    const dispose = fixedTip();
    try {
      // Upward on screen (y down): the shaft stops 2 short of each end.
      const UP = pathFromD('M0 20 L0 0');
      const stroke: Stroke = { paint: INK, width: 1, markerStart: { key: 'app-fixed-tip', size: 2 }, markerEnd: { key: 'app-fixed-tip', size: 2 } };
      const heads = markerHeads(UP, stroke, 1, undefined);
      expect(heads).toHaveLength(2);
      for (const [head, cutY] of [[heads[0]!, 18], [heads[1]!, 2]] as const) {
        const c = head.path.coords;
        // The rear base's midpoint is on the cut, and the head points along +x from there.
        expect((c[2] + c[4]) / 2).toBeCloseTo(0, 9);
        expect((c[3] + c[5]) / 2).toBeCloseTo(cutY, 9);
        expect(tip(head).angle).toBeCloseTo(0, 9);
        expect(c[0]).toBeCloseTo(2, 9);
        expect(c[1]).toBeCloseTo(cutY, 9);
      }
    } finally {
      dispose();
    }
  });
});
