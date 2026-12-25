/** What a mesh gradient costs on the CPU: one patch rasterized into the texture its shader samples, once per paint and size. */
import { bakeMesh } from '../../../packages/renderer/src/meshPaint/bake';
import { seedMeshPatch } from '../../../packages/renderer/src/meshPaint/meshPaint';
import { group } from './group';

const { patches } = seedMeshPatch('#3fb08cff');

group('mesh bake — one patch', (bench) => {
  for (const size of [64, 256, 1024]) {
    for (const space of ['rgb', 'oklch'] as const) {
      bench(`${size} texels a side, ${space}`, () => {
        bakeMesh(patches, space, size);
      });
    }
  }
});
