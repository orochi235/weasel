import { describe, it, expect } from 'vitest';
import { ellipsePath, linePath } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import { INHERIT, type Fill, type Stroke, solid, solidStroke } from '@weasel-js/paint';
import { pathFromParts, type DerivedPart } from 'core/scene/derived/derivedParts';
import { DERIVED_PAINTER, partsCover } from './derivedPainter';
import { PATH_PAINTER } from './pathPainter';
import { SHAPE_PAINTER } from './shapePainter';
import { nodeBroadBox, type Box2 } from 'canvas/pickIndex/nodeBroadBox';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';

const RECT = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 } as const;
const NODE_FILL: Fill = { paint: solid('#ff0000') };
const NODE_STROKE: Stroke = solidStroke('#0000ff', 2);

function paintParts(parts: DerivedPart[]) {
  const node = { id: 'n', data: { fill: NODE_FILL, stroke: NODE_STROKE }, dependsOn: ['a'] };
  const cmds = DERIVED_PAINTER.paint(node as never, { x: 0, y: 0, width: 0, height: 0 } as never, {
    derivedPath: pathFromParts(parts)!,
  } as never) as Extract<DrawCommand, { kind: 'path' }>[];
  return cmds.map((c) => ({ fill: c.fill?.paint ?? null, stroke: c.stroke?.paint ?? null }));
}

describe('kit:derived — a part with paint of its own', () => {
  it.each([[false, false], [false, true], [true, false], [true, true]])(
    'applies node vertex colors only to inherited channels (fill: %s, stroke: %s)', (fill, stroke) => {
      const colors = Array.from({ length: 16 }, (_, i) => i % 4 === 0 || i % 4 === 3 ? 1 : 0);
      const path = pathFromParts([{
        path: RECT,
        fill: fill ? INHERIT : { paint: solid('#00ff00') },
        stroke: stroke ? INHERIT : solidStroke('#00ff00', 2),
      }])!;
      const [cmd] = DERIVED_PAINTER.paint({ data: { fill: NODE_FILL, stroke: NODE_STROKE } } as never, RECT, {
        derivedPath: path,
        vertexColors: () => colors,
      });
      expect(cmd?.kind).toBe('path');
      if (cmd?.kind !== 'path') return;
      expect(cmd.vertexColors).toEqual(fill ? colors : undefined);
      expect(cmd.stroke?.vertexColors).toEqual(stroke ? colors : undefined);
    },
  );

  it('paints nothing for a part that names no fill or stroke', () => {
    expect(paintParts([{ path: RECT }])).toEqual([{ fill: null, stroke: null }]);
  });

  it("takes the node's fill and stroke for a part that inherits them", () => {
    expect(paintParts([{ path: RECT, fill: INHERIT, stroke: INHERIT }]))
      .toEqual([{ fill: NODE_FILL.paint, stroke: NODE_STROKE.paint }]);
  });

  it('paints its own fill over the node\'s, and none for null', () => {
    const own = { paint: solid('#00ff00') };
    expect(paintParts([{ path: RECT, fill: own, stroke: null }])).toEqual([{ fill: own.paint, stroke: null }]);
  });
});

describe('kit:derived — the drawn box of a path in parts', () => {
  const box = (parts: DerivedPart[], stroke: Stroke | null = NODE_STROKE) => DERIVED_PAINTER.drawnBounds!(
    { id: 'n', data: { stroke }, dependsOn: ['a'] } as never,
    { x: 0, y: 0, width: 0, height: 0 } as never,
    { derivedPath: pathFromParts(parts)! },
  );

  it("reaches as far as each part's own stroke", () => {
    expect(box([{ path: RECT, stroke: solidStroke('#00ff00', 20) }], null)).toEqual({ x: -10, y: -10, width: 30, height: 30 });
  });

  it("takes the node's stroke for a part that inherits it, and none for a part that has none", () => {
    expect(box([{ path: RECT, stroke: INHERIT }])).toEqual({ x: -1, y: -1, width: 12, height: 12 });
    expect(box([{ path: RECT, stroke: null }])).toBeNull();
  });

  it("keeps a filled part's whole outline, under a stroke that draws only part of it or none", () => {
    const fill = { paint: solid('#00ff00') };
    expect(box([{ path: RECT, fill, stroke: null }], null)).toEqual({ x: 0, y: 0, width: 10, height: 10 });
    const trimmed = { ...solidStroke('#000', 2), trim: { start: 0, end: 0.1 } };
    const b = box([{ path: RECT, fill, stroke: trimmed }], null)!;
    expect([b.x <= 0, b.y <= 0, b.x + b.width >= 10, b.y + b.height >= 10]).toEqual([true, true, true, true]);
  });

  it('keeps a fill-only path whole', () => {
    const b = DERIVED_PAINTER.drawnBounds!(
      { id: 'n', data: { fill: NODE_FILL, stroke: null }, dependsOn: ['a'] } as never,
      { x: 0, y: 0, width: 0, height: 0 } as never,
      { derivedPath: RECT },
    );
    expect(b).toEqual({ x: 0, y: 0, width: 10, height: 10 });
  });
});

describe('kit:derived — picking a path in parts under a pose', () => {
  it('picks against the pose as it stands, when an override rewrites one pose buffer in place', () => {
    const fill = { paint: solid('#00ff00') };
    const part = { kind: 'rect', x: 0, y: 0, width: 100, height: 10 } as const;
    const parts: DerivedPart[] = [{ path: part, fill, stroke: null }];
    const node = { id: 'n', data: {}, dependsOn: ['a'] };
    const pose = { x: 0, y: 0, width: 100, height: 10, rotation: 0.001 };
    expect(partsCover(node, parts, pose, 90, 5, {})).toBe(true);
    pose.rotation = Math.PI / 2;
    expect(partsCover(node, parts, pose, 90, 5, {})).toBe(false);
    expect(partsCover(node, parts, pose, 50, 40, {})).toBe(true);
  });

  it('picks a part that draws only its arrowhead at the head, not along its unpainted line', () => {
    const stroke: Stroke = { width: 4, markerEnd: { key: 'red-arrow', size: 5, drawing: { d: 'M0 0 L-3 1.5 L-3 -1.5 Z', fill: { color: '#f00' } } } };
    const parts: DerivedPart[] = [{ path: linePath({ x: 0, y: 0 }, { x: 100, y: 0 }), fill: null, stroke }];
    const node = { id: 'n', data: {}, dependsOn: ['a'] };
    const pose = { x: 0, y: 0, width: 0, height: 0 };
    expect(partsCover(node, parts, pose, 50, 1, { tolerance: 3 })).toBe(false);
    expect(partsCover(node, parts, pose, 100, 0, { tolerance: 3 })).toBe(true);
  });
});

describe('kit:derived — the ink of a path in parts', () => {
  const unpainted = { id: 'n', data: { fill: null, stroke: null }, dependsOn: ['a'], derivePath: 'k' };
  const placeholder = { x: 0, y: 0, width: 0, height: 0 };
  const parts: DerivedPart[] = [
    { path: RECT, stroke: solidStroke('#00ff00', 20) },
    { path: { ...RECT, x: 30 }, fill: { paint: solid('#00ff00') } },
  ];

  it("reports each part's own paint, filled if any part is and reaching as far as the widest stroke", () => {
    const ink = DERIVED_PAINTER.ink!(unpainted as never, placeholder as never, { derivedPath: pathFromParts(parts)! });
    expect(ink).toMatchObject({ filled: true, outset: 10, inset: 10 });
  });

  it("grows the node's pick box by the widest part's stroke", () => {
    const out: Box2 = [0, 0, 0, 0];
    nodeBroadBox(unpainted, placeholder, pathFromParts(parts)!, undefined, AUTO_POSE_DESCRIPTOR as never, out);
    expect(out[0]).toBeLessThanOrEqual(-10);
    expect(out[1]).toBeLessThanOrEqual(-10);
  });
});

it('preserves authored vertex colors on a single part with inherited fill', () => {
  const vertexColors = [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 1, 1, 1];
  const node = { id: 'n', data: { fill: { paint: solid('#fff') }, vertexColors } };
  const pose = { x: 0, y: 0, width: 0, height: 0 };
  const paint = (fill: DerivedPart['fill']) => DERIVED_PAINTER.paint(node as never, pose, {
    derivedPath: pathFromParts([{ path: RECT, fill }])!,
  });
  expect(paint(INHERIT)[0]).toMatchObject({ vertexColors });
  expect(paint(NODE_FILL)[0]).not.toHaveProperty('vertexColors');
});

it('keeps paint memo entries separate when two painters draw the same node and pose', () => {
  const node = { id: 'n', data: { path: RECT, shape: 'ellipse', fill: NODE_FILL } };
  const pose = { x: 0, y: 0, width: 10, height: 10 };
  expect(PATH_PAINTER.paint(node as never, pose)[0]).toMatchObject({ path: { kind: 'rect' } });
  expect(SHAPE_PAINTER.paint(node as never, pose)[0]).toMatchObject({ path: ellipsePath(pose) });
});
