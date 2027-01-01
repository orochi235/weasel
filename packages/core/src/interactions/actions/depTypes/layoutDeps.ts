import type { DropVerdict } from '../previews/dropVerdict';
import type { LayoutStrategy, ReflowTransition } from '../../../layout/types';

/**
 * Layout-strategy lookup by container id, consumed by `moveAction` to run
 * the drag-time reflow pass. Sourced by `<SceneCanvas>` from the layout each
 * container declares on its scene node. `getLayout` returns null for a
 * container that declares none, so the reflow pass is a no-op then.
 */
export interface LayoutDep {
  getLayout(containerId: string): LayoutStrategy<unknown> | null;
  /** Carries displaced siblings to their slots over time. Absent, they snap. */
  reflow?: ReflowTransition<unknown> | null;
}

/** A node an edit adds to a container, which is not in the scene yet: a copy, a paste, or an insert. What is not
 *  known yet is left out: an insert picks its container before it builds its node. */
export interface ArrivingNode {
  readonly kind?: 'mark' | 'group';
  readonly data?: unknown;
}

/**
 * Whether the nodes `ids` may be dropped into the container `parent`. A move
 * consults it before reparenting anything. Where it answers `false`,
 * reparent-on-drop passes over the container to the nearest one around it
 * that admits them, and the layout drop treats a layout container as if it
 * were not there. Where it answers a `DropRefusal`, a drag over the container
 * draws it refused with the reason beside the pointer, and a release there
 * moves nothing. Absent, a group takes any drop and a mark takes none.
 *
 * `leaving`, when given, names children of `parent` that leave it in the same edit, as the one a swap trades
 * away: a container with a capacity counts them out, so a full one can trade one child for another.
 *
 * `arriving`, when given, names nodes that join `parent` and are not in the scene yet: one for each root a
 * duplicate, a clone, or a paste copies in, and one for an insert. `ids` is empty then, so a container with a
 * capacity counts both. Where it answers a `DropRefusal` nothing is added, and the user is told the reason. Where it
 * answers `false`, an insert or a paste passes over the container, and a copy lands beside its source all the same.
 */
export type CanDropIntoDep = (
  parent: string, ids: readonly string[], leaving?: readonly string[], arriving?: readonly ArrivingNode[],
) => DropVerdict;
