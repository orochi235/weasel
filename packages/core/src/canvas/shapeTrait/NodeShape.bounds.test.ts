/**
 * A painter's `bounds` lets culling skip `paint`, so it must enclose
 * everything `paint` emits — by the same measure `cullDrawCommands` applies to
 * the emitted commands. Each case probes a strip just outside the box on every
 * side and checks the painted commands cannot reach it.
 *
 * Paths are measured by their curve bounds, not by `cullDrawCommands`' control
 * hull, which is looser than the curve and so would reach past a box that
 * holds everything drawn.
 */
import { describe, expect, it } from 'vitest';
import { findShapeBounds, findShapeOverflow, findNodeShape, shapeCoversPoint } from './NodeShape';
import { defaultDrawOne, defaultPaintBounds } from '../nodeDraw/defaultDrawOne';
import { splitOverChildren } from '../sceneSlot/overChildren';
import { cullDrawCommands } from '@weasel-js/renderer';
import { mat3, PATH_C, PATH_L, PATH_M, PATH_Z, boundsOfPath, polygonFromPoints } from '@weasel-js/geom';
import { solid, solidStroke } from '@weasel-js/paint';
import type { DrawCommand } from '@weasel-js/renderer';
import type { Node } from 'core/scene/types';
import { asNodeId } from 'core/scene/types';

interface RectPose { x: number; y: number; width: number; height: number }

const POSE: RectPose = { x: 40, y: 30, width: 60, height: 20 };
const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };

function node(data: Record<string, unknown>): Node<unknown, string, RectPose> {
  return { id: asNodeId('n'), kind: 'mark', layer: 'main', pose: POSE, data } as unknown as Node<unknown, string, RectPose>;
}

const SPIKY = { ...solidStroke('#000', 6), miterLimit: 10, align: 'outer' as const };

/** A cubic whose control points sit far outside its own box. */
const CURVE = {
  kind: 'polygon' as const,
  commands: new Uint8Array([PATH_M, PATH_C, PATH_Z]),
  coords: new Float32Array([0, 0, -50, 80, 150, 80, 100, 0]),
};

const CASES: Array<[string, Record<string, unknown>]> = [
  ['a stroked rect shape', { shape: 'rect', fill: { paint: solid('#f00') }, stroke: SPIKY }],
  ['a stroked star', { shape: 'star', stroke: SPIKY }],
  ['an ellipse', { shape: 'ellipse', fill: { paint: solid('#f00') } }],
  ['a curved path with an arrowhead', { path: CURVE, stroke: { ...solidStroke('#000', 4), markerEnd: 'arrow' } }],
  ['an image placeholder', { image: { src: 'data:image/png;base64,' } }],
  ['a rect-fallback node', { fill: { paint: solid('#0f0') } }],
  ['a stroked rect-fallback node', { fill: { paint: solid('#0f0') }, stroke: SPIKY }],
];

const tightened = (c: DrawCommand): DrawCommand =>
  c.kind === 'path' ? { ...c, path: boundsOfPath(c.path) } : c;

describe('painter bounds', () => {
  for (const [label, data] of CASES) {
    it(`encloses what ${label} paints`, () => {
      const n = node(data);
      const b = findShapeBounds(n, POSE, { scale: 1 });
      expect(b, 'bounds').not.toBeNull();
      const cmds = findNodeShape(n)!.paint(n, POSE).map(tightened);
      const id = mat3.identity();
      const gap = 2;
      const strips = [
        { x: b!.x - 1000, y: -1000, width: 1000 - gap, height: 3000 },
        { x: b!.x + b!.width + gap, y: -1000, width: 1000, height: 3000 },
        { x: -1000, y: b!.y - 1000, width: 3000, height: 1000 - gap },
        { x: -1000, y: b!.y + b!.height + gap, width: 3000, height: 1000 },
      ];
      for (const strip of strips) expect(cullDrawCommands(cmds, id, strip, 1), JSON.stringify(strip)).toEqual([]);
      expect(cullDrawCommands(cmds, id, b!, 1)).not.toEqual([]);
    });
  }

  it('strokes a rect-fallback node with its data.stroke, as kit:shape strokes a rect', () => {
    const plain = node({ fill: { paint: solid('#0f0') }, stroke: SPIKY });
    const tagged = node({ shape: 'rect', fill: { paint: solid('#0f0') }, stroke: SPIKY });
    expect(findNodeShape(plain)!.id).toBe('kit:rect-fallback');
    const [cmd] = findNodeShape(plain)!.paint(plain, POSE);
    expect(cmd).toMatchObject({ kind: 'path', stroke: expect.anything() });
    expect(cmd).toEqual(findNodeShape(tagged)!.paint(tagged, POSE)[0]);
    expect(findShapeBounds(plain, POSE, { scale: 1 })).toEqual(findShapeBounds(tagged, POSE, { scale: 1 }));
  });
});

describe('defaultPaintBounds', () => {
  it('is the painter box for a plain node', () => {
    const n = node({ shape: 'rect' });
    expect(defaultPaintBounds(n, POSE, VIEW)).toEqual(findShapeBounds(n, POSE, { scale: 1 }));
  });

  it('has none for a node whose label overlay defaultDrawOne adds', () => {
    const n = node({ shape: 'rect', label: 'Zone A' });
    expect(splitOverChildren(defaultDrawOne(n, POSE, VIEW)).over.some((c) => c.kind === 'text')).toBe(true);
    expect(defaultPaintBounds(n, POSE, VIEW)).toBeNull();
  });

  // A { px } head is built to its screen size in every direction. Across a
  // line running along x at 4:1, a pixel is a whole world unit, so a 20px bar
  // — 1.5 units either side plus half its 1-unit outline — reaches 40 world
  // units; through the mean scale of 2 it was 20.
  it('reaches as far as a { px } head does along the axis zoomed least', () => {
    const pose = { x: 40, y: 40, width: 60, height: 0 };
    const line = {
      kind: 'polygon' as const,
      commands: new Uint8Array([PATH_M, PATH_L]),
      coords: new Float32Array([40, 40, 100, 40]),
      fillRule: 'nonzero' as const,
    };
    const n = node({
      path: line,
      stroke: { ...solidStroke('#000', 1), width: { px: 2 }, markerEnd: { key: 'bar', size: { px: 20 } } },
    });
    const b = defaultPaintBounds(n, pose, { ...VIEW, scale: { x: 4, y: 1 } })!;
    expect(b.y).toBeLessThanOrEqual(0);
    expect(b.y + b.height).toBeGreaterThanOrEqual(80);
  });

  it('reads a screen-pixel stroke width at the view scale', () => {
    const n = node({ shape: 'rect', stroke: { ...solidStroke('#000', 1), width: { px: 8 } } });
    const near = defaultPaintBounds(n, POSE, { ...VIEW, scale: { x: 4, y: 4 } })!;
    const far = defaultPaintBounds(n, POSE, { ...VIEW, scale: { x: 0.5, y: 0.5 } })!;
    expect(far.width).toBeGreaterThan(near.width);
  });
});


it('bounds and picks a beveled path that overflows its pose after resizing', () => {
  const path = {
    ...polygonFromPoints([{ x: 0, y: 50 }, { x: 100, y: 0 }, { x: 100, y: 100 }]),
    corners: [{ shape: 'bevel' as const, radius: 20 }, null, null],
  };
  const n = node({ path, fill: { paint: solid('#f00') } });
  const pose = { x: 0, y: 0, width: 100, height: 25 };
  const painter = findNodeShape(n)!;
  const command = painter.paint(n, pose)[0];
  if (command.kind !== 'path') throw new Error('Expected a path command');
  const ink = boundsOfPath(command.path);
  expect(ink.x).toBeLessThan(pose.x);
  expect(findShapeBounds(n, pose)!.x).toBeLessThanOrEqual(ink.x);
  expect(findShapeOverflow(n, pose)!.x).toBeLessThanOrEqual(ink.x);
  expect(painter.drawnBounds!(n, pose)!.x).toBeLessThanOrEqual(ink.x);
  expect(shapeCoversPoint(n, pose, ink.x / 2, 12.5)).toBe(true);
});
