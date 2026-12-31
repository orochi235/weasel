import { aimSpace2d, type AimSpace } from '@weasel-js/core';
import { describe, expect, it } from 'vitest';
import { aimOf3d, aimSpace3d, cameraOfAim3d, type Aim3d } from './aim';
import { createCamera, MAX_PITCH } from './camera';
import { projectPoint, type Viewport3d } from '../projection/project';

const VP: Viewport3d = { camera: createCamera({}), width: 200, height: 100 };
const FLAT = aimSpace2d(null, { x: 0, y: 0, scale: { x: 1, y: 1 } }, { width: 400, height: 300 });
/** A z-up world. */
const Z_UP = { up: { x: 0, y: 0, z: 1 } };
/** A hair short of looking straight down its world's up, where `lookAt` would degenerate. */
const TOP: Viewport3d = { ...VP, camera: createCamera({ pitch: Math.PI / 2 - 1e-6 }) };
/** Looking down at the y-up ground, centered on (1, 0, 2). */
const DOWN: Viewport3d = { ...VP, camera: createCamera({ pitch: MAX_PITCH, target: { x: 1, y: 0, z: 2 } }) };
const PANE_CORNERS = [[0, 0], [200, 0], [200, 100], [0, 100]] as const;

describe('aimOf3d', () => {
  it('outlines its own pane at the frame corners', () => {
    const out = aimOf3d(VP, 'p').outlineIn(aimSpace3d(VP, 'p'))!;
    [[0, 0], [200, 0], [200, 100], [0, 100]].forEach(([x, y], i) => {
      expect(out[i]!.x).toBeCloseTo(x!, 6);
      expect(out[i]!.y).toBeCloseTo(y!, 6);
    });
  });
  it('outlines its footprint on the y = 0 ground in a 2D space, the 2D x and y along world x and z', () => {
    const out = aimOf3d(DOWN, 'p').outlineIn(FLAT)!;
    expect(out).toHaveLength(4);
    const drawn = out.map((p) => projectPoint({ x: p.x, y: 0, z: p.y }, DOWN)!);
    for (const [x, y] of PANE_CORNERS) {
      expect(drawn.some((d) => Math.hypot(d.x - x, d.y - y) < 1e-6)).toBe(true);
    }
  });
  it('outlines its footprint on z = 0 in a 2D space when z is up', () => {
    const out = aimOf3d(TOP, 'p', Z_UP).outlineIn(FLAT)!;
    const xs = out.map((p) => p.x), ys = out.map((p) => p.y);
    expect(Math.min(...xs)).toBeCloseTo(-8.2843, 3); expect(Math.max(...xs)).toBeCloseTo(8.2843, 3);
    expect(Math.min(...ys)).toBeCloseTo(-4.1421, 3); expect(Math.max(...ys)).toBeCloseTo(4.1421, 3);
  });
  it('outlines the part of the ground it sees when the ground runs off past its far plane or its horizon', () => {
    // Grazing z = 0 at about 10 degrees, so the pane's far side looks past it.
    const grazing: Viewport3d = { ...VP, camera: createCamera({ pitch: 0.17, far: 60 }) };
    const out = aimOf3d(grazing, 'p', Z_UP).outlineIn(FLAT)!;
    expect(out.length).toBeGreaterThanOrEqual(3);
    // The camera's target, the origin, is in view, so the outline holds it.
    let winding = 0;
    out.forEach((a, i) => {
      const b = out[(i + 1) % out.length]!;
      winding += Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y);
    });
    expect(Math.abs(winding)).toBeCloseTo(2 * Math.PI, 6);
    // Nothing past the far plane: every point within `far` of the eye.
    const eye = aimOf3d(grazing, 'p', Z_UP).extent.eye;
    for (const p of out) expect(Math.hypot(p.x - eye.x, p.y - eye.y, eye.z)).toBeLessThanOrEqual(60 / Math.cos(Math.PI / 4) + 1e-6);
  });
  it('answers null in a 2D space behind it', () => {
    // Below the ground and looking further down.
    const away = { ...VP, camera: createCamera({ target: { x: 0, y: 0, z: -40 }, pitch: 1.2 }) };
    expect(aimOf3d(away, 'p', Z_UP).outlineIn(FLAT)).toBeNull();
  });
  it('pans its camera target across the ground by the world distance in a 2D space', () => {
    const moved = aimOf3d(DOWN, 'p').pannedIn(FLAT, { x: 0, y: 0 }, { x: 1, y: 2 }) as Aim3d;
    expect(cameraOfAim3d(moved).target).toEqual({ x: 2, y: 0, z: 4 });
  });
  it('pans along x and y when z is up', () => {
    const moved = aimOf3d(VP, 'p', Z_UP).pannedIn(FLAT, { x: 0, y: 0 }, { x: 1, y: 0 }) as Aim3d;
    expect(cameraOfAim3d(moved).target).toEqual({ x: 1, y: 0, z: 0 });
  });
  it('takes the viewport’s own up when no option names one', () => {
    const zUp = { ...VP, up: Z_UP.up };
    expect(aimOf3d(zUp, 'p').outlineIn(FLAT)).toEqual(aimOf3d(VP, 'p', Z_UP).outlineIn(FLAT));
    expect(aimSpace3d(zUp, null).unproject({ x: 100, y: 80 })).toEqual(aimSpace3d(VP, null, Z_UP).unproject({ x: 100, y: 80 }));
  });

  it('meets the y = 0 ground for an up with no direction, as the camera reads one', () => {
    for (const up of [{ x: 0, y: 0, z: 0 }, { x: NaN, y: 1, z: 0 }, { x: 0, y: Infinity, z: 0 }]) {
      const want = aimOf3d(DOWN, 'p').outlineIn(FLAT);
      expect(want).not.toBeNull();
      expect(aimOf3d({ ...DOWN, up }, 'p').outlineIn(FLAT)).toEqual(want);
      expect(aimOf3d(DOWN, 'p', { up }).outlineIn(FLAT)).toEqual(want);
      const center = aimSpace3d(DOWN, null, { up }).unproject({ x: 100, y: 50 })!;
      expect(center.x).toBeCloseTo(1, 6);
      expect(center.y).toBeCloseTo(2, 6);
    }
  });

  it('outlines nothing for a pane with no width', () => {
    const collapsed = aimOf3d({ ...VP, width: 0 }, 'p');
    const overview = aimSpace3d({ ...VP, camera: createCamera({ distance: 30, yaw: 1 }) }, null);
    expect(collapsed.outlineIn(overview)).toBeNull();
    expect(collapsed.outlineIn(FLAT)).toBeNull();
  });

  it('names the view it was read in', () => {
    expect(aimOf3d(VP, 'p').viewId).toBe('p');
  });

  it('lays its corners on the near and far planes, top-left first, clockwise', () => {
    const { eye, near, far } = aimOf3d(VP, 'p').extent;
    expect(eye).toEqual({ x: 0, y: 0, z: 10 });
    for (const c of near) expect(10 - c.z).toBeCloseTo(VP.camera.near, 6);
    for (const c of far) expect(10 - c.z).toBeCloseTo(VP.camera.far, 6);
    for (const quad of [near, far]) {
      const [tl, tr, br, bl] = quad;
      expect(tl.x).toBeLessThan(0); expect(tl.y).toBeGreaterThan(0);
      expect(tr.x).toBeGreaterThan(0); expect(tr.y).toBeGreaterThan(0);
      expect(br.x).toBeGreaterThan(0); expect(br.y).toBeLessThan(0);
      expect(bl.x).toBeLessThan(0); expect(bl.y).toBeLessThan(0);
    }
  });
  it('answers null when a corner does not project', () => {
    const stub = (kind: string): AimSpace => {
      let n = 0;
      return { viewId: null, kind, size: { width: 1, height: 1 }, project: () => (n++ === 2 ? null : { x: 0, y: 0 }), unproject: () => null };
    };
    expect(aimOf3d(VP, 'p').outlineIn(stub('3d'))).toBeNull();
    expect(aimOf3d(VP, 'p').outlineIn(stub('2d'))).toBeNull();
  });
});

describe('aimSpace3d', () => {
  const PANE: Viewport3d = { ...VP, originX: 50, originY: 20 };
  const MID = { x: 100, y: 50 };
  it('projects in frame px, from the pane top-left', () => {
    const p = aimSpace3d(PANE, 'p').project({ x: 0, y: 0 })!;
    expect(p.x).toBeCloseTo(100, 6);
    expect(p.y).toBeCloseTo(50, 6);
  });
  it('projects a 2D point from the ground, its y along world z', () => {
    const p = aimSpace3d(DOWN, 'p').project({ x: 1, y: 2 })!;
    expect(p.x).toBeCloseTo(MID.x, 6);
    expect(p.y).toBeCloseTo(MID.y, 6);
  });
  it('unprojects frame px onto the ground as a 2D point, world z as its y', () => {
    const w = aimSpace3d(DOWN, 'p').unproject(MID)!;
    expect(w.x).toBeCloseTo(1, 6);
    expect(w.y).toBeCloseTo(2, 6);
    expect(w.z).toBeCloseTo(0, 6);
  });
  it('unprojects frame px onto z = 0 through a pane with an origin when z is up', () => {
    const w = aimSpace3d({ ...TOP, originX: 50, originY: 20 }, 'p', Z_UP).unproject(MID)!;
    expect(w.x).toBeCloseTo(0, 6);
    expect(w.y).toBeCloseTo(0, 6);
    expect(w.z).toBeCloseTo(0, 6);
  });
  it('measures height along `up` when `up` is -y', () => {
    const down = { up: { x: 0, y: -1, z: 0 } };
    const above = aimSpace3d(DOWN, 'p', down).project({ x: 1, y: 2, z: 3 })!;
    const there = projectPoint({ x: 1, y: -3, z: 2 }, { ...DOWN, ...down })!;
    expect(above.x).toBeCloseTo(there.x, 6);
    expect(above.y).toBeCloseTo(there.y, 6);
    const hit = aimSpace3d(DOWN, 'p', down).unproject(MID)!;
    expect(hit.z).toBe(0);
  });

  it('projects a point back where it unprojected from in a world whose up leans off every axis', () => {
    const tilt = { up: { x: 0, y: 1, z: 1 } };
    const space = aimSpace3d({ ...VP, camera: createCamera({ pitch: 1 }) }, null, tilt);
    const at = space.unproject({ x: 120, y: 40 })!;
    const px = space.project(at)!;
    expect(px.x).toBeCloseTo(120, 6);
    expect(px.y).toBeCloseTo(40, 6);
  });

  it('unprojects to null where the ray runs parallel to the ground', () => {
    expect(aimSpace3d(VP, 'p').unproject(MID)).toBeNull();
  });
  it('declines to pan when the destination ray is parallel to the grabbed point\'s level plane', () => {
    expect(aimOf3d(VP, 'p').pannedIn(aimSpace3d(VP, 'p'), MID, MID)).toBeNull();
  });
});

it('pans the drawn far rectangle at its depth in a 3D overview', () => {
  const source = { ...VP, camera: createCamera({ distance: 10, pitch: MAX_PITCH, far: 20 }) };
  const overview = { ...VP, camera: createCamera({ distance: 30, pitch: MAX_PITCH }) };
  const space = aimSpace3d(overview, 'overview');
  const aim = aimOf3d(source, 'source');
  const from = aim.outlineIn(space)![0]!;
  const to = { x: from.x + 40, y: from.y };
  const moved = aim.pannedIn(space, from, to)!;
  const got = moved.outlineIn(space)![0]!;
  expect(got.x).toBeCloseTo(to.x, 5);
  expect(got.y).toBeCloseTo(to.y, 5);
});
