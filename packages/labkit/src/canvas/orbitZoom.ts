import type { View } from '@weasel-js/core';
import { clamp } from '@weasel-js/geom';
import { type Camera3d, DEFAULT_ORBIT_LIMITS, type OrbitLimits } from '@weasel-js/kernel3d';
import { as3DView } from '../state/view';
import type { CameraView } from './CameraInput';

const ANY_DISTANCE = { minDistance: 0, maxDistance: Number.POSITIVE_INFINITY };

/** What {@link orbitZoomView} reads, each at the moment it is asked. */
export interface OrbitZoomSource {
  get(): Camera3d;
  set(camera: Camera3d): void;
  home(): Camera3d | null;
  limits(): Partial<OrbitLimits>;
  hostSize(): { width: number; height: number } | null;
}

/**
 * An orbit as a 2D `CameraView` whose scale is its magnification: its home distance over its distance now, so 1 at
 * home, 2 halfway in. The zoom chrome a lab has for its 2D cameras (the steps, the percentage, actual size) then
 * dollies an orbit with no 3D case of its own. Pan has no meaning here: a view handed to `set` moves the distance
 * and nothing else.
 */
export function orbitZoomView(source: OrbitZoomSource): CameraView {
  // With no home, 100% is the distance the orbit had when first asked, not whatever it has now.
  let opening: number | undefined;
  const homeDistance = (): number => {
    const home = source.home();
    if (home) return home.distance;
    opening ??= source.get().distance;
    return opening;
  };
  return {
    get: (): View => {
      const z = homeDistance() / source.get().distance;
      return { x: 0, y: 0, scale: { x: z, y: z } };
    },
    set: (next: View) => {
      const zoom = next.scale.x;
      if (!(zoom > 0) || !Number.isFinite(zoom)) return;
      // The distance alone, clamped to its own limits: the angles stay as the orbit holds them, even where its pitch
      // limits have narrowed past them since.
      const l = { ...DEFAULT_ORBIT_LIMITS, ...source.limits() };
      const distance = clamp(homeDistance() / zoom, l.minDistance, l.maxDistance);
      source.set({ ...source.get(), distance });
    },
    hostSize: source.hostSize,
    zoomIsWorldScale: false,
    zoomOf: (view) => {
      // At the distance the orbit draws it at, as `get` reads: a retained view meets the distance limits only once
      // it next moves.
      const camera = as3DView(view, { ...source.limits(), ...ANY_DISTANCE });
      return camera ? homeDistance() / camera.distance : null;
    },
    zoomRange: () => {
      const l = { ...DEFAULT_ORBIT_LIMITS, ...source.limits() };
      return { min: homeDistance() / l.maxDistance, max: homeDistance() / l.minDistance };
    },
  };
}
