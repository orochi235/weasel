/**
 * A kernel3d viewport as a view aim: the frustum its camera shows, drawn into
 * any target view, and the pane itself as a target. Core's aim contract names
 * no 3D type, so this is the side that knows the camera.
 */

import type { AimOutline, AimPoint, AimSpace, ViewAim } from '@weasel-js/core/engine';
import { add, dot, normalize, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { cameraBasis, unitUpFor, type Camera3d } from './camera';
import { fromAimPoint, groundAxes, groundHit, toAimPoint, type GroundAxes } from '../world/ground';
import { castOntoPlane, projectPoint, rayAt, rectOf, type Viewport3d } from '../projection/project';

/** The frustum a camera shows: its eye, and its near and far rectangles, corners clockwise from the top-left as seen. */
export interface Frustum3d {
  eye: Vec3;
  near: readonly [Vec3, Vec3, Vec3, Vec3];
  far: readonly [Vec3, Vec3, Vec3, Vec3];
}

/** A kernel3d view's aim: the frustum its camera sees, with the viewport it was read from. */
export type Aim3d = ViewAim<Frustum3d> & { readonly kind: 'frustum'; readonly viewport: Viewport3d };

/** How a kernel3d view meets a 2D one. */
export interface Aim3dOptions {
  /** The world's up: the axis the camera turns about and the ground, where a 2D world lies, is at right angles to.
   *  `World3d.up`, as `createInsert3dDep` takes it. Default the viewport's own `up`, else `+y`. */
  up?: Vec3;
}

/** `given` turned about the up its aim runs on, as the camera reads one, and the ground at right angles to it. */
function groundedView(given: Viewport3d, opts: Aim3dOptions): { viewport: Viewport3d; up: Vec3; axes: GroundAxes } {
  const up = unitUpFor(opts.up ?? given.up);
  return { viewport: { ...given, up }, up, axes: groundAxes(up) };
}

function paneCorners(viewport: Viewport3d): { x: number; y: number }[] {
  const { x, y, width, height } = rectOf(viewport);
  return [
    { x, y },
    { x: x + width, y },
    { x: x + width, y: y + height },
    { x, y: y + height },
  ];
}

/** The frustum, and whether every corner of the pane cast a ray. One that did not, as through a pane with no area,
 *  stands at the eye, and the frustum outlines nothing. */
function frustumOf(viewport: Viewport3d): { frustum: Frustum3d; cast: boolean } {
  const { camera } = viewport;
  const { eye, forward } = cameraBasis(camera, viewport.up);
  const rays = paneCorners(viewport).map((c) => rayAt(viewport, c));
  const at = (depth: number): Vec3[] =>
    rays.map((ray) => {
      if (!ray) return eye;
      const d = normalize(ray.direction);
      return add(eye, scale(d, depth / dot(d, forward)));
    });
  const frustum = {
    eye,
    near: at(camera.near) as unknown as Frustum3d['near'],
    far: at(camera.far) as unknown as Frustum3d['far'],
  };
  return { frustum, cast: rays.every((ray) => ray !== null) };
}

/**
 * Where the frustum meets the ground, in the 2D world's terms, its edges' crossings wound about their middle: the
 * stretch of the ground the camera sees, cut off at its far plane, so a view with the horizon in it still outlines
 * the ground it shows. `null` when the frustum meets the ground in less than an area.
 */
function footprint(f: Frustum3d, up: Vec3, axes: GroundAxes): AimPoint[] | null {
  const edges: [Vec3, Vec3][] = [];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    edges.push([f.near[i]!, f.near[j]!], [f.far[i]!, f.far[j]!], [f.near[i]!, f.far[i]!]);
  }
  const hits: AimPoint[] = [];
  for (const [a, b] of edges) {
    const ha = dot(a, up), hb = dot(b, up);
    if ((ha > 0 && hb > 0) || (ha < 0 && hb < 0) || ha === hb) continue;
    const hit = toAimPoint(add(a, scale(sub(b, a), ha / (ha - hb))), axes);
    hits.push({ x: hit.x, y: hit.y });
  }
  if (hits.length < 3) return null;
  const cx = hits.reduce((s, p) => s + p.x, 0) / hits.length;
  const cy = hits.reduce((s, p) => s + p.y, 0) / hits.length;
  const around = hits
    .map((p) => ({ p, a: Math.atan2(p.y - cy, p.x - cx) }))
    .sort((u, v) => u.a - v.a)
    .map((u) => u.p)
    .filter((p, i, all) => i === 0 || Math.hypot(p.x - all[i - 1]!.x, p.y - all[i - 1]!.y) > 1e-9);
  return around.length >= 3 ? around : null;
}

function projectAll(space: AimSpace, points: readonly AimPoint[]): AimOutline | null {
  const out: { x: number; y: number }[] = [];
  for (const p of points) {
    const px = space.project(p);
    if (!px) return null;
    out.push(px);
  }
  return out;
}

const AIM_VIEWPORT = Symbol('aim viewport');
type AimSpace3d = AimSpace & { readonly [AIM_VIEWPORT]: Viewport3d };

function panIn3d(
  source: Viewport3d, target: Viewport3d, far: Vec3, up: Vec3,
  from: { x: number; y: number }, to: { x: number; y: number },
): Vec3 | null {
  const { x, y } = rectOf(target);
  const cast = (point: typeof from, normal: Vec3, offset: number) =>
    castOntoPlane(target, { x: point.x + x, y: point.y + y }, normal, offset);
  const { forward } = cameraBasis(source.camera, source.up);
  const grabbed = cast(from, forward, dot(forward, far));
  const landed = grabbed && cast(to, up, dot(up, grabbed));
  return grabbed && landed ? sub(landed, grabbed) : null;
}

/**
 * The aim of view `viewId` (`null`: a surface's root): the frustum `viewport`'s camera sees. Drawn into a 2D view, it
 * outlines its footprint on the ground, the ground's two axes carrying the 2D world's x and y.
 */
export function aimOf3d(given: Viewport3d, viewId: string | null, opts: Aim3dOptions = {}): Aim3d {
  const { viewport, up, axes } = groundedView(given, opts);
  const { frustum: extent, cast } = frustumOf(viewport);
  return {
    viewId,
    kind: 'frustum',
    extent,
    viewport,
    sameViewAfterPan(other) {
      if (other.viewId !== viewId || other.kind !== 'frustum' || !('viewport' in other)) return false;
      const next = (other as Aim3d).viewport;
      const a = viewport.camera;
      const b = next.camera;
      return viewport.width === next.width && viewport.height === next.height
        && next.up?.x === up.x && next.up.y === up.y && next.up.z === up.z
        && a.yaw === b.yaw && a.pitch === b.pitch && a.distance === b.distance && a.fov === b.fov
        && a.near === b.near && a.far === b.far && (a.depth ?? 'standard') === (b.depth ?? 'standard');
    },
    outlineIn(space) {
      if (!cast) return null;
      if (space.kind === '3d') return projectAll(space, extent.far.map((p) => toAimPoint(p, axes)));
      const onGround = footprint(extent, up, axes);
      return onGround && projectAll(space, onGround);
    },
    pannedIn(space, from, to) {
      let delta: Vec3 | null;
      if (space.kind === '3d' && Object.hasOwn(space, AIM_VIEWPORT)) {
        delta = cast ? panIn3d(viewport, (space as AimSpace3d)[AIM_VIEWPORT], extent.far[0], up, from, to) : null;
      } else {
        const a = space.unproject(from);
        const b = space.unproject(to);
        delta = a && b ? sub(fromAimPoint(b, axes), fromAimPoint(a, axes)) : null;
      }
      if (!delta) return null;
      const { camera } = viewport;
      const target = add(camera.target, delta);
      return aimOf3d({ ...viewport, camera: { ...camera, target } }, viewId, opts);
    },
  };
}

/**
 * A 3D pane as a target. Its points are aim points: x and y along the ground's two axes and z, height, along `up`,
 * so a 2D world's points lie on the ground. It projects through `projectPoint` and unprojects onto the ground.
 */
export function aimSpace3d(given: Viewport3d, viewId: string | null, opts: Aim3dOptions = {}): AimSpace {
  const { viewport, up, axes } = groundedView(given, opts);
  const { x: ox, y: oy } = rectOf(viewport);
  const space: AimSpace3d = {
    viewId,
    kind: '3d',
    [AIM_VIEWPORT]: viewport,
    size: { width: viewport.width, height: viewport.height },
    project(p) {
      const s = projectPoint(fromAimPoint(p, axes), viewport);
      return s && { x: s.x - ox, y: s.y - oy };
    },
    unproject(px) {
      const hit = groundHit(viewport, { x: px.x + ox, y: px.y + oy }, up);
      // On the ground by construction: rounding left in a near-axis `up` is no height.
      return hit && { ...toAimPoint(hit, axes), z: 0 };
    },
  };
  return space;
}

/** The camera an aim was read from, which is what a by-value source's writer sets. */
export function cameraOfAim3d(aim: Aim3d): Camera3d {
  return aim.viewport.camera;
}
