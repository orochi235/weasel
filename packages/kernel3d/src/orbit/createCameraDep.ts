/** The `camera3d` dep built from the world the other deps were built from. */

import { sameCamera, type Camera3d, type OrbitLimits } from './camera';
import type { Camera3dDep } from './cameraDep';
import { viewportOf, type World3d } from '../world/world';

const MAX_PENDING_CAMERAS = 256;

/** Options for `createCameraDep`: what the world's viewport cannot answer. */
export interface CameraDepOptions {
  /** Replaces the camera the viewport reads. Return its accepted camera or false to refuse the write. */
  set(camera: Camera3d): Camera3d | false | void;
  /** The view whose camera this is, for a `<CanvasView deps>` of its own. Default the surface's. */
  viewId?: string | null;
  /** How far the camera actions may turn and dolly it. Default `DEFAULT_ORBIT_LIMITS`. */
  limits?: () => Partial<OrbitLimits>;
  /** Where `camera.home` returns it. Omitted, `camera.home` does nothing. */
  home?: () => Camera3d;
  /** Where the pane's top-left sits in the routed view's own space, as `Camera3dDep.origin`: the space a wheel's and
   *  a WebKit pinch's anchor arrive in, which is not always the space the viewport's `originX`/`originY` are in. Set
   *  it only for a pane drawn as a sub-rect of that view, never under a `<CanvasView>`. A touch pinch's centroid does
   *  not read it. Default the view's origin. */
  origin?: () => { x: number; y: number };
}

/**
 * The `camera3d` dep over `world`: the camera, the pane's size, and the up a pan and a dolly slide against are
 * read from `world`, so the camera actions turn the camera every other dep casts through.
 *
 * After a `set`, it answers with the last camera set until the world's viewport shows one that is neither the camera it
 * showed before nor one set since, so samples a host lands on later renders (a wheel dolly's, a drag's) each build on
 * the one before. Cameras compare by value: a viewport may answer with a copy.
 */
export function createCameraDep<TData, TLayer extends string>(
  world: Pick<World3d<TData, TLayer>, 'viewport' | 'up'>,
  opts: CameraDepOptions,
): Camera3dDep {
  const vp = () => viewportOf(world, opts.viewId);
  // The camera shown, then the writes it has yet to show, oldest first; empty when it shows none of them.
  let pending: Camera3d[] = [];
  const reconcile = (): Camera3d => {
    const shown = vp().camera;
    let oldest = -1;
    let identity = -1;
    for (let i = 0; i < pending.length; i++) {
      const candidate = pending[i];
      if (oldest < 0 && sameCamera(candidate, shown)) oldest = i;
      if (candidate !== shown) continue;
      if (identity >= 0) {
        identity = -1;
        break;
      }
      identity = i;
    }
    const at = identity >= 0 ? identity : oldest;
    if (at < 0) pending = [];
    else if (at > 0) pending.splice(0, at);
    // The write itself rather than the viewport's copy of it: a drag knows its own writes by identity.
    return pending.at(-1) ?? shown;
  };
  return {
    get: reconcile,
    set(camera) {
      const latest = reconcile();
      if (pending.length === 0) pending = [latest];
      if (sameCamera(latest, camera)) pending[pending.length - 1] = camera;
      else pending.push(camera);
      if (pending.length > MAX_PENDING_CAMERAS) pending.splice(1, 1);
      const accepted = opts.set(camera);
      if (accepted !== undefined) {
        const shown = vp().camera;
        pending = accepted === false || sameCamera(shown, accepted) ? [] : [shown, accepted];
        return;
      }
      // Shown at once, it has nothing left to land, so the camera shown before it, shown again, is another writer's.
      reconcile();
    },
    size: () => {
      const { width, height } = vp();
      return { width, height };
    },
    up: () => vp().up,
    // Each option is called as a method of `opts`, so one that reads `this` keeps it.
    ...(opts.origin && { origin: opts.origin.bind(opts) }),
    ...(opts.limits && { limits: opts.limits.bind(opts) }),
    ...(opts.home && { home: opts.home.bind(opts) }),
  };
}
