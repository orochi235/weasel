import { describe, expect, it } from 'vitest';
import { resolvePreviews } from '@weasel-js/core';
import type { OngoingHandle } from '@weasel-js/routing';
import { pose3 } from './pose3';
import { createFramedTestScene } from '../testScene';

describe('a node a gesture would add to a 3D scene', () => {
  it('resolves in the frame of the solid it would go under, and leaves the scene without it', () => {
    const { scene, frame } = createFramedTestScene();
    const local = pose3({ x: 0.5, y: 1, z: -0.25 });
    const drag: OngoingHandle = { previewAdds: () => [{ id: 'new', kind: 'mark', layer: 'solids', parent: frame, pose: local, data: { round: true } }] };
    const [entry] = resolvePreviews([drag], scene);
    expect(entry).toMatchObject({ id: 'new', added: true, data: { round: true } });
    const size = scene.nodes.size;
    const landed = scene.add({ kind: 'mark', layer: 'solids', parent: frame, pose: local, data: { round: true } });
    const [stored] = resolvePreviews([{ previewIds: () => [landed] }], scene);
    expect(entry!.pose).toEqual(stored!.pose);
    expect(scene.nodes.size).toBe(size + 1);
  });
});
