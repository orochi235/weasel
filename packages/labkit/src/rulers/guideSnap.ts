import {
  createPointerSnapSession,
  type SnapDep,
  type SnapMods,
  type SnapSource,
} from '@weasel-js/core';
import type { View } from '@weasel-js/geom';

/** Snapping with no mode held. */
export const FREE_SNAP: SnapMods = { suspend: false, constrain: false };

/**
 * A `snap` dep for a camera with no scene, built on core's pointer session: a `point` gesture lands on what `sources`
 * offer within reach of the pointer, measured through `view`; every gesture keeps its constraint, its plane, and the
 * sources it omits or adds. Points are in the camera's world.
 */
export function createPointSnapDep(
  sources: readonly SnapSource[],
  view: () => View | null,
): SnapDep {
  return {
    begin: (req) => createPointerSnapSession(req, { sources, view }),
  };
}
