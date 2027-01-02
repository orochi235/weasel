import { describe, it, expect } from 'vitest';
import { boundsOfPath, ellipsePath, PathBuilder, pathFromD, transformPath, translatePath } from '@weasel-js/geom';
import { poseOutlineDrawnBounds, strokedBounds, strokedPathBounds, strokedPoseBox, strokedPosePathBounds } from './strokedBounds';

const LINE = new PathBuilder().moveTo(0, 0).lineTo(100, 0).build();
const PAINT = { color: '#000' };
/** An arrowhead in a paint of its own, so it draws on a stroke with none. */
const RED_ARROW = { key: 'test-red-arrow', drawing: { d: 'M0 0 L-3 1.5 L-3 -1.5 Z', fill: { color: '#f00' } } };

describe('strokedBounds at a view scale', () => {
  it('sizes a { px } marker at the scale', () => {
    const b = strokedBounds(LINE, { paint: PAINT, width: 1, markerEnd: { key: 'arrow', size: { px: 4 } } }, 2);
    // 2 world units per marker unit: the arrow reaches 3 to either side.
    expect(b).toMatchObject({ y: -3, height: 6 });
  });
});

describe('strokedBounds of a path near float32 limits', () => {
  const s = 1e30;
  const huge = new PathBuilder().moveTo(-3 * s, s).curveTo(4 * s, -2 * s, -s, 5 * s, 2 * s, 2 * s).quadTo(6 * s, -4 * s, -5 * s, -s).build();

  it('holds the whole curve, flattened no finer than its coordinates are stored', () => {
    const b = strokedBounds(huge, { paint: PAINT, width: 1 }, 1)!;
    const curve = boundsOfPath(huge);
    expect(b.x).toBeLessThanOrEqual(curve.x);
    expect(b.y).toBeLessThanOrEqual(curve.y);
    expect(b.x + b.width).toBeGreaterThanOrEqual(curve.x + curve.width);
    expect(b.y + b.height).toBeGreaterThanOrEqual(curve.y + curve.height);
    // Grown by no more than a hair of the path's size for the coarser flattening.
    expect(b.width).toBeLessThan(curve.width * (1 + 2 ** -12));
  });
});

describe('strokedPoseBox', () => {
  it('measures again when the stroke it is handed changes, with the node unchanged', () => {
    const node = { data: { stroke: 'inherit' } };
    const pose = { x: 0, y: 0, width: 100, height: 100 };
    const pathAt = () => LINE;
    const thin = strokedPoseBox(node, pose, { paint: PAINT, width: 2 }, undefined, pathAt);
    const wide = strokedPoseBox(node, pose, { paint: PAINT, width: 20 }, undefined, pathAt);
    expect(wide.y).toBeLessThan(thin.y);
  });
});

describe('strokedBounds of a stroke that draws no line', () => {

  it('holds only the heads of a stroke with no paint', () => {
    const b = strokedBounds(LINE, { width: 20, markerEnd: { ...RED_ARROW, size: 4 } }, 1)!;
    const painted = strokedBounds(LINE, { paint: PAINT, width: 20, markerEnd: { key: 'arrow', size: 4 } }, 1)!;
    expect(b.x).toBeGreaterThan(50);
    expect(b.height).toBeLessThan(painted.height);
  });
});

describe('strokedBounds of a path far from the origin', () => {
  it('stays within the view tolerance of the stroke', () => {
    const x = 1e5;
    const ring = new PathBuilder().moveTo(x, 0).lineTo(x + 100, 0).lineTo(x + 100, 100).lineTo(x, 100).close().build();
    const b = strokedBounds(ring, { paint: PAINT, width: 2 }, 10)!;
    expect(b.x).toBeGreaterThan(x - 1 - 0.1);
    expect(b.x + b.width).toBeLessThan(x + 101 + 0.1);
  });
});

describe('strokedPosePathBounds', () => {
  const stroke = { width: 6, join: 'round', cap: 'round', markerEnd: RED_ARROW } as const;
  const path = pathFromD('M 0 0 C 10 30 20 -30 30 0 L 60 10');

  it('moves the box with a moved path, and measures a reshaped one again', () => {
    const node = { data: {} };
    strokedPosePathBounds(node, path, stroke, 1);
    const moved = transformPath(path, [1, 0, 0, 1, 40, -15]);
    const carried = strokedPosePathBounds(node, moved, stroke, 1)!;
    const measured = strokedPathBounds({ ...moved }, stroke, 1)!;
    for (const k of ['x', 'y', 'width', 'height'] as const) expect(carried[k]).toBeCloseTo(measured[k], 4);
    const reshaped = pathFromD('M 0 0 C 10 30 20 -30 30 0 L 60 50');
    expect(strokedPosePathBounds(node, reshaped, stroke, 1)).toEqual(strokedPathBounds(reshaped, stroke, 1));
  });
});

it('includes a marker placed at the authored trim endpoint', () => {
  const path = pathFromD('M 0 50 L 50 0 L 100 50');
  const box = strokedPosePathBounds({}, path, {
    paint: PAINT, width: 2, markerEnd: { key: 'dot', size: 10 }, trim: { start: 0, end: 0.5 },
  }, 1);
  expect(box?.y).toBeLessThan(-5);
});

describe('strokedBounds of an outer stroke', () => {
  const rect = { kind: 'rect', x: 0, y: 0, width: 100, height: 100 } as const;
  const outer = { paint: PAINT, width: 20, align: 'outer', cap: 'butt' } as const;

  it('starts a rect\'s first dash where the shifted rect does', () => {
    const b = strokedBounds(rect, { ...outer, dash: [10, 1000] }, 1)!;
    // The rect the renderer strokes runs from (-10, -10), 20 wide about its edge.
    expect(b).toMatchObject({ x: -10, y: -20, width: 10, height: 20 });
  });

  it('measures the doubled ribbon where a turned screen map keeps the rect from shifting', () => {
    const px = (width: number, align: 'outer' | 'center') =>
      strokedBounds(rect, { ...outer, align, width: { px: width }, dash: [10, 1000] }, 1, [1, 0, 0.5, 1]);
    expect(px(20, 'outer')).toEqual(px(40, 'center'));
  });

  it('doubles per-vertex widths, which no one shift lands', () => {
    const b = strokedBounds(rect, { ...outer, vertexWidths: [20, 20, 20, 20] }, 1)!;
    expect(b.x).toBeCloseTo(-20, 4);
    expect(b.width).toBeCloseTo(140, 4);
  });
});

describe('poseOutlineDrawnBounds under a broad nib', () => {
  const pose = { x: 0, y: 0, width: 100, height: 60 };
  const rectAt = (p: typeof pose) => ({ kind: 'rect' as const, ...p });
  const nibbed = (angle: number) => ({ paint: PAINT, width: 20, join: 'bevel', nib: { angle, ratio: 0.1 } }) as const;
  const past = (b: { x: number; y: number }) => ({ x: -b.x, y: -b.y });

  it('reaches past each side of a rect as far as the nib is wide across it', () => {
    const flat = past(poseOutlineDrawnBounds({ data: {} }, pose, nibbed(0), undefined, 'rect', rectAt));
    expect(flat.x).toBeCloseTo(10, 3);
    expect(flat.y).toBeCloseTo(1, 3);
    const turned = past(poseOutlineDrawnBounds({ data: {} }, pose, nibbed(Math.PI / 4), undefined, 'rect', rectAt));
    expect(turned.x).toBeCloseTo(turned.y, 3);
    expect(turned.x).toBeLessThan(10);
  });

  it('measures an ellipse from its ribbon', () => {
    const b = past(poseOutlineDrawnBounds({ data: {} }, pose, nibbed(0), undefined, 'ellipse', (p) => ellipsePath(p)));
    expect(b.x).toBeCloseTo(10, 0);
    expect(b.y).toBeLessThan(3);
  });
});

it('keeps a dashed rectangle inside its pose on edges without ink', () => {
  const pose = { x: 0, y: 0, width: 100, height: 100 };
  const box = poseOutlineDrawnBounds({}, pose, { paint: PAINT, width: 10, cap: 'butt', dash: [10, 300] },
    undefined, 'rect', (b) => ({ kind: 'rect', ...b }));
  expect(box.x + box.width).toBe(100);
  expect(box.y + box.height).toBe(100);
});

it('uses the snapped pixel width with or without a screen map', () => {
  const pose = { x: 0, y: 0, width: 100, height: 100 };
  const ctxs = [{ scale: 1.05 }, { scale: 1.05, screen: [1.05, 0, 0, 1.05] as const }];
  for (const ctx of ctxs) {
    const box = poseOutlineDrawnBounds({}, pose, { paint: PAINT, width: { px: 1 } }, ctx, 'rect',
      (b) => ({ kind: 'rect', ...b }));
    expect(box.x).toBeCloseTo(-0.5);
    expect(box.y).toBeCloseTo(-0.5);
  }
});

it.each([
  ['round', 'center', [20, 20, 20, 20]],
  ['square', 'center', [20, 20, 20, 20]],
  ['round', 'outer', [{ left: 0, right: 20 }, 2, { left: 10, right: 0 }, 4]],
] as const)('bounds a %s cap with %s alignment under unequal screen scaling', (cap, align, widths) => {
  const pose = { x: 0, y: 0, width: 100, height: 100 };
  const path = { kind: 'rect', ...pose } as const;
  const stroke = { paint: PAINT, width: { px: 2 }, vertexWidths: [...widths], align,
    join: 'bevel' as const, cap, trim: { end: 0.125 } };
  const screen = [0.25, 0, 0, 1] as const;
  const ink = strokedBounds(path, stroke, 1, screen)!;
  const box = poseOutlineDrawnBounds({}, pose, stroke, { scale: 1, screen }, 'rect', () => path);
  expect(box.x).toBeLessThanOrEqual(ink.x);
  expect(box.y).toBeLessThanOrEqual(ink.y);
});

it('holds a marker when trim moves it around a bend and past the original box', () => {
  const path = pathFromD('M0 0 L100 0 L100 100');
  const stroke = {
    paint: PAINT, width: 1,
    markerEnd: { key: 'test-long-head', size: 1, drawing: { d: 'M0 0 L-30 1 L-30 -1 Z' } },
  };
  const animated = strokedBounds(path, { ...stroke, trim: { end: 0.05 } }, 1)!;
  expect(animated.x).toBeCloseTo(-20);
  expect(strokedPosePathBounds({}, path, stroke, 1)!.x).toBeLessThanOrEqual(animated.x);
});

it.each([LINE, { ...pathFromD('M0 0 Q50 30 100 0'), origin: { x: 10, y: 20 } }] as const)(
  'keeps stroke bounds the same size when translating a path',
  (path) => {
    const stroke = { paint: PAINT, width: 1, cap: 'butt' } as const;
    const dx = 100000;
    const moved = translatePath(path, dx, 0);
    const original = strokedBounds(path, stroke, 100)!;
    const measured = strokedBounds(moved, stroke, 100)!;
    expect(measured.x - dx).toBeCloseTo(original.x, 4);
    expect(measured.y).toBeCloseTo(original.y, 4);
    expect(measured.width).toBeCloseTo(original.width, 4);
    expect(measured.height).toBeCloseTo(original.height, 4);
    const node = {};
    strokedPosePathBounds(node, path, stroke, 100);
    const cached = strokedPosePathBounds(node, moved, stroke, 100)!;
    const fresh = strokedPosePathBounds({}, moved, stroke, 100)!;
    for (const key of ['x', 'y', 'width', 'height'] as const) expect(fresh[key]).toBeCloseTo(cached[key], 4);
  },
);

it.each([
  { kind: 'rect', x: 0, y: 0, width: 100, height: 100 } as const,
  ellipsePath({ x: 0, y: 0, width: 50, height: 30 }),
  pathFromD('M0 0 L100 0 L100 100 Z'),
])('omits start and end marker envelopes from closed contours', (path) => {
  const stroke = { paint: PAINT, width: 2 };
  const markerEnd = { key: 'dot', size: 100 } as const;
  const plain = strokedPosePathBounds({}, path, stroke, 1);
  expect(strokedPosePathBounds({}, path, { ...stroke, markerEnd }, 1)).toEqual(plain);
  expect(strokedPosePathBounds({}, path, { ...stroke, markerEnd, trim: { end: 0.5 } }, 1)).toEqual(plain);
});

it('pads the open contour only when a path has both open and closed contours', () => {
  const path = pathFromD('M0 0 L100 0 L100 100 Z M300 0 L350 0');
  const box = strokedPosePathBounds({}, path, { paint: PAINT, width: 2, markerEnd: { key: 'dot', size: 50 } }, 1)!;
  expect(box.x).toBeGreaterThan(-10);
  expect(box.x + box.width).toBeGreaterThan(350);
});
