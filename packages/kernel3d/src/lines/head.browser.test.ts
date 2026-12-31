/**
 * The arrowhead and where the shaft stops under it, drawn under a perspective camera and read back pixel by pixel.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Vec3 } from '@weasel-js/geom/3d';
import { cameraEye, createCamera } from '../orbit/camera';
import { HEAD } from './head';
import {
  ahead, camera, depthOf, disposePasses, drawLines, inked, lerp3, level, offset, screen, unit, type P,
} from './testing/drawLines';

afterEach(disposePasses);

const INK = [1, 1, 1, 1] as const;

describe('the line pass’s head', () => {
  it('gives a long run its whole head where its last segment is seen end-on, or nearly', () => {
    const a: Vec3 = { x: -2, y: 0, z: 0 };
    const b: Vec3 = { x: 1, y: 0, z: 0.5 };
    const endOn = lerp3(cameraEye(camera), b, 1.05);
    for (const c of [endOn, { ...endOn, x: endOn.x + 0.02 }]) {
      const px = drawLines([{ runs: [{ points: [a, b, c] }], color: INK, width: 4 }]);
      const st = screen(c);
      const back = unit(st, screen(a));
      // 12 px back the 16 px head is 5.25 px either side; 30 px back the shaft is its full 2.
      expect(inked(px, offset(st, back, 12, 4)), 'the head').toBe(true);
      expect(inked(px, offset(st, back, 12, -4)), 'the head').toBe(true);
      expect(inked(px, offset(st, back, 30, 1.5)), 'a full-width shaft').toBe(true);
      expect(inked(px, offset(st, back, 30, 3)), 'no wider than its width').toBe(false);
    }
  });

  it('caps the head at its share of the run on screen where an early segment is seen nearly end-on', () => {
    // A leg 24 units deep that shows 1 px, then 20 px across to the tip: 21 px of run, so a 10.5 px head.
    const b = ahead(6, 0);
    const tip = ahead(6, 0.83);
    const px = drawLines([{ runs: [{ points: [ahead(30, 0.2), b, tip] }], color: INK, width: 4 }], { cam: level });
    const st = screen(tip, level);
    const back = unit(st, screen(b, level));
    expect(inked(px, offset(st, back, 6, 2)), 'the capped head').toBe(true);
    expect(inked(px, offset(st, back, 13, 3.5)), 'past the capped head').toBe(false);
    expect(inked(px, offset(st, back, 15, 0)), 'the shaft').toBe(true);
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
    for (const along of [6, 8]) expect(inked(px, offset(sc, back, along, 0)), `${along} px before the corner`).toBe(true);
  });

  it.each([
    { name: 'a vertical retrace', coordinates: [[0, -35], [0, 8], [0, 0]], length: 16, samples: [[4, -13, true]] },
    { name: 'a right angle', coordinates: [[-35, 0], [0, 0], [0, 6]], length: 10, samples: [[-8, 2, true]] },
    { name: 'a horizontal reversal', coordinates: [[-20, 0], [8.5, 0], [1, 0]], length: 16,
      samples: [[1.6, 0, false], [-12, 4, true]] },
  ])('lays the arrowhead on the path at $name', ({ coordinates, length, samples }) => {
    const origin = screen(ahead(6, 0), level);
    const pxPerUnit = screen(ahead(6, 1), level).x - origin.x;
    const points = coordinates.map(([x, y]) => ahead(6, x! / pxPerUnit, y! / pxPerUnit));
    const head = { ...HEAD, lenRatio: length / 2 };
    const px = drawLines([{ runs: [{ points }], color: INK, width: 4, head }], { cam: level });
    for (const [x, y, expected] of samples) {
      expect(inked(px, { x: origin.x + Number(x), y: origin.y - Number(y) })).toBe(expected);
    }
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
