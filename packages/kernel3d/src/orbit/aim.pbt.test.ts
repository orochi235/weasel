/**
 * A 3D view's aim drawn into a 2D one: its footprint on the ground is a convex outline wound one way with no point
 * twice, every corner on the ground inside what the camera sees and every point of the ground the pane shows inside
 * it; a pan carried through the aim and back leaves the camera where it was, and a pan in a fixed 3D overview carries the grabbed point with the pointer.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { aimSpace2d, type AimPoint } from '@weasel-js/core';
import { add, dot, lerpPoint, normalize, sub } from '@weasel-js/geom/3d';
import { aimOf3d, aimSpace3d, type Aim3d } from './aim';
import { cameraEye, createCamera, MAX_PITCH } from './camera';
import { groundHit } from '../world/ground';
import { maxDiff3, paneAt, paneFractions, runs, tally, timeoutFor, viewport } from '../pbt.fixture';
import { projectPoint, type Viewport3d } from '../projection/project';

const RUNS = 300;
const T = timeoutFor(RUNS, 3);
const UP = { x: 0, y: 1, z: 0 };
const FLAT = aimSpace2d(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 400, height: 300 });

const cross2 = (o: AimPoint, a: AimPoint, b: AimPoint) => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

function inside(poly: readonly AimPoint[], p: AimPoint, tol: number): boolean {
  return poly.every((a, i) => cross2(a, poly[(i + 1) % poly.length]!, p) >= -tol);
}

/** Views looking down at the ground, so it fills some of the pane. */
const downView: fc.Arbitrary<Viewport3d> = fc.tuple(viewport, fc.double({ min: 0.05, max: 1.5, noNaN: true }), fc.double({ min: 20, max: 5000, noNaN: true }))
  .map(([vp, pitch, far]) => ({ ...vp, camera: { ...vp.camera, pitch, far, target: { ...vp.camera.target, y: Math.abs(vp.camera.target.y) / 4 } } }));

describe('aimOf3d drawn into 2D, property', () => {
  it('outlines a convex footprint wound one way, no corner twice, holding the ground the pane shows', async () => {
    const seen = tally();
    await fc.assert(fc.property(downView, fc.array(paneFractions(), { minLength: 1, maxLength: 6 }), (vp, fs) => {
      const out = aimOf3d(vp, 'v').outlineIn(FLAT);
      if (!out) {
        seen.count('none');
        return;
      }
      seen.count(`corners:${Math.min(out.length, 6)}`);
      const scale = Math.max(1, ...out.map((p) => Math.abs(p.x) + Math.abs(p.y)));
      for (let i = 0; i < out.length; i++) {
        const a = out[i]!, b = out[(i + 1) % out.length]!;
        expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(1e-9 * scale);
      }
      // Wound counterclockwise in the 2D world's x and y, and convex: every turn the same way.
      const turns = out.map((a, i) => cross2(a, out[(i + 1) % out.length]!, out[(i + 2) % out.length]!));
      for (const t of turns) expect(t).toBeGreaterThanOrEqual(-1e-9 * scale * scale);
      for (const f of fs) {
        const hit = groundHit(vp, paneAt(vp, f), UP);
        if (!hit) continue;
        const eye = cameraEye(vp.camera);
        const depth = dot(sub(hit, eye), normalize(sub(vp.camera.target, eye)));
        if (depth > vp.camera.far * 0.999 || depth < vp.camera.near * 1.001) continue;
        seen.count('shown');
        expect(inside(out, { x: hit.x, y: hit.z }, 1e-7 * scale * scale)).toBe(true);
      }
      for (const p of out) {
        // A corner where the near plane meets the ground lies on that plane, which rounding puts either side of.
        const s = projectPoint({ x: p.x, y: 0, z: p.y }, vp);
        if (!s) continue;
        seen.count('corner drawn');
        const tol = 1e-5 * (vp.width + vp.height);
        expect(s.x).toBeGreaterThanOrEqual((vp.originX ?? 0) - tol);
        expect(s.x).toBeLessThanOrEqual((vp.originX ?? 0) + vp.width + tol);
        expect(s.y).toBeGreaterThanOrEqual((vp.originY ?? 0) - tol);
        expect(s.y).toBeLessThanOrEqual((vp.originY ?? 0) + vp.height + tol);
      }
    }), runs(RUNS));
    seen.atLeast('corners:4', 30);
    seen.atLeast('shown', 100);
    seen.atLeast('corner drawn', 300);
  }, T);

  it('pans its camera by the move in the 2D world, and back by the opposite one', async () => {
    await fc.assert(fc.property(downView, fc.record({ x: fc.double({ min: -500, max: 500, noNaN: true }), y: fc.double({ min: -500, max: 500, noNaN: true }) }),
      fc.record({ x: fc.double({ min: -500, max: 500, noNaN: true }), y: fc.double({ min: -500, max: 500, noNaN: true }) }),
      (vp, from, to) => {
        const aim = aimOf3d(vp, 'v');
        const moved = aim.pannedIn(FLAT, from, to) as Aim3d | null;
        expect(moved).not.toBeNull();
        const c = moved!.viewport.camera;
        const tol = 1e-12 * (1 + Math.abs(from.x) + Math.abs(from.y) + Math.abs(to.x) + Math.abs(to.y) + 100);
        expect(maxDiff3(c.target, { x: vp.camera.target.x + to.x - from.x, y: vp.camera.target.y, z: vp.camera.target.z + to.y - from.y })).toBeLessThanOrEqual(tol);
        const back = moved!.pannedIn(FLAT, to, from) as Aim3d;
        expect(maxDiff3(back.viewport.camera.target, vp.camera.target)).toBeLessThanOrEqual(2 * tol);
      }), runs(RUNS));
  }, T);

  it('carries a grabbed point of the far rectangle under the pointer in a fixed 3D overview', async () => {
    await fc.assert(fc.property(viewport, paneFractions(), paneFractions(), (vp, grabbed, shift) => {
      const source = { ...vp, camera: createCamera({
        distance: vp.camera.distance, pitch: MAX_PITCH, yaw: vp.camera.yaw, far: vp.camera.distance * 2,
      }) };
      const overview = { ...vp, camera: createCamera({ distance: source.camera.distance * 4, pitch: MAX_PITCH }) };
      const space = aimSpace3d(overview, 'overview');
      const aim = aimOf3d(source, 'source');
      const [a, b, c, d] = aim.extent.far;
      const point = lerpPoint(lerpPoint(a, b, grabbed.fx), lerpPoint(d, c, grabbed.fx), grabbed.fy);
      const projected = projectPoint(point, overview)!;
      const from = { x: projected.x - (overview.originX ?? 0), y: projected.y - (overview.originY ?? 0) };
      const to = { x: from.x + (shift.fx - 0.5) * 20, y: from.y + (shift.fy - 0.5) * 20 };
      const moved = aim.pannedIn(space, from, to) as Aim3d;
      const delta = sub(moved.viewport.camera.target, source.camera.target);
      expect(delta.y).toBeCloseTo(0, 9);
      const got = projectPoint(add(point, delta), overview)!;
      expect(got.x - (overview.originX ?? 0)).toBeCloseTo(to.x, 6);
      expect(got.y - (overview.originY ?? 0)).toBeCloseTo(to.y, 6);
    }), runs(RUNS));
  }, T);
});
