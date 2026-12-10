import { describe, expect, it } from 'vitest';
import { booleanGroupFields, createScene, RECT_POSE_DESCRIPTOR, type PoseDescriptor, type RectPose } from '@weasel-js/core';
import { computeFitView } from './minimapMath';

describe('computeFitView — a boolean group', () => {
  it('frames the result it paints, not the operands it consumes', () => {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const group = scene.add({
      ...booleanGroupFields<RectPose>(), layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 },
      data: { boolean: 'intersect' },
    });
    for (const [x, y, size] of [[0, 0, 1000], [990, 990, 20]] as const) {
      scene.add({
        kind: 'mark', layer: 'main', parent: group, pose: { x, y, width: size, height: size },
        data: { path: { kind: 'rect', x, y, width: size, height: size } },
      });
    }
    const view = computeFitView(scene, { width: 200, height: 200 }, 'scene', RECT_POSE_DESCRIPTOR as PoseDescriptor<RectPose>);
    // The overlap is 10 × 10 at (990, 990).
    expect(view.scale.x).toBeCloseTo(184 / 10, 6);
    expect(view.x + 100 / view.scale.x).toBeCloseTo(995, 6);
  });
});

describe('computeFitView — an empty scene', () => {
  it('hands each caller a view of its own to adjust', () => {
    const scene = createScene<Record<string, unknown>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const descriptor = RECT_POSE_DESCRIPTOR as PoseDescriptor<RectPose>;
    const first = computeFitView(scene, { width: 200, height: 200 }, 'scene', descriptor);
    first.x = 100;
    first.scale.x = 3;
    expect(computeFitView(scene, { width: 200, height: 200 }, 'scene', descriptor)).toEqual({ x: 0, y: 0, scale: { x: 1, y: 1 } });
  });
});
