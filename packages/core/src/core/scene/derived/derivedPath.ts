/**
 * `resolveDerivedPath` — the path a node computes from its dependencies.
 *
 * It sits beside `effectivePose.ts` (which holds `derivedPose`) rather than in
 * `canvas/` because a *pose* can derive from a dependency's path.
 *
 * Invalidation is both pushed and pulled. The scene pushes — dropping the
 * dependent's memo slot on the edits it performs — and on a memo hit this
 * module re-resolves the dependencies and compares their poses *by value*
 * against the ones the cached path was drawn from. Value, not reference: a
 * pose override mutates its buffer in place, so the reference never moves.
 * `depMemo.ts` says what else of a dependency the pull covers.
 */
import type { Path } from '@weasel-js/geom';
import { createPart } from '@weasel-js/registry';
import { dependencyIdsOf } from './dependents';
import { dropPoseKeyedMemoSlots, nodeMemo, type NodeMemoScope } from '../nodeState/nodeMemo';
import { deriveRecorded, emptyDepRecord, sameDeps, type DepRecord } from './depMemo';
import type { DerivedDep, DerivePathFn } from '../types';
import type { NodeId } from '@weasel-js/routing';

const SLOT = 'kit:derivedPath';

/** The subset of a node this module reads. Structural so a `Node` satisfies it
 *  without importing the full generic shape. */
export interface PathDerivingNode<TPose> {
  id: NodeId;
  pose: TPose;
  /** Read only by the memo, which keys on its reference alongside the pose. */
  data?: unknown;
  dependsOn?: readonly NodeId[] | 'children';
  derivePath?: DerivePathFn<TPose>;
}

/** A cached path, with what it was drawn from. */
interface PathMemo<TPose> extends DepRecord<TPose> {
  path: Path | null;
}

/** Ids whose path is on the stack, by the scene they are in: two scenes may
 *  each hold a node of one id. `dependsOn` is unvalidated, so a cycle resolves
 *  to `null` at whichever node closes it rather than overflowing the stack. */
const resolvingIn = createPart((_scope: object) => new Set<NodeId>());
/** The scope of a caller that names none. */
const UNSCOPED = {};

/** Bumped each time the guard above fires, so a value computed from a
 *  fallback is not cached — it is an artifact of which node was asked first. */
let cycleHits = 0;

/**
 * The path `node` computes from its dependencies, or `null` when it derives
 * from nothing (the normal case) or its `derivePath` has nothing to draw.
 *
 * `depOf` supplies each dependency — its node, the pose it is painted at, and
 * its own path; one it cannot resolve reaches `derivePath` as `undefined`.
 * `childrenOf` answers a node whose `dependsOn` is `'children'`.
 *
 * `memoSlot` separates a `depOf` that answers different poses than the scene's
 * own — the memo key cannot see which lookup filled it. `scope` is the scene
 * or lookup `node` is read from, so a derivation reading a node of the same id
 * from another scene is not taken for a cycle.
 */
export function resolveDerivedPath<TPose>(
  node: PathDerivingNode<TPose>,
  depOf: (id: NodeId) => DerivedDep<TPose> | undefined,
  childrenOf: (id: NodeId) => readonly NodeId[],
  memoSlot: string | NodeMemoScope = SLOT,
  scope: object = UNSCOPED,
): Path | null {
  const derivePath = node.derivePath;
  if (derivePath === undefined) return null;
  const ids = dependencyIdsOf(node, childrenOf);
  if (ids.length === 0) return null;
  const onStack = resolvingIn(scope);
  if (onStack.has(node.id)) {
    cycleHits++;
    return null;
  }
  onStack.add(node.id);
  const hitsBefore = cycleHits;
  try {
    let computed = false;
    const record = nodeMemo<PathMemo<TPose>>(node, memoSlot, node.pose, () => {
      computed = true;
      return draw(node, derivePath, ids.map(depOf), { ...emptyDepRecord<TPose>(), path: null });
    });
    // Mutating the record in place is what updates the memo slot, which holds
    // this object.
    if (!computed && !sameDeps(record, ids, depOf)) {
      draw(node, derivePath, ids.map(depOf), record);
    }
    if (cycleHits !== hitsBefore) dropPoseKeyedMemoSlots(node);
    return record.path;
  } finally {
    onStack.delete(node.id);
  }
}

/** Run `derivePath` against `deps` and record what it was run against. */
function draw<TPose>(
  node: PathDerivingNode<TPose>,
  derivePath: NonNullable<PathDerivingNode<TPose>['derivePath']>,
  deps: readonly (DerivedDep<TPose> | undefined)[],
  into: PathMemo<TPose>,
): PathMemo<TPose> {
  into.path = deriveRecorded(into, deps, (handed) => derivePath(node as never, handed));
  return into;
}

