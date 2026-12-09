/** The `camera3d` dep built from the world the other deps were built from. */

import type { Camera3d, OrbitLimits } from './camera';
import type { Camera3dDep } from './cameraDep';
import { viewportOf, type World3d } from './world';

/** Options for `createCameraDep`: what the world's viewport cannot answer. */
export interface CameraDepOptions {
  /** Replaces the camera the world's viewport reads. */
  set(camera: Camera3d): void;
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
 */
export function createCameraDep<TData, TLayer extends string>(
  world: Pick<World3d<TData, TLayer>, 'viewport' | 'up'>,
  opts: CameraDepOptions,
): Camera3dDep {
  const vp = () => viewportOf(world, opts.viewId);
  return {
    get: () => vp().camera,
    // Each option is called as a method of `opts`, so one that reads `this` keeps it.
    set: (camera) => opts.set(camera),
    size: () => {
      const { width, height } = vp();
      return { width, height };
    },
    up: () => vp().up,
    ...(opts.origin && { origin: () => opts.origin!() }),
    ...(opts.limits && { limits: () => opts.limits!() }),
    ...(opts.home && { home: () => opts.home!() }),
  };
}
