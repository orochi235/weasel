import { nodeGates, type Bounds, type NodeId, type SceneNode, type SnapCollect, type AnyScene } from '@weasel-js/core';
import { siblingIds } from '../guides/alignment/sceneBounds';

function visibleRoots(scene: AnyScene): readonly NodeId[] {
  const gates = nodeGates(scene);
  return scene.roots.filter((id) => !gates.hidden(id));
}

/** Which nodes may be targets; one that fails offers no lines or gaps. */
export type TargetFilter = (node: SceneNode<unknown, string, unknown>) => boolean;

/** The nodes a gesture's subject lines up with: its siblings when it is
 *  nodes, else the scene's visible top-level nodes, as for a point gesture or
 *  a guide being moved. */
function targetIds(scene: AnyScene, exclude: readonly string[], filter?: TargetFilter): readonly NodeId[] {
  const nodes = exclude.filter((id) => scene.get(id as NodeId) !== undefined) as NodeId[];
  const ids = nodes.length > 0
    ? siblingIds(scene, nodes)
    : visibleRoots(scene).filter((id) => !exclude.includes(id));
  if (!filter) return ids;
  return ids.filter((id) => {
    const node = scene.get(id);
    return node !== undefined && filter(node);
  });
}

/** The target nodes' boxes, measured as the session measures its subject;
 *  none from a host that measures no boxes. */
export function targetBoxes(q: SnapCollect, scene: AnyScene, filter?: TargetFilter): Bounds[] {
  const drawn = q.drawnBox;
  return drawn ? targetIds(scene, q.exclude, filter).flatMap((id) => (q.drawnAs?.(id) === null ? [] : drawn(id) ?? [])) : [];
}

/**
 * `derive` over the query's target boxes, kept while the scene's version, the
 * excluded ids, what the view draws and the session's `drawnBox` stand still: a drag asks every
 * frame, and nothing it reads changes until it commits. Each session measures
 * its boxes through a `drawnBox` of its own, at the zoom and stroke setting it
 * began with, so a later gesture never reuses boxes an earlier one measured.
 */
export function cachedPerScene<T>(
  derive: (boxes: readonly Bounds[]) => T, filter?: TargetFilter,
): (q: SnapCollect) => T | null {
  let key: { scene: AnyScene; version: number; exclude: string; drawnBox: SnapCollect['drawnBox']; drawn: number | undefined } | null = null;
  let value: T | null = null;
  return (q) => {
    const scene = q.scene;
    if (!scene) return null;
    const version = scene.getVersion();
    const exclude = q.exclude.join('\n');
    if (key === null || key.scene !== scene || key.version !== version || key.exclude !== exclude
      || key.drawnBox !== q.drawnBox || key.drawn !== q.drawnGeneration) {
      value = derive(targetBoxes(q, scene, filter));
      key = { scene, version, exclude, drawnBox: q.drawnBox, drawn: q.drawnGeneration };
    }
    return value;
  };
}
