import { describe, expect, it } from 'vitest';
import {
  asPolygonPath, pathContainsPoint, poseFrameOf, transformPath, transformPoint, type FramedRect, type PolygonPath,
} from '@weasel-js/geom';
import { solidStroke, type Stroke } from '@weasel-js/paint';
import { strokeToPath } from '@weasel-js/stroke';
import type { Node } from 'core/scene/types';
import { shapeCoversPoint, shapeStrokeRegions } from './NodeShape';

const POSE: FramedRect = { x: 0, y: 0, width: 100, height: 60 };
const nodeOf = (data: Record<string, unknown>, pose: FramedRect) =>
  ({ id: 'n', kind: 'mark', layer: 'main', pose, data: { fill: null, ...data } }) as unknown as Node<unknown, string, FramedRect>;

/** Points over the shape and well past its stroke, off every edge. */
const GRID: [number, number][] = [];
for (let x = -24.3; x < 126; x += 5.1) for (let y = -24.7; y < 86; y += 5.1) GRID.push([x, y]);

describe('picking an aligned dashed stroke', () => {
  const dashed = (over: Partial<Stroke>): Stroke => ({ ...solidStroke('#000', 20), dash: [10, 30], ...over });

  it.each([
    ['outer', dashed({ align: 'outer' })],
    ['inner', dashed({ align: 'inner', width: 12 })],
    ['{ px } outer', dashed({ align: 'outer', width: { px: 20 } })],
  ])('hits the same dashes of a turned rect as of an unturned one: %s', (_name, stroke) => {
    const data = { shape: 'rect', stroke };
    const plain = nodeOf(data, POSE);
    const hits = GRID.map(([x, y]) => shapeCoversPoint(plain, POSE, x, y));
    expect(hits).toContain(true);
    for (const rotation of [0.4, Math.PI / 2, 2.5]) {
      const pose = { ...POSE, rotation };
      const frame = poseFrameOf(pose)!;
      const turned = nodeOf(data, pose);
      expect(GRID.map(([x, y]) => shapeCoversPoint(turned, pose, ...transformPoint(frame, x, y)))).toEqual(hits);
    }
  });

  it('hits the region the painter strokes on a rounded outline under a stretching pose', () => {
    const path: PolygonPath = { ...asPolygonPath({ kind: 'rect', x: 0, y: 0, width: 100, height: 60 }), corners: Array.from({ length: 4 }, () => ({ shape: 'round', radius: 15 })) };
    const stroke = dashed({ align: 'outer' });
    const pose: FramedRect = { ...POSE, transform: [2, 0, 0.5, 1] };
    const frame = poseFrameOf(pose)!;
    const inked = transformPath(strokeToPath(path, stroke), frame);
    const node = nodeOf({ path, stroke }, pose);
    for (const [x, y] of GRID) {
      const at = transformPoint(frame, x, y);
      expect(shapeCoversPoint(node, pose, ...at)).toBe(pathContainsPoint(inked, ...at));
    }
  });
});

describe('the dashed pick region a node keeps', () => {
  const at = (dash: number[], over: Partial<Stroke> = {}): Stroke => ({ ...solidStroke('#000', 20), dash, align: 'outer', ...over });
  const freshHits = (data: Record<string, unknown>, opts?: { scale: number }) =>
    GRID.map(([x, y]) => shapeCoversPoint(nodeOf(data, POSE), POSE, x, y, opts));

  it('follows new data on the same node', () => {
    const node = nodeOf({ shape: 'rect', stroke: at([10, 30]) }, POSE);
    const before = GRID.map(([x, y]) => shapeCoversPoint(node, POSE, x, y));
    expect(before).toEqual(freshHits({ shape: 'rect', stroke: at([10, 30]) }));
    (node as { data: unknown }).data = { fill: null, shape: 'rect', stroke: at([30, 10]) };
    const after = GRID.map(([x, y]) => shapeCoversPoint(node, POSE, x, y));
    expect(after).toEqual(freshHits({ shape: 'rect', stroke: at([30, 10]) }));
    expect(after).not.toEqual(before);
  });

  it('follows the view scale a { px } width resolves at', () => {
    const data = { shape: 'rect', stroke: at([10, 30], { width: { px: 20 } }) };
    const node = nodeOf(data, POSE);
    const near = GRID.map(([x, y]) => shapeCoversPoint(node, POSE, x, y, { scale: 1 }));
    const far = GRID.map(([x, y]) => shapeCoversPoint(node, POSE, x, y, { scale: 4 }));
    expect(near).toEqual(freshHits(data, { scale: 1 }));
    expect(far).toEqual(freshHits(data, { scale: 4 }));
    expect(far).not.toEqual(near);
  });
});

it('keys a stroke region by the supplied stroke geometry', () => {
  const node = nodeOf({ shape: 'rect' }, POSE);
  const region = (width: number) => shapeStrokeRegions(node, POSE, {
    filled: false, outset: width, inset: width, stroke: { ...solidStroke('#000', width), dash: [10, 30] },
  }, {})[0];
  const narrow = region(2);
  const wide = region(10);
  expect(wide).toBeDefined();
  expect(wide).not.toEqual(narrow);
  expect(region(10)).toBe(wide);
});
