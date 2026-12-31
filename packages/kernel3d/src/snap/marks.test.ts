import { describe, expect, it } from 'vitest';
import type { SnapMark } from '@weasel-js/core';
import type { Vec3 } from '@weasel-js/geom/3d';
import { createCamera } from '../orbit/camera';
import { projectPoint, rayAt, type Viewport3d } from '../projection/project';
import { projectSnapMarks } from './marks';

// The eye is at z = 10, looking down -z.
const VP: Viewport3d = { camera: createCamera({ distance: 10 }), width: 400, height: 300, originX: 20, originY: 30 };
const FRONT: Vec3 = { x: 0.5, y: 0.2, z: 0 };
const ALSO_FRONT: Vec3 = { x: -1, y: 0, z: 1 };
const BEHIND: Vec3 = { x: 0, y: 0, z: 15 };

describe('projectPoint', () => {
  it('is where the ray through that screen point passes', () => {
    const s = { x: 150, y: 120 };
    const ray = rayAt(VP, s)!;
    const p = projectPoint({
      x: ray.origin.x + ray.direction.x * 7, y: ray.origin.y + ray.direction.y * 7, z: ray.origin.z + ray.direction.z * 7,
    }, VP)!;
    expect(p.x).toBeCloseTo(s.x, 9);
    expect(p.y).toBeCloseTo(s.y, 9);
  });

  it('answers null behind the camera', () => {
    expect(projectPoint(BEHIND, VP)).toBeNull();
  });
});

describe('projectSnapMarks', () => {
  it('draws what projects and drops what does not', () => {
    const marks: SnapMark<Vec3>[] = [
      { kind: 'point', at: FRONT, glyph: 'corner' },
      { kind: 'point', at: BEHIND, glyph: 'corner' },
      { kind: 'line', from: FRONT, to: ALSO_FRONT },
      { kind: 'line', from: BEHIND, to: { x: 1, y: 0, z: 16 } },
    ];
    const { lines, points } = projectSnapMarks(marks, VP);
    expect(points).toEqual([{ at: projectPoint(FRONT, VP), glyph: 'corner' }]);
    expect(lines).toEqual([{ from: projectPoint(FRONT, VP), to: projectPoint(ALSO_FRONT, VP) }]);
  });

  it('drops a point mark past the far plane, where the camera draws nothing', () => {
    const vp: Viewport3d = { ...VP, camera: createCamera({ distance: 10, far: 15 }) };
    const marks: SnapMark<Vec3>[] = [
      { kind: 'point', at: { x: 0, y: 0, z: -4 }, glyph: 'corner' },
      { kind: 'point', at: { x: 0, y: 0, z: -6 }, glyph: 'corner' },
    ];
    expect(projectSnapMarks(marks, vp).points).toEqual([{ at: projectPoint({ x: 0, y: 0, z: -4 }, vp), glyph: 'corner' }]);
  });

  it('draws the part of a line in front of the near plane when one end is behind the camera', () => {
    const { lines } = projectSnapMarks([{ kind: 'line', from: FRONT, to: BEHIND }], VP);
    expect(lines).toHaveLength(1);
    const { from, to } = lines[0]!;
    expect(from).toEqual(projectPoint(FRONT, VP));
    // The clipped end lies on the near plane, along the line from FRONT toward BEHIND, so it draws where a point
    // just in front of that plane does.
    const near = VP.camera.near;
    const t = (10 - near - FRONT.z) / (BEHIND.z - FRONT.z);
    const atNear = projectPoint({ x: FRONT.x + (BEHIND.x - FRONT.x) * t * 0.999999, y: FRONT.y + (BEHIND.y - FRONT.y) * t * 0.999999, z: FRONT.z + (BEHIND.z - FRONT.z) * t * 0.999999 }, VP)!;
    expect(Math.hypot(to.x - atNear.x, to.y - atNear.y)).toBeLessThan(1);
  });
});
