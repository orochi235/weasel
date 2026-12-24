/** A member that cannot turn stays still but still counts toward the box the selection turns about. */
import { describe, expect, it } from 'vitest';
import { createScene, defaultCommitAdapter } from '@weasel-js/core/engine';
import type { RectPose } from '@weasel-js/core';
import { polygonFromPoints } from '@weasel-js/geom';
import { rotateSelectionOps } from './replay';

describe('rotate with a member that cannot turn', () => {
  it('orbits the turnable members about the whole selection box', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const rect = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 20, height: 20 } });
    const pathPose = polygonFromPoints([{ x: 100, y: 0 }, { x: 120, y: 0 }, { x: 120, y: 20 }, { x: 100, y: 20 }]);
    const path = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: pathPose as never });
    const s = scene as never as Parameters<typeof rotateSelectionOps>[0];
    scene.applyBatch(rotateSelectionOps(s, [rect, path], {}, Math.PI, 'union', 'Rotate'), 'Rotate', defaultCommitAdapter(s));
    const p = scene.get(rect)!.pose as RectPose;
    // The selection box spans 0..120, so a half turn about (60, 10) carries the rect's center from (10, 10) to (110, 10).
    expect(p.x + p.width / 2).toBeCloseTo(110, 9);
    expect(p.y + p.height / 2).toBeCloseTo(10, 9);
    expect(scene.get(path)!.pose).toBe(pathPose as never);
  });
});
