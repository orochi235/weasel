/**
 * The arrowhead and where the shaft stops under it, drawn under a perspective camera and read back pixel by pixel.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { add, cross, normalize, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { cameraEye, createCamera } from '../camera';
import { camera, depthOf, disposePasses, drawLines, inked, lerp3, offset, screen, unit, type P } from './testing/drawLines';

afterEach(disposePasses);

const INK = [1, 1, 1, 1] as const;

/** A level camera, and the point `depth` in front of it, `right` to the right and `up` above. */
const level = createCamera({ target: { x: 0, y: 0, z: 0 }, distance: 6 });
function ahead(depth: number, right: number, up = 0): Vec3 {
  const eye = cameraEye(level);
  const forward = normalize(sub(level.target, eye));
  const side = normalize(cross(forward, { x: 0, y: 1, z: 0 }));
  return add(add(add(eye, scale(forward, depth)), scale(side, right)), { x: 0, y: up, z: 0 });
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

  it('aims the head across a sharp bend near the tip from a head’s length back, so it meets the shaft', () => {
    // At depth 6 a unit is about 24 px: a 100 px leg, then 4 px straight up to the tip.
    const corner = ahead(6, 2.07);
    const points = [ahead(6, -2.07), corner, ahead(6, 2.07, 0.165)];
    const px = drawLines([{ runs: [{ points }], color: INK, width: 4 }], { cam: level });
    const sc = screen(corner, level);
    const back = unit(sc, screen(points[0]!, level));
    // The shaft stops 10.4 px before the corner; the head, aimed along the bend, takes over from there.
    for (const along of [6, 8]) expect(inked(px, offset(sc, back, along, 0)), `${along} px before the corner`).toBe(true);
  });

  it('depth-tests the head’s base at the arrow’s depth there, not the tip’s', () => {
    const tail = ahead(3, -1);
    const tip = ahead(9, 2.5);
    const st = screen(tip, level);
    const base = pointPxBack(tail, tip, 16);
    const plane = (depthOf(base, level) + depthOf(tip, level)) / 2;
    const px = drawLines([{ runs: [{ points: [tail, tip] }], color: INK, width: 4 }], { cam: level, depth: plane });
    const back = unit(st, screen(tail, level));
    // Beside the shaft, inside the head's near half: in front of the plane.
    expect(inked(px, offset(st, back, 12, 3.5))).toBe(true);
    expect(inked(px, offset(st, back, 12, -3.5))).toBe(true);
    expect(inked(px, offset(st, back, 1, 0))).toBe(false);
  });

  it('draws the head of an arrow whose tip lies past the far plane up to that plane', () => {
    const far = createCamera({ ...level, far: 8 });
    const tail = ahead(3, -1);
    const tip = ahead(8.3, 2.5);
    const px = drawLines([{ runs: [{ points: [tail, tip] }], color: INK, width: 4 }], { cam: far });
    const st = screen(tip, far);
    const back = unit(st, screen(tail, far));
    for (const along of [4, 6, 8, 10, 12]) expect(inked(px, offset(st, back, along, 0)), `${along} px back`).toBe(true);
  });
});

/** The point on the segment `tail`–`tip` that lies `px` pixels back from `tip` on the level camera's screen. */
function pointPxBack(tail: Vec3, tip: Vec3, px: number): Vec3 {
  const st: P = screen(tip, level);
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    const s = screen(lerp3(tip, tail, mid), level);
    if (Math.hypot(s.x - st.x, s.y - st.y) < px) lo = mid;
    else hi = mid;
  }
  return lerp3(tip, tail, lo);
}
