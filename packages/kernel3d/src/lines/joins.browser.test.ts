/**
 * Where two segments of a 3D line meet, drawn under a perspective camera and read back pixel by pixel.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { add, cross, normalize, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { cameraEye, createCamera } from '../camera';
import { disposePasses, drawLines, inked, screen } from './pass.fixture';

afterEach(disposePasses);

const INK = [1, 1, 1, 1] as const;
const level = createCamera({ target: { x: 0, y: 0, z: 0 }, distance: 6 });
const eye = cameraEye(level);
const forward = normalize(sub(level.target, eye));
const right = normalize(cross(forward, { x: 0, y: 1, z: 0 }));

/** The point `depth` in front of the level camera, `x` to its right and `y` above. */
const ahead = (depth: number, x: number, y = 0): Vec3 =>
  add(add(add(eye, scale(forward, depth)), scale(right, x)), { x: 0, y, z: 0 });

describe('the line pass’s joins', () => {
  it('meets a corner whose far neighbor lies behind the eye on one cross section from both sides', () => {
    // A leg from the left to the center, then up the screen toward a point behind the eye.
    const corner = ahead(6, 0);
    const points = [ahead(6, -2), corner, add(add(corner, { x: 0, y: 1, z: 0 }), scale(forward, -10))];
    const px = drawLines([{ runs: [{ points }], color: INK, width: 8, head: null }], { cam: level });
    const c = screen(corner, level);
    // Inside the outer miter, on the incoming leg's side of the bisector.
    expect(inked(px, { x: c.x + 1.2, y: c.y + 3 })).toBe(true);
  });
});
