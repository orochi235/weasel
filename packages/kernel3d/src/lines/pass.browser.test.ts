/**
 * The line pass under a perspective camera, read back pixel by pixel: a trim
 * leaves only its window, the head is wider than the shaft at the window's
 * front, a segment with an end behind the eye is clipped at the near plane,
 * and neither that nor a head longer than its last segment throws a triangle
 * across the screen.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Vec3 } from '@weasel-js/geom/3d';
import { cameraEye, projectPoint, type Line3 } from '@weasel-js/kernel3d';
import { H, W, at, camera, disposePasses, drawLines, inked, offset, painted, screen, unit, type P } from './testing/drawLines';

const viewport = { camera, width: W, height: H };
afterEach(disposePasses);
const draw = (lines: Line3[]) => drawLines(lines);

const BENT: Vec3[] = [{ x: -2, y: 0, z: 0 }, { x: 0, y: 0, z: 1.2 }, { x: 2, y: 0, z: 0 }];

describe('the line pass', () => {
  it('draws only the trimmed window, with the head at its front wider than the shaft', () => {
    const px = draw([{ runs: [{ points: BENT }], color: [1, 0.2, 0.1, 1], width: 4, trim: { start: 0.2, end: 0.8 } }]);
    expect(inked(px, screen(at(BENT, 0.5)))).toBe(true);
    expect(inked(px, screen(at(BENT, 0.3)))).toBe(true);
    expect(inked(px, screen(at(BENT, 0.08)))).toBe(false);
    expect(inked(px, screen(at(BENT, 0.95)))).toBe(false);

    const tip = screen(at(BENT, 0.8));
    const back = unit(tip, screen(at(BENT, 0.7)));
    // 10 px back from the tip the head is 10 * 7/16 = 4.4 px either side; the shaft is 2.
    expect(inked(px, offset(tip, back, 10, 3.2))).toBe(true);
    expect(inked(px, offset(tip, back, 10, -3.2))).toBe(true);
    const mid = screen(at(BENT, 0.3));
    const along = unit(mid, screen(at(BENT, 0.25)));
    expect(inked(px, offset(mid, along, 0, 3.2))).toBe(false);
    expect(inked(px, offset(mid, along, 0, 1))).toBe(true);
  });

  it('draws a segment running through the eye as no more than a dot, never across the screen', () => {
    const eye = cameraEye(camera);
    const behind = { x: eye.x * 1.5, y: eye.y * 1.5, z: eye.z * 1.5 };
    const px = draw([{ runs: [{ points: [{ x: 0, y: 0, z: 0 }, behind] }], color: [1, 1, 1, 1], width: 6 }]);
    const center = screen({ x: 0, y: 0, z: 0 });
    expect(painted(px).filter((p) => Math.hypot(p.x - center.x, p.y - center.y) > 8)).toEqual([]);
  });

  it('draws the stretch of a segment in front of the eye when its other end is behind it', () => {
    const eye = cameraEye(camera);
    const from: Vec3 = { x: 0, y: 0.6, z: 0 };
    const to: Vec3 = { x: eye.x * 1.5, y: eye.y * 1.5 + 0.6, z: eye.z * 1.5 };
    const px = draw([{ runs: [{ points: [from, to] }], color: [1, 1, 1, 1], width: 6 }]);
    const along = (f: number): Vec3 => ({ x: from.x + (to.x - from.x) * f, y: from.y + (to.y - from.y) * f, z: from.z + (to.z - from.z) * f });
    const seen = [0.1, 0.25, 0.4].map((f) => projectPoint(along(f), viewport))
      .filter((p): p is P => p !== null && p.x >= 0 && p.x < W && p.y >= 0 && p.y < H);
    expect(seen.length).toBeGreaterThan(0);
    for (const p of seen) expect(inked(px, p)).toBe(true);
  });

  it('aims a head longer than its last segment from a head’s length back along the run, inside the line’s reach', () => {
    const points: Vec3[] = [{ x: -2, y: 0, z: 0.5 }, { x: 1.99, y: 0, z: -0.3 }, { x: 2, y: 0, z: -0.3 }];
    const px = draw([{ runs: [{ points }], color: [0.2, 0.6, 1, 1], width: 8 }]);
    const ends = points.map((p) => screen(p));
    const reach = 40;
    const box = {
      x0: Math.min(...ends.map((p) => p.x)) - reach, x1: Math.max(...ends.map((p) => p.x)) + reach,
      y0: Math.min(...ends.map((p) => p.y)) - reach, y1: Math.max(...ends.map((p) => p.y)) + reach,
    };
    const stray = painted(px).filter((p) => p.x < box.x0 || p.x > box.x1 || p.y < box.y0 || p.y > box.y1);
    expect(stray).toEqual([]);
    // The head, 32 px long, is aimed from the point that far back along the run, which lies on the long middle segment.
    const tip = ends[2];
    const back = unit(ends[2], ends[0]);
    expect(inked(px, offset(tip, back, 16, 0))).toBe(true);
    expect(inked(px, offset(tip, back, 16, 5))).toBe(true);
  });
});
