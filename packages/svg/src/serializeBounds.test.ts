import { describe, expect, it } from 'vitest';
import { PathBuilder } from '@weasel-js/geom';
import { svgBoundsOf } from './serializeBounds';
import { serializeSvg } from './serialize';
import type { SvgPathNode, SvgStroke, SvgTextNode } from './types';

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
    const node = { ...pathNode(RECT, { paint: INK, width: 4, join: 'round' }), rotation: Math.PI / 2 };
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
