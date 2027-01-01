import { describe, expect, it } from 'vitest';
import type { Stroke } from '@weasel-js/paint';
import type { NodeInkCtx } from 'canvas/shapeTrait/NodeShape';
import type { RectPose } from 'core/scene/types';
import { SHAPE_PAINTER } from './shapePainter';
import { groupBoxDrawnBounds, paintGroupBox, paintsGroupBox } from './groupBoxPainter';

const PAINT = { color: '#000' };
const BOX: RectPose = { x: 0, y: 0, width: 100, height: 60 };

const shapeBox = (shape: string, stroke: Stroke, ctx: NodeInkCtx = { scale: 1 }, pose = BOX) =>
  SHAPE_PAINTER.drawnBounds!({ data: { shape, stroke } } as never, pose, ctx)!;

describe('a group box border', () => {
  const marker = { key: 'group-box-head', size: 5, drawing: { d: 'M0 0 L-3 1.5 L-3 -1.5 Z', fill: { color: '#f00' } } };
  const cases: [Stroke, boolean][] = [
    [{ width: 4, markerStart: marker }, false],
    [{ width: 4, markerEnd: marker }, false],
    [{ width: 4, markerMid: marker }, true],
    [{ width: 4, markerMid: { key: 'missing-group-box-head', size: 5 } }, false],
    [{ paint: PAINT, width: 4, dash: [Infinity, 1] }, false],
    [{ paint: PAINT, width: 4, align: 'inner' }, true],
  ];
  it.each(cases)('agrees on whether a border has ink (%j)', (border, visible) => {
    const node = { data: { border } };
    expect(paintsGroupBox(node.data, BOX)).toBe(visible);
    expect(paintGroupBox(node, BOX).length > 0).toBe(visible);
    expect(groupBoxDrawnBounds(node, BOX, { scale: 1 }) !== null).toBe(visible);
  });

  it('reaches as far as the same stroke on a rect shape, marker heads included', () => {
    const border: Stroke = { paint: PAINT, width: 2, markerMid: { key: 'dot', size: 6 } };
    const group = groupBoxDrawnBounds({ data: { border } }, BOX, { scale: 1 })!;
    const rect = shapeBox('rect', border);
    expect(rect.x).toBeLessThan(-1);
    expect(group).toEqual(rect);
  });
});

describe('a rect with per-vertex stroke widths', () => {
  it('stands off each side by the width there, not the widest', () => {
    const b = shapeBox('rect', { paint: PAINT, width: 1, vertexWidths: [1, 1, 40, 1] });
    // Only the bottom-right corner is wide: the top-left one stays near the box.
    expect(b.x).toBeGreaterThan(-2);
    expect(b.y).toBeGreaterThan(-2);
    expect(b.x + b.width).toBeGreaterThan(110);
  });
});

describe('a square-capped stroke a trim can open', () => {
  // Any trim, an animated one included, which drawn bounds never see: a cap's corner stands off the curve.
  const R = 30, h = 5;
  const corner = Math.hypot(R + h, h) - R;

  it('reaches past a circle by a square cap corner', () => {
    const b = shapeBox('ellipse', { paint: PAINT, width: 2 * h, cap: 'square' }, { scale: 1 }, { x: 0, y: 0, width: 2 * R, height: 2 * R });
    expect(b.x).toBeLessThanOrEqual(-corner + 1e-9);
    expect(b.y).toBeLessThanOrEqual(-corner + 1e-9);
  });

  it('reaches past a polygon by a square cap corner', () => {
    const box = { x: 0, y: 0, width: 2 * R, height: 2 * R };
    const stroke: Stroke = { paint: PAINT, width: 2 * h, cap: 'square', join: 'round' };
    const b = SHAPE_PAINTER.drawnBounds!({ data: { shape: 'polygon', sides: 32, stroke } } as never, box, { scale: 1 })!;
    // A cap ending at the top vertex is tipped off level by the edge's slope.
    expect(b.y).toBeLessThan(-h - 0.05);
  });
});
