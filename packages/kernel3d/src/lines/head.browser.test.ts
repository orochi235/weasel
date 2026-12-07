/**
 * The arrowhead and where the shaft stops under it, drawn under a perspective camera and read back pixel by pixel.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Vec3 } from '@weasel-js/geom/3d';
import { cameraEye } from '../camera';
import { camera, disposePasses, drawLines, inked, lerp3, offset, screen, unit } from './pass.fixture';

afterEach(disposePasses);

const INK = [1, 1, 1, 1] as const;

describe('the line pass’s head', () => {
  it('makes one layout for a run whose last segment lies along a ray from the eye: no head, shafts to the end', () => {
    const a: Vec3 = { x: -2, y: 0, z: 0 };
    const b: Vec3 = { x: 1, y: 0, z: 0.5 };
    const c = lerp3(cameraEye(camera), b, 1.05);
    const px = drawLines([{ runs: [{ points: [a, b, c] }], color: INK, width: 4 }]);
    const sb = screen(b);
    const back = unit(sb, screen(a));
    for (const along of [2, 6, 10, 14]) expect(inked(px, offset(sb, back, along, 0))).toBe(true);
    expect(inked(px, offset(sb, back, 6, 4))).toBe(false);
  });
});
