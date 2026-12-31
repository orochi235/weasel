/**
 * A container's clip gates a marquee by where the node and the marquee meet,
 * not by each of them meeting the clip somewhere.
 */
import { describe, it, expect } from 'vitest';
import { PATH_M, PATH_L, PATH_Z } from '@weasel-js/geom';
import { hitTestLassoPolygon, hitTestRect } from './hitTestArea';
import { createScene } from 'core/scene/scene';
import type { Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';

type P = { x: number; y: number; width: number; height: number };

/** A group clipped to the triangle x + y <= 100 in the first quadrant, holding one mark. */
function clippedScene(mark: P): Scene<unknown, string, unknown> {
  const scene = createScene<unknown, 'default', P>({
    systemLayers: [{ id: 'default' }],
    initial: [
      {
        id: 'g', kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
        clipFromPose: () => ({
          kind: 'polygon',
          commands: Uint8Array.of(PATH_M, PATH_L, PATH_L, PATH_Z),
          coords: Float32Array.of(0, 0, 100, 0, 0, 100),
          fillRule: 'nonzero',
        }),
      },
      { id: 'm' as NodeId, kind: 'mark', layer: 'default', pose: mark, data: {}, parent: 'g' as NodeId },
    ] as never,
  });
  return scene as unknown as Scene<unknown, string, unknown>;
}

describe('hitTestRect — a clipped node', () => {
  it('skips a node whose overlap with the marquee lies wholly outside the clip', () => {
    const scene = clippedScene({ x: 60, y: 10, width: 40, height: 50 });
    expect(hitTestRect(scene, { x: 10, y: 50, width: 80, height: 40 })).not.toContain('m');
  });

  it('skips the lasso when only its bounds overlap the portion left by the clip', () => {
    const scene = clippedScene({ x: 60, y: 10, width: 40, height: 50 });
    const lasso = [{ x: 15, y: 25 }, { x: 90, y: 55 }, { x: 90, y: 80 }];
    expect(hitTestLassoPolygon(scene, lasso, 'intersect')).not.toContain('m');
  });

  it('takes it where the overlap reaches inside the clip', () => {
    const scene = clippedScene({ x: 60, y: 10, width: 40, height: 50 });
    expect(hitTestRect(scene, { x: 10, y: 20, width: 80, height: 20 })).toContain('m');
  });
});
