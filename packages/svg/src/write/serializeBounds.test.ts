import { describe, expect, it } from 'vitest';
import { ellipsePath, PathBuilder, transformPath, withCorner } from '@weasel-js/geom';
import { writesOutlineOn } from '../stroke/outlinedStroke';
import { svgBoundsOf } from './serializeBounds';
import { serializeSvg } from './serialize';
import type { SvgPathNode, SvgStroke, SvgTextNode } from '../types';

const INK = { kind: 'solid', color: '#000000' } as const;
const RECT = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).lineTo(0, 10).close().build();
const LINE = new PathBuilder().moveTo(0, 0).lineTo(100, 0).build();

function pathNode(path: SvgPathNode['path'], stroke: SvgStroke): SvgPathNode {
  return { kind: 'path', path, fill: { kind: 'none' }, stroke };
}

describe('svgBoundsOf boxes the ink', () => {
  it('takes in the outer half of a stroke at the origin', () => {
    expect(svgBoundsOf([pathNode(RECT, { paint: INK, width: 4, join: 'round' })]))
      .toEqual({ x: -2, y: -2, width: 14, height: 14 });
  });

  it('takes in the whole of an outer stroke, and none of an inner one', () => {
    expect(svgBoundsOf([pathNode(RECT, { paint: INK, width: 2, join: 'round', align: 'outer' })]))
      .toEqual({ x: -2, y: -2, width: 14, height: 14 });
    expect(svgBoundsOf([pathNode(RECT, { paint: INK, width: 2, align: 'inner' })]))
      .toEqual({ x: 0, y: 0, width: 10, height: 10 });
  });

  it('takes in a marker head past the path', () => {
    const b = svgBoundsOf([pathNode(LINE, { paint: INK, width: 1, markerEnd: { key: 'arrow', size: 4 } })]);
    expect(b.y).toBeLessThan(-1);
    expect(b.y + b.height).toBeGreaterThan(1);
  });

  it('leaves out an unpainted line but keeps a marker head with a paint of its own', () => {
    expect(svgBoundsOf([pathNode(RECT, { paint: { kind: 'none' }, width: 4 })]))
      .toEqual({ x: 0, y: 0, width: 10, height: 10 });
    const markerEnd = { key: 'test-red-arrow', size: 4, drawing: { d: 'M0 0 L-3 1.5 L-3 -1.5 Z', fill: { color: '#f00' } } };
    const b = svgBoundsOf([pathNode(LINE, { paint: { kind: 'none' }, width: 1, markerEnd })]);
    expect(b.y).toBeLessThan(-1);
    expect(b.y + b.height).toBeGreaterThan(1);
  });

  it('leaves out a marker head written in the paint its line lacks', () => {
    expect(svgBoundsOf([pathNode(LINE, { paint: { kind: 'none' }, width: 1, markerEnd: { key: 'arrow', size: 4 } })]))
      .toEqual({ x: 0, y: 0, width: 100, height: 0 });
  });

  it('rotates the ink about the geometry center', () => {
    const node = { ...pathNode(RECT, { paint: INK, width: 4, join: 'round' }), frame: undefined, rotation: Math.PI / 2 };
    const b = svgBoundsOf([node]);
    expect(b.x).toBeCloseTo(-2);
    expect(b.y).toBeCloseTo(-2);
    expect(b.width).toBeCloseTo(14);
  });
});

const viewBoxOf = (svg: string): number[] => /viewBox="([^"]+)"/.exec(svg)![1].split(' ').map(Number);

describe('serializeSvg frames what it writes', () => {
  it('frames a trimmed stroke as the span it draws', () => {
    const long = new PathBuilder().moveTo(0, 0).lineTo(1000, 0).build();
    const trimmed = pathNode(long, { paint: INK, width: 2, cap: 'butt', trim: { start: 0.99 } });
    const short = pathNode(new PathBuilder().moveTo(990, 0).lineTo(1000, 0).build(), { paint: INK, width: 2, cap: 'butt' });
    const [x, y, w, h] = viewBoxOf(serializeSvg([trimmed]));
    const [ex, ey, ew, eh] = viewBoxOf(serializeSvg([short]));
    expect(x).toBeCloseTo(ex);
    expect(y).toBeCloseTo(ey);
    expect(w).toBeCloseTo(ew);
    expect(h).toBeCloseTo(eh);
  });
});

describe('svgBoundsOf boxes a path with no fill by its stroke', () => {
  const long = new PathBuilder().moveTo(0, 0).lineTo(1000, 0).build();
  const quarter = { trim: { start: 0, end: 0.25 }, width: 4, cap: 'butt' } as const;
  // What each is written as its outline for: a trim SVG strokes in one element cuts the path before it is boxed.
  it.each<[string, SvgStroke]>([
    ['a nib', { ...quarter, paint: INK, nib: { angle: Math.PI / 2, ratio: 1 } }],
    ['per-vertex widths', { ...quarter, paint: INK, vertexWidths: [4, 4] }],
    ['an outer alignment', { ...quarter, paint: INK, align: 'outer' }],
  ])('for a quarter of a line with %s', (_, stroke) => {
    const b = svgBoundsOf([pathNode(long, stroke)]);
    expect(b.x).toBeCloseTo(0, 0);
    expect(b.x + b.width).toBeGreaterThanOrEqual(249);
    expect(b.x + b.width).toBeLessThan(260);
  });

  const TALL = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).lineTo(0, 100).close().build();

  it('for a quarter of an inner stroke, which stays inside the path', () => {
    const inner = pathNode(TALL, { ...quarter, paint: INK, align: 'inner' });
    expect(svgBoundsOf([inner])).toEqual({ x: 0, y: 0, width: 100, height: 4 });
    expect(svgBoundsOf([{ ...inner, fill: INK }])).toEqual({ x: 0, y: 0, width: 100, height: 100 });
  });

  it('for a see-through dashed stroke whose trim SVG would draw in parts', () => {
    const rows = new PathBuilder().moveTo(0, 0).lineTo(100, 0).moveTo(0, 100).lineTo(100, 100).moveTo(0, 200).lineTo(100, 200).build();
    const stroke: SvgStroke = { paint: { ...INK, opacity: 0.5 }, width: 4, cap: 'butt', dash: [30, 10], trim: { start: 1 / 6, end: 1 / 2 } };
    expect(writesOutlineOn(rows, stroke)).toBe(true);
    const b = svgBoundsOf([pathNode(rows, stroke)]);
    expect(b.y + b.height).toBeCloseTo(102, 3);
  });
});

describe('svgBoundsOf boxes live text', () => {
  const text = (extra: Partial<SvgTextNode> = {}): SvgTextNode => ({ kind: 'text', x: 0, y: 0, width: 50, height: 20, text: 'Hi', ...extra });

  it('grows the box by the reach of a round-joined outline', () => {
    expect(svgBoundsOf([text({ stroke: { paint: INK, width: 6, join: 'round' } })]))
      .toEqual({ x: -3, y: -3, width: 56, height: 26 });
  });

  it('grows it to the miter limit of a mitered outline, and not for an unpainted one', () => {
    expect(svgBoundsOf([text({ stroke: { paint: INK, width: 2, miterLimit: 3 } })]))
      .toEqual({ x: -3, y: -3, width: 56, height: 26 });
    expect(svgBoundsOf([text({ stroke: { width: 6 } })])).toEqual({ x: 0, y: 0, width: 50, height: 20 });
  });

  it('takes the widest stroke among its runs', () => {
    const runs = [{ text: 'H' }, { text: 'i', stroke: { paint: INK, width: 4, join: 'bevel' as const } }];
    expect(svgBoundsOf([text({ runs })])).toEqual({ x: -2, y: -2, width: 54, height: 24 });
  });
});

describe('svgBoundsOf under a group', () => {
  const WIDE = new PathBuilder().moveTo(0, 0).lineTo(1000, 0).lineTo(1000, 10).lineTo(0, 10).close().build();
  const fill = (path: SvgPathNode['path']): SvgPathNode => ({ kind: 'path', path, fill: { kind: 'solid', paint: INK } as never });

  it('boxes only what a group\'s clip leaves', () => {
    const clip = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 10).lineTo(0, 10).close().build();
    expect(svgBoundsOf([{ kind: 'group', clip, children: [fill(WIDE)] }])).toEqual({ x: 0, y: 0, width: 100, height: 10 });
    expect(svgBoundsOf([{ kind: 'group', transform: [2, 0, 0, 2, 5, 0], clip, children: [fill(WIDE)] }]))
      .toEqual({ x: 5, y: 0, width: 200, height: 20 });
  });

  it('takes a non-scaling stroke at its own width through a group that scales its path', () => {
    const line = pathNode(new PathBuilder().moveTo(0, 0).lineTo(1000, 0).build(), { paint: INK, width: { px: 10 } });
    const b = svgBoundsOf([{ kind: 'group', transform: [0.1, 0, 0, 0.1, 0, 0], children: [line] }]);
    expect(b.y).toBeCloseTo(-5, 6);
    expect(b.height).toBeCloseTo(10, 6);
  });
});

describe('svgBoundsOf with a marker head on a non-scaling stroke', () => {
  const line = new PathBuilder().moveTo(0, 0).lineTo(100, 0).build();
  const headed = (size?: number | { px: number }): SvgPathNode => pathNode(line, { paint: INK, width: { px: 2 }, markerEnd: size === undefined ? 'arrow' : { key: 'arrow', size } });
  const under = (transform: [number, number, number, number, number, number], size?: number | { px: number }) =>
    svgBoundsOf([{ kind: 'group', transform, children: [headed(size)] }]);

  it('scales a head with a size of its own by the group, as its def in user units is drawn', () => {
    const own = under([1, 0, 0, 1, 0, 0], 10);
    expect(own.height).toBeGreaterThan(4);
    for (const size of [10, { px: 10 }]) {
      const b = under([5, 0, 0, 5, 0, 0], size);
      expect(b.height).toBeCloseTo(own.height * 5, 3);
      expect(b.y).toBeCloseTo(own.y * 5, 3);
      expect(under([0, 5, -5, 0, 0, 0], size).width).toBeCloseTo(own.height * 5, 3);
    }
  });

  it('stretches one with the group where that scales each axis apart', () => {
    const own = under([1, 0, 0, 1, 0, 0], 10);
    expect(under([1, 0, 0, 5, 0, 0], 10).height).toBeCloseTo(own.height * 5, 3);
  });

  it('keeps an unsized head at the stroke\'s own width', () => {
    expect(under([5, 0, 0, 5, 0, 0]).height).toBeCloseTo(under([1, 0, 0, 1, 0, 0]).height, 3);
  });
});

describe('svgBoundsOf over a text of many runs', () => {
  it('boxes 200,000 unstroked runs without overflowing the call stack', () => {
    const runs = Array.from({ length: 200_000 }, () => ({ text: 'a' }));
    const node: SvgTextNode = { kind: 'text', x: 0, y: 0, width: 50, height: 20, text: 'a'.repeat(200_000), runs };
    expect(svgBoundsOf([node], () => null)).toEqual({ x: 0, y: 0, width: 50, height: 20 });
  });
});

describe('svgBoundsOf with a dashed text outline', () => {
  it('grows the box out to a square cap\'s corner', () => {
    const node: SvgTextNode = {
      kind: 'text', x: 0, y: 0, width: 50, height: 20, text: 'Hi',
      stroke: { paint: INK, width: 4, join: 'round', cap: 'square', dash: [3, 3] },
    };
    const b = svgBoundsOf([node], () => null);
    expect(b.x).toBeCloseTo(-2 * Math.SQRT2, 9);
    expect(b.width).toBeCloseTo(50 + 4 * Math.SQRT2, 9);
  });
});

describe('svgBoundsOf with a pixel-width text outline under a scaled group', () => {
  it('grows the box by the stroke\'s full reach after the scale, which it does not shrink', () => {
    const node: SvgTextNode = {
      kind: 'text', x: 0, y: 0, width: 50, height: 20, text: 'Hi', stroke: { paint: INK, width: { px: 12 }, join: 'round' },
    };
    const b = svgBoundsOf([{ kind: 'group', transform: [0.25, 0, 0, 0.25, 0, 0], children: [node] }], () => null);
    expect(b).toEqual({ x: -6, y: -6, width: 24.5, height: 17 });
  });
});

it('frames the closed fill without the unused open subpath', () => {
  const path = new PathBuilder().moveTo(0, 0).lineTo(10, 0).lineTo(10, 10).close()
    .moveTo(100, 100).lineTo(120, 100).setOpenFill('none').build();
  expect(serializeSvg([{ kind: 'path', path, fill: INK }])).toContain('viewBox="0 0 10 10"');
});

it('frames a rotated circle by its drawn geometry', () => {
  const path = ellipsePath({ x: 0, y: 0, width: 100, height: 100 });
  const bounds = svgBoundsOf([{ kind: 'path', path, fill: INK, rotation: Math.PI / 4 }]);
  expect(bounds.width).toBeCloseTo(100);
  expect(bounds.height).toBeCloseTo(100);
});

it('fits non-scaling ink in a smaller output viewport', () => {
  const rect = { kind: 'rect', x: 0, y: 0, width: 100, height: 40 } as const;
  const svg = serializeSvg([
    { kind: 'path', path: rect, fill: INK },
    pathNode(LINE, { paint: INK, width: { px: 10 }, cap: 'butt' }),
  ], { width: 50, height: 22.5 });
  const [, y, w, h] = viewBoxOf(svg);
  expect(-y! * Math.min(50 / w!, 22.5 / h!)).toBeCloseTo(5);
});

it('excludes artwork in the empty corner of a triangular clip', () => {
  const clip = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(0, 100).close().build();
  const square = { kind: 'rect', x: 85, y: 85, width: 10, height: 10 } as const;
  expect(svgBoundsOf([
    { kind: 'path', path: RECT, fill: INK },
    { kind: 'group', clip, children: [{ kind: 'path', path: square, fill: INK }] },
  ])).toEqual({ x: 0, y: 0, width: 10, height: 10 });
});

it('frames a baked pixel-width nib at the group scale', () => {
  const stroke = { paint: INK, width: { px: 4 }, nib: { angle: 0, ratio: 1 } } as const;
  const svg = serializeSvg([{ kind: 'group', transform: [3, 0, 0, 3, 0, 0], children: [pathNode(LINE, stroke)] }]);
  const [, , , height] = viewBoxOf(svg);
  expect(height).toBeCloseTo(12);
});

it('frames rounded corners after stretching their drawn geometry', () => {
  const diamond = new PathBuilder().moveTo(0, 50).lineTo(50, 0).lineTo(100, 50).lineTo(50, 100).close().build();
  const rounded = withCorner(withCorner(diamond, 0, { shape: 'round', radius: 18 }), 2, { shape: 'round', radius: 18 });
  const transform = [4, 0, 0, 1, 0, 0] as const;
  const stroke = { paint: INK, width: { px: 2 } } as const;
  const expected = svgBoundsOf([{ ...pathNode(transformPath(rounded, transform, { expandCorners: true }), stroke), fill: INK }]);
  const actual = svgBoundsOf([{ kind: 'group', transform, children: [{ ...pathNode(rounded, stroke), fill: INK }] }]);
  expect(actual.x).toBeCloseTo(expected.x);
  expect(actual.width).toBeCloseTo(expected.width);
});

it('intersects nested clips after a group rotation', () => {
  const outer = { kind: 'rect', x: -5, y: -5, width: 100, height: 100 } as const;
  const clip = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(0, 100).close().build();
  const square = { kind: 'rect', x: 54, y: 54, width: 2, height: 2 } as const;
  const c = Math.SQRT1_2;
  expect(svgBoundsOf([{ kind: 'group', clip: outer, children: [{
    kind: 'group', transform: [c, c, -c, c, 0, 0], clip, children: [{ kind: 'path', path: square, fill: INK }],
  }] }])).toEqual({ x: 0, y: 0, width: 0, height: 0 });
});
