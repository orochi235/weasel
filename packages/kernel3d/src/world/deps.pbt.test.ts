/**
 * The 3D pose descriptor: a screen drag carries the point under a node's anchor with the pointer on the node's own
 * level, at its height, as far as the camera draws that level; an identity remap changes nothing and any remap keeps the
 * depth, wherever the node's box stands about its origin; and a screen box read back as a pose sits at its template's
 * depth and draws as that box, or where none does, has it for an outline across the view plane there, or sits inside one
 * too thin for any outline to be.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { IDENTITY_POSE_COMPOSITION, createScene } from '@weasel-js/core';
import { dot, intersectRayPlane, len, normalize, pointOnRay, sub, add, type Aabb, type Vec3 } from '@weasel-js/geom/3d';
import { cameraBasis, cameraEye, createCamera } from '../orbit/camera';
import { createPoseDescriptor } from './deps';
import { isFinite3, maxDiff3, pose, runs, tally, timeoutFor, v3, viewport } from '../pbt.fixture';
import { UNIT_CUBE, aabbOfPose, type Pose3 } from '../projection/pose3';
import { castOntoPlane, projectPoint, rayAt, type Viewport3d } from '../projection/project';
import type { World3d } from './world';

const RUNS = 300;
const T = timeoutFor(RUNS, 3);
const UP: Vec3 = { x: 0, y: 1, z: 0 };

function worldOf(vp: Viewport3d): World3d<object, 'solids'> {
  const scene = createScene<object, 'solids', Pose3>({ composition: IDENTITY_POSE_COMPOSITION, systemLayers: [{ id: 'solids' }] });
  return { scene, viewport: () => vp };
}

const forward = (vp: Viewport3d): Vec3 => normalize(sub(vp.camera.target, cameraEye(vp.camera)));
const depthOf = (vp: Viewport3d, p: Vec3): number => dot(sub(p, cameraEye(vp.camera)), forward(vp));

const AXES = ['x', 'y', 'z'] as const;
/** How far a box of `extents` reaches across the direction `v`. */
const spanOf = (extents: Vec3, v: Vec3): number => AXES.reduce((n, a) => n + extents[a] * Math.abs(v[a]), 0);

/**
 * Whether some box of `1`, `r²` and, down the axis `forward` lies most along, `r` has the proportions `w` by `h`
 * across `right` and `up`, found by trying every size of `r`: between one too wide and one too tall there is one.
 */
function someBoxHasShape(w: number, h: number, { right, up, forward }: { right: Vec3; up: Vec3; forward: Vec3 }): boolean {
  const d = AXES.reduce((m, a) => (Math.abs(forward[a]) > Math.abs(forward[m]) ? a : m), AXES[0]);
  const [p, q] = AXES.filter((a) => a !== d) as ['x' | 'y' | 'z', 'x' | 'y' | 'z'];
  const signs = new Set<number>();
  for (let k = -60; k <= 60; k++) {
    const r = 10 ** (k / 4);
    const box = { [p]: 1, [q]: r * r, [d]: r } as unknown as Vec3;
    const [wide, tall] = [h * spanOf(box, right), w * spanOf(box, up)];
    if (Math.abs(wide - tall) > 1e-9 * (wide + tall)) signs.add(Math.sign(wide - tall));
  }
  return signs.size === 2;
}

/** A pose standing in front of the camera, near its target. */
const posed = fc.tuple(viewport, pose(), v3(5)).map(([vp, p, off]) => ({ vp, p: { ...p, position: add(vp.camera.target, off) } }));
const d = fc.double({ min: -300, max: 300, noNaN: true });

describe('createPoseDescriptor, property', () => {
  it('drags the point under the anchor with the pointer on the node\'s level as far as it is drawn, keeping its height', async () => {
    const seen = tally();
    await fc.assert(fc.property(posed, d, d, ({ vp, p }, dx, dy) => {
      const desc = createPoseDescriptor(worldOf(vp));
      const out = desc.translate!(p, dx, dy);
      expect(isFinite3(out.position)).toBe(true);
      expect(out.position.y).toBe(p.position.y);
      expect(out.rotation).toEqual(p.rotation);
      expect(out.scale).toEqual(p.scale);
      if (dx === 0 && dy === 0) expect(out.position).toEqual(p.position);
      const b = desc.getBounds(p);
      const from = { x: b.x + b.width / 2, y: b.y + b.height / 2 };
      const ray = rayAt(vp, from);
      const t = ray && intersectRayPlane(ray, UP, p.position.y);
      if (!ray || t === null || out.position === p.position) return;
      const moved = add(pointOnRay(ray, t), sub(out.position, p.position));
      const s = projectPoint(moved, vp);
      if (!s) return;
      const tol = 1e-5 * (1 + vp.width + vp.height + Math.abs(dx) + Math.abs(dy));
      const to = rayAt(vp, { x: from.x + dx, y: from.y + dy });
      const end = to && intersectRayPlane(to, UP, p.position.y);
      // The far plane is at 1; a node already past it may go as far as it is.
      const drawn = end !== null && end <= Math.max(1, t);
      if (drawn) seen.count('dragged');
      // Held, it stopped somewhere along the drag.
      const along = drawn ? 1 : Math.min(1, Math.max(0, ((s.x - from.x) * dx + (s.y - from.y) * dy) / (dx * dx + dy * dy)));
      expect(Math.abs(s.x - (from.x + dx * along))).toBeLessThanOrEqual(tol);
      expect(Math.abs(s.y - (from.y + dy * along))).toBeLessThanOrEqual(tol);
    }), runs(RUNS));
    seen.atLeast('dragged', 25);
  }, T);

  it('leaves a pose where it was under a remap from a box to itself (shrunk)', () => {
    const vp: Viewport3d = { camera: createCamera({ distance: 0.5, fov: 0.2 }), width: 20, height: 20, originY: -223 };
    const p: Pose3 = { position: { x: 0, y: 0, z: 0 }, rotation: [0, 0, 0, 1], scale: { x: 0.1, y: 0.1, z: 0.1 } };
    const box = { x: 0, y: 299.99999999494474, width: 0, height: 0 };
    expect(createPoseDescriptor(worldOf(vp)).remapBounds!(p, box, box).position).toEqual(p.position);
  });

  it('changes nothing under an identity remap, and keeps the depth under any', async () => {
    const rect = fc.record({ x: d, y: d, width: fc.double({ min: 0, max: 500, noNaN: true }), height: fc.double({ min: 0, max: 500, noNaN: true }) });
    const local = fc.constantFrom<Aabb>(UNIT_CUBE, { min: { x: -0.5, y: 0, z: 1 }, max: { x: 0.5, y: 2, z: 1.5 } });
    await fc.assert(fc.property(posed, rect, rect, local, ({ vp, p }, src, dst, own) => {
      const world: World3d<object, 'solids'> = { ...worldOf(vp), bounds: (node) => aabbOfPose(node.pose, own) };
      const desc = createPoseDescriptor(world).forNode!({ kind: 'mark', layer: 'solids', pose: p, data: {} } as never);
      const same = desc.remapBounds!(p, src, src);
      expect(maxDiff3(same.position, p.position)).toBe(0);
      expect(same.scale).toEqual(p.scale);
      const out = desc.remapBounds!(p, src, dst);
      expect(isFinite3(out.position) && isFinite3(out.scale)).toBe(true);
      const depth = depthOf(vp, p.position);
      // Scaling about the box's center multiplies the rounding in how far that is from the position.
      const { position: at, scale: by } = p;
      const rounding = 4 * Number.EPSILON * (Math.hypot(at.x, at.y, at.z) + Math.hypot(by.x, by.y, by.z)) * Math.abs(out.scale.x / by.x);
      expect(Math.abs(depthOf(vp, out.position) - depth)).toBeLessThanOrEqual(rounding + 1e-9 * (1 + Math.abs(depth) + Math.abs(out.position.x) + Math.abs(out.position.y) + Math.abs(out.position.z)));
    }), runs(RUNS));
  }, T);

  it('reads a screen box as a pose at its template\'s depth that draws as the box, or whose outline there is or fits in it', async () => {
    const seen = tally();
    const frac = fc.double({ min: 0.05, max: 0.95, noNaN: true });
    await fc.assert(fc.property(posed, frac, frac, frac, frac, ({ vp, p }, a, b, c, e) => {
      const ox = vp.originX ?? 0;
      const oy = vp.originY ?? 0;
      const bounds = {
        x: ox + Math.min(a, b) * vp.width, y: oy + Math.min(c, e) * vp.height,
        width: Math.abs(a - b) * vp.width, height: Math.abs(c - e) * vp.height,
      };
      if (depthOf(vp, p.position) <= vp.camera.near * 2) return;
      const desc = createPoseDescriptor(worldOf(vp));
      const out = desc.fromBounds!(bounds, p);
      if (out === p) return;
      seen.count('read');
      expect(isFinite3(out.position) && isFinite3(out.scale)).toBe(true);
      const depth = depthOf(vp, p.position);
      expect(Math.abs(depthOf(vp, out.position) - depth)).toBeLessThanOrEqual(1e-9 * (1 + depth + Math.abs(out.position.x) + Math.abs(out.position.y) + Math.abs(out.position.z)));
      const tol = 1e-6 * (1 + vp.width + vp.height + Math.abs(ox) + Math.abs(oy));
      const drawn = desc.getBounds(out);
      if ((['x', 'y', 'width', 'height'] as const).every((side) => Math.abs(drawn[side] - bounds[side]) <= tol)) {
        seen.count('drawn');
        return;
      }
      const middle = projectPoint(out.position, vp)!;
      expect(Math.abs(middle.x - (bounds.x + bounds.width / 2))).toBeLessThanOrEqual(tol);
      expect(Math.abs(middle.y - (bounds.y + bounds.height / 2))).toBeLessThanOrEqual(tol);
      const basis = cameraBasis(vp.camera);
      const corner = (x: number, y: number): Vec3 => castOntoPlane(vp, { x, y }, basis.forward, dot(basis.forward, p.position))!;
      const at = corner(bounds.x, bounds.y);
      const w = len(sub(corner(bounds.x + bounds.width, bounds.y), at));
      const h = len(sub(corner(bounds.x, bounds.y + bounds.height), at));
      const [across, down] = [spanOf(out.scale, basis.right), spanOf(out.scale, basis.up)];
      const slack = 1e-6 * (w + h);
      if (!someBoxHasShape(w, h, basis)) {
        seen.count('fitted');
        expect(across).toBeLessThanOrEqual(w + slack);
        expect(down).toBeLessThanOrEqual(h + slack);
        expect(Math.min(Math.abs(across - w), Math.abs(down - h))).toBeLessThanOrEqual(slack);
        return;
      }
      expect(Math.abs(across - w)).toBeLessThanOrEqual(slack);
      expect(Math.abs(down - h)).toBeLessThanOrEqual(slack);
    }), runs(RUNS));
    seen.atLeast('read', 100);
    seen.atLeast('drawn', 50);
  }, T);
});
