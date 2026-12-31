/**
 * Stroke-aware picking.
 *
 * `shapeCoversPoint` used to be a pure fill test, so "what you can click"
 * and "what is drawn" agreed only for filled shapes. An outlined rect with
 * no fill answered `true` through its empty middle and `false` on the ink;
 * a bare line, having no area at all, was unpickable outright.
 */
import { describe, expect, it } from 'vitest';
import { shapeCoversPoint, findShapeInk, registerNodeShape, findNodeShape } from './NodeShape';
import { solid, solidStroke } from '@weasel-js/paint';
import { linePath } from '@weasel-js/geom';
import type { Node } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';
import { registerMarker } from '@weasel-js/stroke';

interface RectPose { x: number; y: number; width: number; height: number }

function pathNode(data: Record<string, unknown>): Node<unknown, string, RectPose> {
  return {
    id: asNodeId('n'),
    kind: 'mark',
    layer: 'main',
    pose: { x: 0, y: 0, width: 100, height: 100 },
    data: { path: { kind: 'rect', x: 0, y: 0, width: 100, height: 100 }, ...data },
  } as unknown as Node<unknown, string, RectPose>;
}

const POSE: RectPose = { x: 0, y: 0, width: 100, height: 100 };

/** {@link findShapeInk} without the stroke it reports, which the tests on `stroke` check. */
function reachOf(...args: Parameters<typeof findShapeInk>) {
  const ink = findShapeInk(...args);
  if (ink === null) return null;
  const { stroke: _stroke, ...reach } = ink;
  return reach;
}

describe('findShapeInk', () => {
  it('reports a filled path with no stroke', () => {
    expect(reachOf(pathNode({ fill: { paint: solid('#f00') } }), POSE))
      .toEqual({ filled: true, outset: 0, inset: 0 });
  });

  it('reports a stroke-only path as unfilled', () => {
    // Matches `paint`: no fill declared and a stroke present means the
    // painter emits no fill at all (the pencil case).
    expect(reachOf(pathNode({ stroke: solidStroke('#000', 2) }), POSE))
      .toEqual({ filled: false, outset: 1, inset: 1 });
  });

  it('treats fill: null as unfilled', () => {
    expect(reachOf(pathNode({ fill: null, stroke: solidStroke('#000', 3) }), POSE))
      .toEqual({ filled: false, outset: 1.5, inset: 1.5 });
  });

  it('treats stroke: null and zero width as unstroked', () => {
    expect(reachOf(pathNode({ fill: { paint: solid('#f00') }, stroke: null }), POSE))
      .toMatchObject({ outset: 0, inset: 0 });
    expect(reachOf(pathNode({ fill: { paint: solid('#f00') }, stroke: solidStroke('#000', 0) }), POSE))
      .toMatchObject({ outset: 0, inset: 0 });
  });

  it('reports no fill when neither fill nor stroke is declared', () => {
    expect(reachOf(pathNode({}), POSE)).toEqual({ filled: false, outset: 0, inset: 0 });
  });

  it('reports kit:shape as filled only when it declares a fill', () => {
    const star = (data: Record<string, unknown>) => ({
      id: asNodeId('s'), kind: 'mark', layer: 'main', pose: POSE,
      data: { shape: 'star', points: 5, stroke: solidStroke('#000', 6), ...data },
    } as unknown as Node<unknown, string, RectPose>);
    expect(reachOf(star({}), POSE)).toEqual({ filled: false, outset: 3, inset: 3 });
    expect(reachOf(star({ fill: { paint: solid('#f00') } }), POSE)).toEqual({ filled: true, outset: 3, inset: 3 });
    expect(reachOf(star({ fill: null }), POSE)).toEqual({ filled: false, outset: 3, inset: 3 });
  });
});

describe('shapeCoversPoint — filled shapes', () => {
  it('covers its interior', () => {
    expect(shapeCoversPoint(pathNode({ fill: { paint: solid('#f00') } }), POSE, 50, 50)).toBe(true);
  });

  it('does not cover well outside itself', () => {
    expect(shapeCoversPoint(pathNode({ fill: { paint: solid('#f00') } }), POSE, 200, 200)).toBe(false);
  });

  it('is grabbable just outside its edge once a tolerance is given', () => {
    const node = pathNode({ fill: { paint: solid('#f00') } });
    expect(shapeCoversPoint(node, POSE, 103, 50)).toBe(false);
    expect(shapeCoversPoint(node, POSE, 103, 50, { tolerance: 4 })).toBe(true);
    expect(shapeCoversPoint(node, POSE, 110, 50, { tolerance: 4 })).toBe(false);
  });
});

describe('shapeCoversPoint — unfilled shapes are grabbed by their outline', () => {
  const outlined = pathNode({ fill: null, stroke: solidStroke('#000', 2) });

  it('does NOT cover its empty interior', () => {
    // The bug: a fill test said yes here, so clicking the hole in an outlined
    // rect selected it and never fell through to whatever was underneath.
    expect(shapeCoversPoint(outlined, POSE, 50, 50)).toBe(false);
  });

  it('covers its outline', () => {
    // On the edge, within the stroke's half-width.
    expect(shapeCoversPoint(outlined, POSE, 0, 50)).toBe(true);
    expect(shapeCoversPoint(outlined, POSE, 100, 50)).toBe(true);
  });

  it('reaches half the stroke width past the edge', () => {
    // Stroke width 2 → half-width 1.
    expect(shapeCoversPoint(outlined, POSE, 100.5, 50)).toBe(true);
    expect(shapeCoversPoint(outlined, POSE, 102, 50)).toBe(false);
  });

  it('widens by the tolerance on top of the stroke', () => {
    expect(shapeCoversPoint(outlined, POSE, 104, 50, { tolerance: 4 })).toBe(true);
    expect(shapeCoversPoint(outlined, POSE, 106, 50, { tolerance: 4 })).toBe(false);
  });

  it('makes a hairline hittable, which its own width never could', () => {
    const hairline = pathNode({ fill: null, stroke: solidStroke('#000') });
    // Half a world unit of reach: two units off the edge and you've missed.
    expect(shapeCoversPoint(hairline, POSE, 52, 2)).toBe(false);
    expect(shapeCoversPoint(hairline, POSE, 52, 2, { tolerance: 4 })).toBe(true);
  });
});

describe('shapeCoversPoint — open paths', () => {
  const line = {
    id: asNodeId('l'),
    kind: 'mark',
    layer: 'main',
    pose: POSE,
    data: { path: linePath({ x: 0, y: 0 }, { x: 100, y: 100 }), stroke: solidStroke('#000', 2) },
  } as unknown as Node<unknown, string, RectPose>;

  it('covers points along the line', () => {
    expect(shapeCoversPoint(line, POSE, 50, 50)).toBe(true);
  });

  it('does not cover the empty half of its bounding box', () => {
    // A line has no area, so a fill test could never pick it at all — and the
    // pose rect would have picked this corner, which is nowhere near the ink.
    expect(shapeCoversPoint(line, POSE, 90, 10, { tolerance: 4 })).toBe(false);
  });

  it('covers near-misses within the tolerance', () => {
    expect(shapeCoversPoint(line, POSE, 52, 50, { tolerance: 4 })).toBe(true);
  });
});

describe('shapeCoversPoint — painters with no opinion', () => {
  it('answers true for a node whose painter has no silhouette', () => {
    // A silhouette of null is the "no opinion" case: the caller's AABB
    // pre-filter stays the answer, so a silhouette-less painter can never
    // make a node unpickable.
    const release = registerNodeShape({
      id: 'test:blank', matches: (n) => (n.data as { blank?: boolean }).blank === true,
      paint: () => [], silhouette: () => null,
    }, { priority: 'high' });
    const blank = {
      id: asNodeId('t'), kind: 'mark', layer: 'main', pose: POSE,
      data: { blank: true },
    } as unknown as Node<unknown, string, RectPose>;
    try {
      expect(findNodeShape(blank)?.id).toBe('test:blank');
      expect(shapeCoversPoint(blank, POSE, 50, 50)).toBe(true);
      expect(shapeCoversPoint(blank, POSE, 9999, 9999)).toBe(true);
    } finally {
      release();
    }
  });

  it('keeps a rect-fallback node grabbable across its whole box', () => {
    const opaque = {
      id: asNodeId('x'), kind: 'mark', layer: 'main', pose: POSE, data: { fill: { paint: solid('#f00') } },
    } as unknown as Node<unknown, string, RectPose>;
    expect(reachOf(opaque, POSE)).toEqual({ filled: true, outset: 0, inset: 0 });
    expect(shapeCoversPoint(opaque, POSE, 50, 50)).toBe(true);
    expect(shapeCoversPoint(opaque, POSE, 200, 200)).toBe(false);
  });
});

describe('findShapeInk — a Stroke object on the node', () => {
  const strokeNode = (stroke: unknown, extra: Record<string, unknown> = {}) =>
    pathNode({ fill: null, stroke, ...extra });

  it('takes the width off the stroke', () => {
    const n = strokeNode({ paint: { color: '#000' }, width: 10 });
    expect(reachOf(n, POSE)).toEqual({ filled: false, outset: 5, inset: 5 });
  });

  it('defaults a width-less Stroke to 1, as the renderer does', () => {
    expect(reachOf(strokeNode({ paint: { color: '#000' } }), POSE))
      .toEqual({ filled: false, outset: 0.5, inset: 0.5 });
  });

  it('gives an inner stroke no reach outside the outline, and an outer one none inside', () => {
    expect(reachOf(strokeNode({ paint: { color: '#000' }, width: 8, align: 'inner' }), POSE))
      .toEqual({ filled: false, outset: 0, inset: 8 });
    expect(reachOf(strokeNode({ paint: { color: '#000' }, width: 8, align: 'outer' }), POSE))
      .toEqual({ filled: false, outset: 8, inset: 0 });
  });

  // On screen, because that is where the renderer makes it exact: a world
  // reach would have to pick one scale, and under non-uniform zoom no single
  // one is right.
  it('reports a { px } width as a reach in screen pixels, at any scale', () => {
    const n = strokeNode({ paint: { color: '#000' }, width: { px: 8 } });
    const screen = { filled: false, outset: 0, inset: 0, outsetPx: 4, insetPx: 4 };
    expect(reachOf(n, POSE, { scale: 2 })).toEqual(screen);
    expect(reachOf(n, POSE)).toEqual(screen);
  });

  // Each head's reach is measured where it is built: on screen for a { px }
  // size, in world for a world size, whatever the line's own width is in.
  // The 4-by-4 head turned 45° reaches its corner, 2√2 size units out.
  describe('a head sized in other units than its line', () => {
    const bar = () => registerMarker({
      id: 'test-ink-bar',
      inset: 0,
      fill: { color: '#000' },
      path: ({ size }) => ({
        kind: 'polygon',
        commands: new Uint8Array([0, 1, 1, 1, 4]),
        coords: new Float32Array([-2 * size, -2 * size, 2 * size, -2 * size, 2 * size, 2 * size, -2 * size, 2 * size]),
        fillRule: 'nonzero',
      }),
    });

    it('reaches a { px } head on a world-width line in screen pixels', () => {
      const off = bar();
      const n = strokeNode({ paint: { color: '#000' }, width: 2, markerEnd: { key: 'test-ink-bar', size: { px: 5 } } });
      expect(reachOf(n, POSE, { scale: 2 })).toEqual({ filled: false, outset: 1, inset: 1, outsetPx: 10 * Math.SQRT2, insetPx: 0 });
      off();
    });

    it('reaches a world-sized head on a { px } line in world units', () => {
      const off = bar();
      const n = strokeNode({ paint: { color: '#000' }, width: { px: 8 }, markerEnd: { key: 'test-ink-bar', size: 3 } });
      expect(reachOf(n, POSE, { scale: 2 })).toEqual({ filled: false, outset: 6 * Math.SQRT2, inset: 0, outsetPx: 4, insetPx: 4 });
      off();
    });
  });

  it("passes a consumer painter's per-side ink straight through", () => {
    // `NodeInk` is the only shape a painter may return, so nothing is
    // normalized on the way out: asymmetric reach survives verbatim.
    const dispose = registerNodeShape(
      {
        id: 'test:custom-ink',
        matches: (n) => (n.data as { custom?: boolean } | null)?.custom === true,
        paint: () => [],
        silhouette: () => ({ kind: 'rect', x: 0, y: 0, width: 100, height: 100 }),
        ink: () => ({ filled: false, outset: 6, inset: 1 }),
      },
      { priority: 'high' },
    );
    try {
      expect(reachOf(pathNode({ custom: true }), POSE))
        .toEqual({ filled: false, outset: 6, inset: 1 });
    } finally {
      dispose();
    }
  });
});

describe('shapeCoversPoint — align decides which side is grabbable', () => {
  it('does not reach outside an inner stroke, and does reach well inside it', () => {
    const inner = pathNode({
      fill: null,
      stroke: { paint: { color: '#000' }, width: 8, align: 'inner' },
    });
    expect(shapeCoversPoint(inner, POSE, 102, 50)).toBe(false);
    expect(shapeCoversPoint(inner, POSE, 96, 50)).toBe(true);
  });

  it('does the opposite for an outer stroke', () => {
    const outer = pathNode({
      fill: null,
      stroke: { paint: { color: '#000' }, width: 8, align: 'outer' },
    });
    expect(shapeCoversPoint(outer, POSE, 106, 50)).toBe(true);
    expect(shapeCoversPoint(outer, POSE, 94, 50)).toBe(false);
  });
});

/**
 * A `Stroke` whose `paint` is missing.
 *
 * The type requires it, so nothing should ever build one — but a document is
 * data, and a stroke assembled field-by-field (a width written onto a node
 * that had no stroke) arrives here with no paint. It used to throw out of
 * `paintToLocalUnits`, and because the throw escapes the painter it takes the
 * whole frame with it: every other node and the document page vanish, and the
 * canvas stays stale until something unrelated asks for a redraw. One
 * malformed node must not be able to blank the document.
 */
describe('a stroke with no paint', () => {
  const paintless = { width: 2 } as unknown as ReturnType<typeof solidStroke>;

  it('emits no stroke — a stroke with no paint has nothing to draw', () => {
    const node = pathNode({ fill: { paint: solid('#f00') }, stroke: paintless });
    const [cmd] = findNodeShape(node)!.paint(node, POSE);
    expect(cmd).not.toHaveProperty('stroke');
  });

  it('reaches no further than an unstroked node for picking', () => {
    // `ink` and `paint` have to agree, or a node is grabbable across a width
    // it does not draw.
    expect(reachOf(pathNode({ fill: { paint: solid('#f00') }, stroke: paintless }), POSE))
      .toEqual({ filled: true, outset: 0, inset: 0 });
  });
});

describe('findShapeInk — the stroke drawn along the silhouette', () => {
  it('reports the resolved stroke of a path or shape node', () => {
    const stroke = solidStroke('#000', 4);
    expect(findShapeInk(pathNode({ stroke }), POSE)?.stroke).toMatchObject({ width: 4 });
    expect(findShapeInk(pathNode({}), POSE)).not.toHaveProperty('stroke');
  });
});

describe('shapeCoversPoint — screen slop under non-uniform zoom', () => {
  // A 2-wide stroke reaches 1 world unit past the outline; at 4:1 a 4px slop
  // is 1 more unit across x and 4 more down y.
  const node = pathNode({ stroke: solidStroke('#000', 2) });
  const tolerance = { px: 4, scale: { x: 4, y: 1 } };

  it('grows the ink by the slop measured on screen', () => {
    expect(shapeCoversPoint(node, POSE, 101.9, 50, { tolerance })).toBe(true);
    expect(shapeCoversPoint(node, POSE, 102.1, 50, { tolerance })).toBe(false);
    expect(shapeCoversPoint(node, POSE, 50, 104.9, { tolerance })).toBe(true);
    expect(shapeCoversPoint(node, POSE, 50, 105.1, { tolerance })).toBe(false);
  });
});

describe('shapeCoversPoint — a { px } stroke under non-uniform zoom', () => {
  // An 8px stroke reaches 4px past the outline and a 4px slop 4px more: 8px on
  // screen, which at 4:1 is 2 world units across x and 8 down y. Through the
  // mean scale of 2 the stroke alone was 2 world units either way.
  const node = pathNode({ stroke: { paint: { color: '#000' }, width: { px: 8 } } });
  const tolerance = { px: 4, scale: { x: 4, y: 1 } };

  it('measures the stroke on screen along with the slop', () => {
    const at = (x: number, y: number) => shapeCoversPoint(node, POSE, x, y, { tolerance, scale: 2 });
    expect(at(101.9, 50)).toBe(true);
    expect(at(102.1, 50)).toBe(false);
    expect(at(50, 107.9)).toBe(true);
    expect(at(50, 108.1)).toBe(false);
  });

  it('reads the screen reach at the given scale under a world slop', () => {
    // Half of 8px at scale 2 is 2 world units, and the slop 1 more.
    const at = (x: number) => shapeCoversPoint(node, POSE, x, 50, { tolerance: 1, scale: 2 });
    expect(at(102.9)).toBe(true);
    expect(at(103.1)).toBe(false);
  });
});

describe('shapeCoversPoint: a blank mark', () => {
  const NONE = { fill: null, stroke: null };
  const near = { tolerance: 4 };
  const mark = (data: Record<string, unknown>) => ({ ...pathNode({}), data }) as Node<unknown, string, RectPose>;

  it('is not picked within the tolerance of an outline it does not draw', () => {
    for (const blank of [
      mark({ shape: 'ellipse', ...NONE }), pathNode(NONE), pathNode({ fill: null, stroke: solidStroke('#000', 0) }),
      pathNode({ fill: null, stroke: { ...solidStroke('#000', 0), trim: { end: 0.9 } } }),
    ]) expect(shapeCoversPoint(blank, POSE, 1, 50, near)).toBe(false);
  });

  it('keeps the tolerance around a hairline, and a blank fallback rect grabbable', () => {
    expect(shapeCoversPoint(pathNode({ fill: null, stroke: { ...solidStroke('#000', 1), width: { px: 0.1 } } }), POSE, 3, 50, near)).toBe(true);
    expect(shapeCoversPoint(mark(NONE), POSE, 50, 50, near)).toBe(true);
    expect(shapeCoversPoint(mark(NONE), POSE, -3, 50, near)).toBe(true);
  });

  it('lets the pick reach a visible mark behind it', () => {
    const behind = pathNode({ fill: { paint: solid('#f00') } });
    const topmost = [mark({ shape: 'ellipse', ...NONE }), behind].find((n) => shapeCoversPoint(n, POSE, 1, 50, near));
    expect(topmost).toBe(behind);
  });
});

it('uses the resolved derived path when asking a painter whether its interior is filled', () => {
  const unregister = registerNodeShape({
    id: 'derived-fill',
    matches: () => true,
    paint: () => [],
    silhouette: (_node, _pose, ctx) => ctx?.derivedPath ?? null,
    ink: (_node, _pose, ctx) => ({ filled: ctx?.derivedPath != null, outset: 0, inset: 0 }),
  }, { priority: 'high' });
  try {
    expect(shapeCoversPoint(pathNode({}), POSE, 50, 50, {
      derivedPath: { kind: 'rect', x: 0, y: 0, width: 100, height: 100 },
    })).toBe(true);
  } finally {
    unregister();
  }
});
