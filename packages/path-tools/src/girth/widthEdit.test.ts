import { describe, expect, it } from 'vitest';
import { countPathAnchors, PathBuilder } from '@weasel-js/geom';
import { vertexHalfWidths, type Stroke } from '@weasel-js/paint';
import type { SceneNode } from '@weasel-js/core';
import { draggedWidths, gripAt, movedSide, widthEdgeOn, widthPointNear, type GirthTarget } from './widthEdit';

describe('widthPointNear', () => {
  it('finds a width point set after a subpath a line opens past close()', () => {
    // The second triangle has no moveTo of its own: it starts where the first closed.
    const path = new PathBuilder()
      .moveTo(0, 0).lineTo(100, 0).lineTo(100, 100).close()
      .lineTo(-100, 0).lineTo(-100, -100)
      .build();
    const widths: number[] = new Array(countPathAnchors(path)).fill(NaN);
    widths[widths.length - 1] = 20;
    const stroke: Stroke = { paint: { color: '#000' }, width: 4, vertexWidths: widths };
    const node = {} as SceneNode<unknown, string, unknown>;
    const target: GirthTarget = {
      id: 'p' as GirthTarget['id'], node, shown: node, local: (pose) => pose, path, stroke, fallback: 4,
    };
    expect(widthPointNear(target, -104, -100, { px: 2, scale: { x: 1, y: 1 } })).toBe(widths.length - 1);
  });
});

describe('gripAt', () => {
  it('keeps the stored widths when an edge the fill cuts short is taken hold of and not moved', () => {
    // An inner width of 12 doubles to 12 inward, which the 8-tall fill ends at its far side.
    const path = new PathBuilder().moveTo(0, 0).lineTo(100, 0).lineTo(100, 8).lineTo(0, 8).close().build();
    const stroke: Stroke = { paint: { color: '#000' }, width: 12, align: 'inner', vertexWidths: [12, 12, 12, 12] };
    const node = {} as SceneNode<unknown, string, unknown>;
    const target: GirthTarget = {
      id: 'p' as GirthTarget['id'], node, shown: node, local: (pose) => pose, path, stroke, fallback: 12,
    };
    const hit = widthEdgeOn(target, 50, 9, 1, { px: 2, scale: { x: 1, y: 1 } })!;
    expect(hit.edge.outline.y).toBeCloseTo(8, 6);
    const grip = gripAt(hit)!;
    for (const oneSided of [true, false]) {
      for (const entry of draggedWidths(grip, movedSide(grip, 0), oneSided)) {
        expect(vertexHalfWidths(entry, NaN)).toEqual({ left: 6, right: 6 });
      }
    }
  });
});
