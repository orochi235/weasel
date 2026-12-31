/**
 * `useNodeAtPointDepSource` — wires the `nodeAtPoint` dep consumed by
 * `moveAction` (reparent-on-drop) and any other action needing a
 * single-best pick. Delegates to `<SceneCanvas>`'s `pickEvery` (the
 * back-to-front pose-walking picker) so consumer-supplied geometry
 * overrides are honored automatically.
 *
 * The exclude set is consulted front-to-back: the dep returns the
 * topmost id that isn't in `exclude`, which lets callers ignore the
 * node(s) they're currently manipulating without separate plumbing.
 */
import type { WorldPoint } from '@weasel-js/routing';
import { useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { NodeAtPointDep } from 'interactions/actions/depTypes/depSchema';
import { asNodeId, type NodeId } from 'core/scene/types';

/** The topmost of `ids`, picked back to front as `pickEvery` answers, that `exclude` does not name, or null. */
export function topmostPick(ids: readonly string[], exclude?: Iterable<NodeId> | null): NodeId | null {
  if (!exclude) return ids.length === 0 ? null : asNodeId(ids[ids.length - 1]!);
  const ex = exclude instanceof Set ? exclude : new Set(exclude);
  for (let i = ids.length - 1; i >= 0; i--) {
    if (!ex.has(asNodeId(ids[i]!))) return asNodeId(ids[i]!);
  }
  return null;
}

/** The `nodeAtPoint` dep over `pick`, read at each call: the topmost id it answers that `exclude` does not name. */
export function nodeAtPointOf(pick: (point: WorldPoint) => readonly string[]): NodeAtPointDep {
  return (point, exclude) => topmostPick(pick(point), exclude);
}

export function useNodeAtPointDepSource(
  pickEvery: (world: WorldPoint) => string[],
): void {
  const pickRef = useLatest(pickEvery);
  useDepSource('nodeAtPoint', (): NodeAtPointDep => nodeAtPointOf((point) => pickRef.current(point)));
}
