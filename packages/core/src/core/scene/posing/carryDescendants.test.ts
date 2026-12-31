import { describe, expect, it } from 'vitest';
import { carriedDescendants, sceneCarrySource } from './carryDescendants';
import { IDENTITY_POSE_COMPOSITION } from './composeFrame';
import { createScene } from '../scene';
import type { RectPose } from '../types';

describe('carriedDescendants', () => {
  it('writes every descendant of a nested container where poses compose no frames', () => {
    const scene = createScene<null, 'l', RectPose>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'l' }] });
    const root = scene.add({ kind: 'group', layer: 'l', pose: { x: 0, y: 0, width: 100, height: 100 }, data: null });
    const inner = scene.add({ kind: 'group', layer: 'l', parent: root, pose: { x: 10, y: 10, width: 50, height: 50 }, data: null });
    const leaf = scene.add({ kind: 'mark', layer: 'l', parent: inner, pose: { x: 20, y: 20, width: 5, height: 5 }, data: null });
    const carried = carriedDescendants(sceneCarrySource(scene as never), root, (p) => ({ ...(p as RectPose), x: (p as RectPose).x + 7 }));
    expect(carried.get(inner)).toMatchObject({ x: 17 });
    expect(carried.get(leaf)).toMatchObject({ x: 27 });
  });
});
