/** Flipping a node far from the origin mirrors its data-held geometry through an exact mirror. */
import { describe, it, expect, vi } from 'vitest';
import { createScene } from '@weasel-js/core/engine';
import type { RectPose } from '@weasel-js/core';
import type { ImmediateInvoker } from '@weasel-js/routing';
import type { Affine } from '@weasel-js/geom';
import { flipAction } from './action';

describe('flipAction far from the origin', () => {
  it.each([2 ** 50, 2 ** 54])('hands the geometry seam a mirror about the node at x = %d', (x) => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x, y: 0, width: 64, height: 64 } });
    const seen: Affine[] = [];
    const geometryProjection = { transform: vi.fn((_node: unknown, m: Affine) => { seen.push(m); return null; }) };
    (flipAction.invoker as ImmediateInvoker).run(
      { operands: { get: () => [a] }, scene, geometryProjection } as never,
      { axis: 'x' },
    );
    expect(seen).toHaveLength(1);
    expect(seen[0]!.slice(0, 4)).toEqual([-1, 0, 0, 1]);
    expect(seen[0]![4]).toBe(2 * (x + 32));
  });
});
