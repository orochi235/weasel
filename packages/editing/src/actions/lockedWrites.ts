import type { NodeId, Op, Scene } from '@weasel-js/core';
import { writtenBy, commitOps, finishTransformOps, rootsAmong, subtreeIds, derivedSources } from '@weasel-js/core';
import { ActionDisabledReason, type ActionDeps } from '@weasel-js/routing';

/** Whether committing `ops` would write the pose or data of a locked node, or move one to another layer, which the
 *  scene's lock guard refuses: an envelope moves, turns, or mirrors by rewriting its sources, and a layer change
 *  carries a node's whole subtree. */
export function writesLocked(scene: Scene<unknown, string, unknown>, ops: readonly Op[]): boolean {
  if (ops.length === 0 || typeof scene.isLocked !== 'function') return false;
  const written = writtenBy(scene, ops);
  if (written !== null && anyLocked(scene, [...written.keys()] as NodeId[])) return true;
  return ops.some((op) => op.name === 'setLayer' && scene.get((op.args as { id: NodeId }).id) !== undefined
    && anyLocked(scene, subtreeIds(scene, (op.args as { id: NodeId }).id)));
}

/** Whether any of `ids` is locked: by its own flag, a group holding it, or its layer. */
export function anyLocked(scene: Pick<Scene<unknown, string, unknown>, 'isLocked'>, ids: readonly NodeId[]): boolean {
  return typeof scene.isLocked === 'function' && ids.some((id) => scene.isLocked(id));
}

/** Whether the scene would refuse copies of `ids`, and of what they derive from (`derivedSources`), for a lock: a
 *  copy goes under its original's parent and onto its original's layer. An original's own lock is no bar, its copy
 *  being locked as it is. */
export function copiesLocked(scene: Scene<unknown, string, unknown>, ids: readonly string[]): boolean {
  const locked = new Set<string>(scene.layers.filter((l) => l.locked === true).map((l) => l.id));
  return rootsAmong(scene, [...ids, ...derivedSources(scene, ids)]).some((root) => {
    const parent = scene.get(root)?.parent ?? null;
    return (parent !== null && anyLocked(scene, [parent]))
      || (locked.size > 0 && subtreeIds(scene, root).some((id) => locked.has(scene.get(id)!.layer)));
  });
}

/** `enabled`'s answer for a command that would commit `ops` (ruled 2026-11-09 and 2026-11-10): not applicable when
 *  they change nothing, locked when they would rewrite a locked node. */
export function opsAnswer(scene: Scene<unknown, string, unknown>, ops: readonly Op[]): true | ActionDisabledReason {
  if (ops.length === 0) return ActionDisabledReason.NotApplicable;
  return writesLocked(scene, ops) ? ActionDisabledReason.Locked : true;
}

/** `enabled`'s answer for a whole-node transform committing `ops`, asked of the batch the `transformFollowers` dep
 *  finishes, which is what {@link commitTransform} commits: not applicable when the followers refuse it. */
export function transformAnswer(
  deps: ActionDeps, scene: Scene<unknown, string, unknown>, ops: Op[], label: string,
): true | ActionDisabledReason {
  const all = ops.length > 0 ? finishTransformOps(deps, ops, label) : null;
  return all ? opsAnswer(scene, all) : ActionDisabledReason.NotApplicable;
}

/** Commit `ops`, a whole-node transform, as the `transformFollowers` dep finishes it, as one undo entry; nothing when
 *  the followers refuse it or the finished batch would rewrite a locked node. Returns whether anything committed. */
export function commitTransform(
  deps: ActionDeps, scene: Scene<unknown, string, unknown>, ops: Op[], label: string,
): boolean {
  const all = ops.length > 0 ? finishTransformOps(deps, ops, label) : null;
  if (!all || all.length === 0 || writesLocked(scene, all)) return false;
  return commitOps(deps, all, label);
}
