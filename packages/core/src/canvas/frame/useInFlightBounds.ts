import { useCallback, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import type { ProposedNode } from '@weasel-js/routing';
import type { GestureSource } from './gestureBounds';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import { unionAabb } from 'core/geometry/unionBounds';

/**
 * Everything `source`'s in-flight gestures propose, boxed: each node they
 * name, where `previewBoundsOf` puts it, each they would add, and the content
 * they draw before any node exists. `null` with nothing in flight.
 */
export function gestureBoundsOf(
  source: GestureSource | undefined,
  previewBoundsOf: (id: string) => Bounds | null,
  addedBounds: () => readonly (Bounds | null)[],
): Bounds | null {
  if (!source) return null;
  const parts: (Bounds | null)[] = [];
  for (const id of new Set(source.ids() ?? [])) parts.push(previewBoundsOf(id));
  for (const b of addedBounds()) parts.push(b);
  for (const b of source.bounds() ?? []) parts.push(b);
  return unionAabb(parts);
}

/**
 * Where a view boxes the nodes an in-flight gesture names: at the pose a
 * source previews, carried to world, else at the node's effective pose — a transform's poses
 * live in the scene's overrides, not on its handle. Boxed through `boxOf`
 * either way, since a consumer `boundsOf` answers for the document pose only.
 */
export function useInFlightBounds<TPose>(args: {
  gestureSource: GestureSource | undefined;
  /** Read through a ref, so a change mid-gesture rebuilds nothing. */
  previewPoseExtra: ((id: string) => unknown) | undefined;
  boxOf: (id: string, pose: TPose) => Bounds | null;
  /** The node's effective world pose. */
  committedPoseOf: (id: string) => TPose | null;
  /** Where `id` is drawn if it stores `stored`: a previewed pose is in the
   *  frame the node is stored in, as a published override is. Absent means
   *  stored poses are world. */
  worldOfStored?: ((id: string, stored: TPose, parent?: string | null) => TPose) | undefined;
  /** What folds a child's pose into its parent's, where poses compose. */
  composer?: { composePose?(parent: TPose, child: TPose): TPose } | undefined;
}): {
  previewPoseOf: (id: string) => TPose | null;
  previewBoundsOf: (id: string) => Bounds | null;
  /** The pose box, in world, of each node the gestures would add. */
  addedBounds: () => readonly (Bounds | null)[];
} {
  const { gestureSource, boxOf, committedPoseOf, worldOfStored, composer } = args;
  const previewPoseExtraRef = useLatest(args.previewPoseExtra);
  const previewPoseOf = useCallback((id: string): TPose | null => {
    const p = previewPoseExtraRef.current?.(id);
    if (p == null) return null;
    return worldOfStored ? worldOfStored(id, p as TPose) : (p as TPose);
  }, [previewPoseExtraRef, worldOfStored]);

  // The source's ids, re-read only when its version moves.
  const inFlight = useRef<{ source: GestureSource; version: number; ids: ReadonlySet<string> } | null>(null);
  const isInFlight = useCallback((id: string): boolean => {
    if (!gestureSource) return false;
    const version = gestureSource.getVersion();
    let entry = inFlight.current;
    if (entry === null || entry.source !== gestureSource || entry.version !== version) {
      entry = { source: gestureSource, version, ids: new Set(gestureSource.ids() ?? []) };
      inFlight.current = entry;
    }
    return entry.ids.has(id);
  }, [gestureSource]);

  const previewBoundsOf = useCallback((id: string): Bounds | null => {
    const p = previewPoseOf(id);
    if (p != null) return boxOf(id, p);
    if (!isInFlight(id)) return null;
    const shown = committedPoseOf(id);
    return shown != null ? boxOf(id, shown) : null;
  }, [previewPoseOf, boxOf, isInFlight, committedPoseOf]);

  const addedBounds = useCallback((): readonly (Bounds | null)[] => {
    const byId = new Map<string, ProposedNode>();
    for (const source of gestureSource?.previewSources() ?? []) {
      // A node the scene holds by now is boxed as itself.
      for (const p of source.previewAdds?.() ?? []) if (!byId.has(p.id) && committedPoseOf(p.id) == null) byId.set(p.id, p);
    }
    // `below` stops a chain of parents that never reaches the scene.
    const worldOf = (p: ProposedNode, below = byId.size): TPose => {
      const pose = p.pose as TPose;
      const parent = p.parent == null ? undefined : byId.get(p.parent);
      if (parent !== undefined && below > 0) return composer?.composePose ? composer.composePose(worldOf(parent, below - 1), pose) : pose;
      return worldOfStored ? worldOfStored(p.id, pose, p.parent ?? null) : pose;
    };
    return [...byId.values()].map((p) => boxOf(p.id, worldOf(p)));
  }, [gestureSource, boxOf, committedPoseOf, worldOfStored, composer]);

  return { previewPoseOf, previewBoundsOf, addedBounds };
}
