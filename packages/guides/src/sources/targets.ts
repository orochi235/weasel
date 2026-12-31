import { nodeGates, shownGateSource, type SceneNode, type SnapCollect, type AnyScene } from '@weasel-js/core';
import type { FramedRect as Bounds } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { subtreeOf } from '../subtree';

/** Which nodes may be targets; one that fails offers no lines or gaps. */
export type TargetFilter = (node: SceneNode<unknown, string, unknown>) => boolean;

/** What of a query decides its targets. */
type TargetQuery = Pick<SnapCollect, 'ids' | 'parent' | 'exclude'>;

/** The nodes a gesture lines up with before exclusion: the siblings of its
 *  subject when that is nodes (`q.ids`), else the children of the container
 *  an insert lands in (`q.parent`), else the scene's top-level nodes, as for a
 *  point gesture or a guide being moved, whose id is no node. */
function scopeOf(scene: AnyScene, q: TargetQuery): readonly NodeId[] {
  const parents = new Set<NodeId | null>();
  for (const id of q.ids ?? []) {
    const node = scene.get(id as NodeId);
    if (node !== undefined) parents.add(node.parent);
  }
  if (parents.size === 0 && q.parent !== undefined && scene.get(q.parent as NodeId) !== undefined) parents.add(q.parent as NodeId);
  if (parents.size === 0) return scene.roots;
  const out: NodeId[] = [];
  for (const parent of parents) for (const id of parent === null ? scene.roots : scene.childrenOf(parent)) out.push(id);
  return out;
}

/** What offers no targets: everything `exclude` names with its subtree as it
 *  stands now, and the containers holding any of it, whose boxes move with it. */
function excludedOf(scene: AnyScene, exclude: readonly string[]): Set<NodeId> {
  const named = exclude.filter((id) => scene.get(id as NodeId) !== undefined) as NodeId[];
  const out = subtreeOf(scene, named);
  for (const id of named) {
    for (let at = scene.get(id)?.parent ?? null; at !== null && !out.has(at); at = scene.get(at)?.parent ?? null) out.add(at);
  }
  return out;
}

/** The nodes a gesture's subject lines up with ({@link scopeOf}), less the
 *  excluded ({@link excludedOf}) and the hidden. Excluding a node only removes
 *  targets: it never moves the scope. */
function targetIds(scene: AnyScene, q: TargetQuery): readonly NodeId[] {
  const excluded = excludedOf(scene, q.exclude);
  const gates = nodeGates(shownGateSource(scene));
  return scopeOf(scene, q).filter((id) => !excluded.has(id) && !gates.hidden(id));
}

/** `ids` less those `filter` refuses. */
function passing(scene: AnyScene, ids: readonly NodeId[], filter: TargetFilter): NodeId[] {
  return ids.filter((id) => {
    const node = scene.get(id);
    return node !== undefined && filter(node);
  });
}

/** `ids`' boxes, measured as the session measures its subject; none from a
 *  host that measures no boxes, and none for a node the view does not draw. */
function boxesOf(q: SnapCollect, ids: readonly NodeId[]): Bounds[] {
  const drawn = q.drawnBox;
  return drawn ? ids.flatMap((id) => (q.drawnAs?.(id) === null ? [] : drawn(id) ?? [])) : [];
}

/** The target nodes' boxes, measured as the session measures its subject;
 *  none from a host that measures no boxes. */
export function targetBoxes(q: SnapCollect, scene: AnyScene, filter?: TargetFilter): Bounds[] {
  const ids = targetIds(scene, q);
  return boxesOf(q, filter ? passing(scene, ids, filter) : ids);
}

/**
 * `derive` over the query's target boxes. Which nodes are targets is kept
 * while the scene's version, the subject, the container and the excluded ids
 * stand still; the boxes and what `derive` makes of them are kept while those
 * targets, what the view draws and the session's `drawnBox` stand still too.
 * A `filter` may read state of the caller's that changes mid-drag, so it is
 * asked again on every query and the boxes kept only while the same targets
 * pass it; with no filter nothing more runs per frame. Each session measures
 * its boxes through a `drawnBox` of its own, at the zoom and stroke setting it
 * began with, so a later gesture never reuses boxes an earlier one measured.
 */
export function cachedPerScene<T>(
  derive: (boxes: readonly Bounds[]) => T, filter?: TargetFilter,
): (q: SnapCollect) => T | null {
  let targets: { scene: AnyScene; version: number; overrides: number; scope: string; ids: readonly NodeId[] } | null = null;
  let key: { ids: readonly NodeId[]; passed: string; drawnBox: SnapCollect['drawnBox']; drawn: number | undefined } | null = null;
  let value: T | null = null;
  return (q) => {
    const scene = q.scene;
    if (!scene) return null;
    const version = scene.getVersion();
    const overrides = scene.overrides.getGeneration();
    const scope = `${q.exclude.join('\n')}\0${(q.ids ?? []).join('\n')}\0${q.parent ?? ''}`;
    if (targets === null || targets.scene !== scene || targets.version !== version || targets.overrides !== overrides || targets.scope !== scope) {
      targets = { scene, version, overrides, scope, ids: targetIds(scene, q) };
    }
    const ids = filter ? passing(scene, targets.ids, filter) : targets.ids;
    const passed = filter ? ids.join('\n') : '';
    if (key === null || key.ids !== targets.ids || key.passed !== passed
      || key.drawnBox !== q.drawnBox || key.drawn !== q.drawnGeneration) {
      value = derive(boxesOf(q, ids));
      key = { ids: targets.ids, passed, drawnBox: q.drawnBox, drawn: q.drawnGeneration };
    }
    return value;
  };
}
