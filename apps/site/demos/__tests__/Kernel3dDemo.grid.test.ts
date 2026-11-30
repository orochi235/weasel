import { describe, expect, it } from 'vitest';
import { cameraViewProjection, createCamera } from '@weasel-js/kernel3d';
import { groundGrid } from '../Kernel3dDemo';

describe('Kernel3dDemo ground grid', () => {
  it('clips a line running under the camera at the near plane rather than dropping it', () => {
    // Level with the grid's middle, looking along -z: every line along z passes under the eye.
    const camera = createCamera({ distance: 0.5, pitch: 0, yaw: 0, target: { x: 0, y: 1, z: 0 } });
    const size = { width: 620, height: 400 };
    const lines = groundGrid(cameraViewProjection(camera, size.width / size.height), size);
    // The 11 lines along z, and the 6 across it from z = -5 to 0 in front of the eye.
    expect(lines).toHaveLength(17);
  });
});
