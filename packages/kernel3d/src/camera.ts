/**
 * An orbit camera: a target, two angles and a distance. Immutable — every
 * gesture returns a new one, so it can live in instrument state.
 *
 * This is the shape `ViewApi` cannot hold, and the reason the kernel declares a
 * `camera3d` dep of its own rather than reusing the kit's `view`.
 */

import {
  add,
  lookAt,
  multiply,
  normalize,
  perspective,
  scale,
  sub,
  type Mat4,
  type Vec3,
} from '@weasel-js/geom/3d';
import { clamp } from '@weasel-js/geom';
import type { LogDepth } from './logDepth';

/** An orbit camera. The eye sits `distance` world units from `target` at
 *  `yaw`/`pitch`; `fov` is the vertical field of view in radians, and
 *  `near`/`far` the clip distances. */
export interface Camera3d {
  target: Vec3;
  /** Radians about the world's up. At yaw 0 the eye sits where the turn that carries +y onto that up carries +z:
   *  down +z when up is +y, down -y when it is +z. */
  yaw: number;
  /** Radians above the ground, the plane at right angles to the world's up. */
  pitch: number;
  distance: number;
  fov: number;
  near: number;
  far: number;
  /** How depth is written. `'standard'` is GL's, from `perspective`; `'log'` spreads it by distance, for a near/far
   *  ratio past about 1e4, which standard depth leaves z-fighting far away. A host drawing meshes beside the line
   *  pass writes the same depth (`LOG_DEPTH_GLSL`). Default `'standard'`. */
  depth?: CameraDepth;
}

/** How a camera's depth is written; see {@link Camera3d.depth}. */
export type CameraDepth = 'standard' | 'log';

/** Short of vertical, so an orbit stops at the pole rather than turning the camera over it. */
export const MAX_PITCH = Math.PI / 2 - 0.01;
const Y_UP: Vec3 = { x: 0, y: 1, z: 0 };

/** A camera with defaults for every field not given: origin target, level at
 *  yaw 0, distance 10, fov π/4, near 0.1, far 1000, standard depth. */
export function createCamera(init: Partial<Camera3d>): Camera3d {
  return {
    target: init.target ?? { x: 0, y: 0, z: 0 },
    yaw: init.yaw ?? 0,
    pitch: init.pitch ?? 0,
    distance: init.distance ?? 10,
    fov: init.fov ?? Math.PI / 4,
    near: init.near ?? 0.1,
    far: init.far ?? 1000,
    depth: init.depth ?? 'standard',
  };
}

/** Whether two cameras say the same thing, whichever objects they are: a dep need not hand out one object per camera. */
export function sameCamera(a: Camera3d, b: Camera3d): boolean {
  return a === b || (
    a.target.x === b.target.x && a.target.y === b.target.y && a.target.z === b.target.z
    && a.yaw === b.yaw && a.pitch === b.pitch && a.distance === b.distance
    && a.fov === b.fov && a.near === b.near && a.far === b.far
    && (a.depth ?? 'standard') === (b.depth ?? 'standard')
  );
}

/** Where a +y-up camera's x, y and z axes lie in a world with `up` up: the shortest turn carrying +y onto `up`. `null`
 *  for +y itself, so a +y-up camera's arithmetic runs on its own numbers rather than through a multiply by 1 and 0. */
type OrbitFrame = { x: Vec3; y: Vec3; z: Vec3 } | null;

/** The world's up as every 3D reader takes it: `up` at unit length, or +y for none, or for one with no direction or
 *  none finite. */
export function unitUpFor(up: Vec3 | undefined): Vec3 {
  const u = up ? normalize(up) : Y_UP;
  return u.x === 0 && u.y === 0 && u.z === 0 ? Y_UP : u;
}

function orbitFrame(up: Vec3 | undefined): OrbitFrame {
  const u = unitUpFor(up);
  if (u.x === 0 && u.z === 0 && u.y > 0) return null;
  const c = u.y;
  const side2 = u.x * u.x + u.z * u.z;
  // Straight down has no shortest turn; take the half turn about x.
  if (side2 === 0) return { x: { x: 1, y: 0, z: 0 }, y: u, z: { x: 0, y: 0, z: -1 } };
  // 1 / (1 + c), taken as (1 - c) / side2 when pointing down, where 1 + c cancels to nothing.
  const k = c >= 0 ? 1 / (1 + c) : (1 - c) / side2;
  return {
    x: { x: c + u.z * u.z * k, y: -u.x, z: -u.x * u.z * k },
    y: u,
    z: { x: -u.x * u.z * k, y: -u.z, z: c + u.x * u.x * k },
  };
}

function inFrame(frame: OrbitFrame, v: Vec3): Vec3 {
  if (!frame) return v;
  return add(add(scale(frame.x, v.x), scale(frame.y, v.y)), scale(frame.z, v.z));
}

/** Where a camera stands and which ways it faces, in world terms. `right` and `up` are the screen's +x and its upward
 *  direction, unit length, `forward` the unit direction from the eye to the target.
 *
 *  Every function here that places the camera takes the world's up (`World3d.up`) as `worldUp`, default +y: the axis
 *  it orbits about and keeps upright on screen. A camera holds no up of its own; the world it looks at says. */
export interface CameraBasis {
  eye: Vec3;
  forward: Vec3;
  right: Vec3;
  up: Vec3;
  /** The axis the camera orbits about: the world's up, unit length. */
  orbitUp: Vec3;
}

/** The camera's basis: every reading of where it is and how it is turned goes through this one. */
export function cameraBasis(camera: Camera3d, worldUp?: Vec3): CameraBasis {
  return orbitOf(camera, worldUp).basis;
}

/** The basis, with the eye's offset from the target as the angles give it: far from the world's origin, `eye` less
 *  `target` rounds away the direction the offset keeps. */
function orbitOf(camera: Camera3d, worldUp?: Vec3): { basis: CameraBasis; offset: Vec3 } {
  const { target, yaw, pitch, distance } = camera;
  const frame = orbitFrame(worldUp);
  const horizontal = Math.cos(pitch) * distance;
  const offset = inFrame(frame, {
    x: horizontal * Math.sin(yaw),
    y: Math.sin(pitch) * distance,
    z: horizontal * Math.cos(yaw),
  });
  const eye = { x: target.x + offset.x, y: target.y + offset.y, z: target.z + offset.z };
  const basis = {
    eye,
    forward: normalize(scale(offset, -1)),
    right: inFrame(frame, { x: Math.cos(yaw), y: 0, z: -Math.sin(yaw) }),
    up: inFrame(frame, {
      x: -Math.sin(yaw) * Math.sin(pitch),
      y: Math.cos(pitch),
      z: -Math.cos(yaw) * Math.sin(pitch),
    }),
    orbitUp: frame ? frame.y : Y_UP,
  };
  return { basis, offset };
}

/** The view matrix for an eye at `eye`, set back from its target by `offset`. It is upright about the basis's own
 *  up, which stays defined with the eye on the orbit axis, where the orbit axis is parallel to the view. */
function viewOf(eye: Vec3, offset: Vec3, basis: CameraBasis): Mat4 {
  return lookAt(eye, sub(eye, offset), basis.up);
}

/** The eye's world position. */
export function cameraEye(camera: Camera3d, worldUp?: Vec3): Vec3 {
  return cameraBasis(camera, worldUp).eye;
}

/** World-to-view matrix, upright about `worldUp`. */
export function cameraView(camera: Camera3d, worldUp?: Vec3): Mat4 {
  const { basis, offset } = orbitOf(camera, worldUp);
  return viewOf(basis.eye, offset, basis);
}

/** World-to-clip matrix for a pane of the given width/height `aspect`. Far from the world's origin a float32 copy of
 *  it loses the eye's place; a GPU draw takes {@link cameraFrame}'s instead. */
export function cameraViewProjection(camera: Camera3d, aspect: number, worldUp?: Vec3): Mat4 {
  return cameraFrame(camera, aspect, worldUp, ORIGIN).viewProjection;
}

const ORIGIN: Vec3 = { x: 0, y: 0, z: 0 };

/** What a GPU draw needs of a camera: a view-projection taking points given relative to `origin`, and its depth. */
export interface CameraFrame {
  /** The point positions are given relative to; `packLines` takes it. */
  origin: Vec3;
  /** From a point less `origin` to clip space. */
  viewProjection: Mat4;
  /** `null` for standard depth. */
  logDepth: LogDepth | null;
}

/** The camera's {@link CameraFrame} for a pane of width/height `aspect`, relative to `origin` (default the eye).
 *  Relative to the eye the matrix holds no translation, so a float32 copy of it keeps the precision a position near
 *  the eye has, however far both are from the world's origin. */
export function cameraFrame(camera: Camera3d, aspect: number, worldUp?: Vec3, origin?: Vec3): CameraFrame {
  const { basis, offset } = orbitOf(camera, worldUp);
  const o = origin ?? basis.eye;
  const view = viewOf(sub(basis.eye, o), offset, basis);
  return {
    origin: o,
    viewProjection: multiply(perspective(camera.fov, aspect, camera.near, camera.far), view),
    logDepth: cameraLogDepth(camera),
  };
}

/** The camera's log depth, `null` when its depth is standard. The knee is the geometric mean of near and far. */
export function cameraLogDepth(camera: Camera3d): LogDepth | null {
  return camera.depth === 'log' ? { knee: Math.sqrt(camera.near * camera.far), far: camera.far } : null;
}

/** How far an orbit camera may turn and travel. Distances are in world units,
 *  so a scene measured in millimeters and one in kilometers want different ones. */
export interface OrbitLimits {
  minDistance: number;
  maxDistance: number;
  /** Radians. Held inside ±`MAX_PITCH` whatever is asked for. */
  minPitch: number;
  maxPitch: number;
}

/** Pitch short of the poles, distance 0.5..500. */
export const DEFAULT_ORBIT_LIMITS: OrbitLimits = {
  minDistance: 0.5,
  maxDistance: 500,
  minPitch: -MAX_PITCH,
  maxPitch: MAX_PITCH,
};

/** The camera with its pitch and distance inside `limits`. Returns `camera`
 *  itself when it already holds. */
export function clampCamera(camera: Camera3d, limits: Partial<OrbitLimits> = {}): Camera3d {
  const pitch = pitchIn(camera.pitch, limits);
  const distance = distanceIn(camera.distance, limits);
  if (pitch === camera.pitch && distance === camera.distance) return camera;
  return { ...camera, pitch, distance };
}

function pitchIn(pitch: number, limits: Partial<OrbitLimits>): number {
  const l = { ...DEFAULT_ORBIT_LIMITS, ...limits };
  return clamp(pitch, clamp(l.minPitch, -MAX_PITCH, MAX_PITCH), clamp(l.maxPitch, -MAX_PITCH, MAX_PITCH));
}

function distanceIn(distance: number, limits: Partial<OrbitLimits>): number {
  const l = { ...DEFAULT_ORBIT_LIMITS, ...limits };
  return clamp(distance, l.minDistance, l.maxDistance);
}

/** `moved`, or `camera` itself where a gesture would leave its place or
 *  angles not finite: an input that is `NaN` or carries it past the double
 *  range moves nothing, rather than leaving a camera that draws nothing. */
function heldFinite(camera: Camera3d, moved: Camera3d): Camera3d {
  const { target: t, yaw, pitch, distance } = moved;
  return Number.isFinite(t.x + t.y + t.z + yaw + pitch + distance) ? moved : camera;
}

/** The camera turned about its target by the given radians, pitch held inside
 *  `limits`; its distance is left as it is. Yaw is not wrapped. A turn that is not finite leaves it as it is. */
export function orbitBy(
  camera: Camera3d,
  deltaYaw: number,
  deltaPitch: number,
  limits: Partial<OrbitLimits> = {},
): Camera3d {
  const turned = { ...camera, yaw: camera.yaw + deltaYaw, pitch: camera.pitch + deltaPitch };
  // Checked before the clamp, which would turn an infinite pitch into a limit.
  if (heldFinite(camera, turned) === camera) return camera;
  return { ...turned, pitch: pitchIn(turned.pitch, limits) };
}

/** The camera with its distance multiplied by `factor`, held inside `limits`; its pitch is left as it is.
 *  A factor that is `NaN` or carries the distance past the double range leaves it as it is. */
export function dollyBy(camera: Camera3d, factor: number, limits: Partial<OrbitLimits> = {}): Camera3d {
  const dollied = { ...camera, distance: camera.distance * factor };
  if (heldFinite(camera, dollied) === camera) return camera;
  return { ...dollied, distance: distanceIn(dollied.distance, limits) };
}

/**
 * The camera with its target slid across the screen plane, so the point at the
 * target follows a pointer that moved `dx`, `dy` CSS pixels in a pane
 * `paneHeight` pixels tall. Neither angle nor distance changes. A pan that
 * carries the target past the double range leaves the camera as it is.
 */
export function panBy(camera: Camera3d, dx: number, dy: number, paneHeight: number, worldUp?: Vec3): Camera3d {
  if (!(paneHeight > 0)) return camera;
  const perPixel = (2 * camera.distance * Math.tan(camera.fov / 2)) / paneHeight;
  const { right, up } = cameraBasis(camera, worldUp);
  const shift = add(scale(right, -dx * perPixel), scale(up, dy * perPixel));
  return heldFinite(camera, { ...camera, target: add(camera.target, shift) });
}

/**
 * `dollyBy` about a point on the pane rather than its middle: the point in the
 * target's screen-facing plane under `at` — CSS pixels from the pane's
 * top-left, in a pane of `pane` size — stays under it, as a 2D camera's wheel
 * zoom keeps the point under the pointer. The target slides toward that point
 * by as much as the distance shrank, so the next turn pivots nearer it.
 */
export function dollyToward(
  camera: Camera3d,
  factor: number,
  at: { x: number; y: number },
  pane: { width: number; height: number },
  limits?: Partial<OrbitLimits>,
  worldUp?: Vec3,
): Camera3d {
  const dollied = dollyBy(camera, factor, limits);
  // A camera on its target has no point under the pointer to keep.
  const kept = camera.distance > 0 ? 1 - dollied.distance / camera.distance : 0;
  const moved = panBy(
    camera,
    -kept * (at.x - pane.width / 2),
    -kept * (at.y - pane.height / 2),
    pane.height,
    worldUp,
  );
  return heldFinite(camera, { ...dollied, target: moved.target });
}
