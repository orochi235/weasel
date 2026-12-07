/**
 * The arrowhead and where the shaft stops under it, drawn under a perspective camera and read back pixel by pixel.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { add, cross, normalize, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { cameraEye, createCamera } from '../camera';
import { camera, disposePasses, drawLines, inked, lerp3, offset, screen, unit } from './pass.fixture';

afterEach(disposePasses);

const INK = [1, 1, 1, 1] as const;

/** A level camera, and the point `depth` in front of it and `right` to the right. */
const level = createCamera({ target: { x: 0, y: 0, z: 0 }, distance: 6 });
function ahead(depth: number, right: number): Vec3 {
  const eye = cameraEye(level);
  const forward = normalize(sub(level.target, eye));
  const side = normalize(cross(forward, { x: 0, y: 1, z: 0 }));
  return add(add(eye, scale(forward, depth)), scale(side, right));
}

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

  it('runs the shaft of a segment coming at the camera on into its head, with no gap', () => {
    const tail = ahead(8, -2.76);
    const tip = ahead(2, 0.69);
    const px = drawLines([{ runs: [{ points: [tail, tip] }], color: INK, width: 4 }], { cam: level });
    const st = screen(tip, level);
    const back = unit(st, screen(tail, level));
    for (let along = 2; along <= 60; along += 2) expect(inked(px, offset(st, back, along, 0)), `${along} px back`).toBe(true);
  });
});
