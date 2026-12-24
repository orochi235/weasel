/**
 * A scene's leaves as the kit's path-making adapters read and mint them: the
 * Pathfinder's `booleansAdapter` here, and path-tools' Create Outlines adapter
 * over the same reads.
 */
import { renderOrderCompare as compareZ, contentKeysOf, sceneInheritedPaintOf, sceneNodeOutline, storesEdits, pathPaintOf, type PathPaint, drawnPose, leafPath, pieceData, storePiece } from '@weasel-js/core';
import { pathInPoseBox, pathInWorld, poseFrameOf, type Path } from '@weasel-js/geom';
import { AUTO_POSE_DESCRIPTOR, poseDescriptorForNode, type PoseDescriptor, sceneMutators, asNodeId, type Scene, withoutPageStructure, scenePoseFrame } from '@weasel-js/core/engine';
import type { OperandsDep } from '@weasel-js/core/engine';
import type { OpsApplier } from '@weasel-js/core';
import type { BooleansReads } from '../booleans/booleans';

/** What an adapter over a canvas's leaves reads, each read when it is used, so the adapter can be made once. */
export interface SceneLeafReads {
  scene(): Scene<unknown, string, unknown>;
  /** The nodes a command acts on: the selection, or a mode's own. */
  operands(): OperandsDep;
  /** Where the adapter's ops are applied, so they land in the scene's history. */
  applier(): OpsApplier;
  poseDescriptor(): PoseDescriptor<unknown> | undefined;
}

/** How {@link createScenePiece} mints a node. */
export interface ScenePieceOptions {
  /** The paint the piece wears in place of its source's. Absent, it keeps the source's. */
  paint?: PathPaint;
  /** The parent it goes under. Default the source's. The piece is stored in the source's frame either way, so a
   *  parent other than the source's must give its children no frame of its own, as a minted envelope group does. */
  parent?: string | null;
  /** Whether it keeps the rest of its source's data, less what described the source's geometry or content
   *  (`pieceData`). Default true; false leaves it its path and paint only. */
  carry?: boolean;
}

/** The leaf behind `id` as a source a piece can be stored in place of; `path` is null for one that is not a free
 *  path leaf, an outlined text node say. Null for no leaf, a locked one, or one in a singular frame, which draws flat. */
function sourceOf(reads: SceneLeafReads, id: string) {
  const sc = reads.scene();
  const node = sc.get(asNodeId(id));
  if (!node || node.kind !== 'mark' || sc.isLocked(node.id) || !storesEdits(sc, node)) return null;
  const frame = scenePoseFrame(sc);
  const g = poseDescriptorForNode(reads.poseDescriptor() ?? AUTO_POSE_DESCRIPTOR, node);
  const drawn = drawnPose(g, frame.world(node.id));
  return drawn ? { node, path: leafPath(sc, node), drawn, frame } : null;
}

function leafOf(reads: SceneLeafReads, id: string) {
  const source = sourceOf(reads, id);
  return source?.path ? { ...source, path: source.path } : null;
}

/**
 * A node holding world-space `path` in place of leaf `sourceId`: the source's layer, kind of pose and frame, and
 * the data `options` says. Not yet in the scene; the caller inserts it. Throws when no leaf stands behind
 * `sourceId`.
 */
export function createScenePiece(reads: SceneLeafReads, path: Path, sourceId: string, options: ScenePieceOptions = {}) {
  const source = sourceOf(reads, sourceId);
  if (!source) throw new Error(`[sceneLeaves] no leaf behind source ${sourceId}`);
  const { paint, carry = true } = options;
  const stored = storePiece(source.drawn, path);
  const sourceData = (source.node.data ?? {}) as Record<string, unknown>;
  const { fill, stroke, ...rest } = sourceData;
  const kept = paint ?? { ...(fill !== undefined ? { fill } : {}), ...(stroke !== undefined ? { stroke } : {}) };
  const data = carry
    ? pieceData({ ...rest, ...kept, path: stored.path }, contentKeysOf(reads.scene(), sourceId))
    : { ...kept, path: stored.path };
  return {
    id: reads.scene().mintId(),
    kind: 'mark' as const,
    layer: source.node.layer,
    parent: options.parent !== undefined ? options.parent : source.node.parent ?? null,
    pose: source.frame.local(asNodeId(sourceId), stored.pose),
    data,
  };
}

/**
 * A `booleansAdapter` over the scene's path leaves (`data.path` drawn through the pose's box) and outlined leaves
 * (`sceneNodeOutline`), acting on the operands. A result is minted from the source it stands in for
 * ({@link createScenePiece}): its layer, parent, frame, and data, with the result's paint in place of the source's
 * when the operation gives one.
 */
export function createSceneBooleansAdapter(
  reads: SceneLeafReads,
): BooleansReads & Required<Pick<BooleansReads, 'getOutline' | 'getPaint' | 'getStrokeFrame' | 'getLocalPath'>> & OpsApplier {
  const tree = () => sceneMutators(reads.scene());
  return {
    getNode: (id) => tree().getNode(id),
    getParent: (id) => tree().getParent(id),
    getChildren: (parentId) => tree().getChildren(parentId),
    setChildOrder: (parentId, ids) => tree().setChildOrder(parentId, ids),
    getSelection: () => withoutPageStructure(reads.scene(), reads.operands().get()),
    getWorldPath: (id) => {
      const leaf = leafOf(reads, id);
      return leaf ? pathInWorld(leaf.path, leaf.drawn.box) : undefined;
    },
    getPaint: (id) => {
      const leaf = leafOf(reads, id);
      return leaf
        ? pathPaintOf(leaf.node.data as Parameters<typeof pathPaintOf>[0], sceneInheritedPaintOf(reads.scene())(leaf.node))
        : undefined;
    },
    getOutline: (id) => {
      const source = sourceOf(reads, id);
      // A path leaf that is not a free one (derived) is no operand, and has no outline to fall back on.
      return source && (source.node.data as { path?: unknown } | null)?.path === undefined
        ? sceneNodeOutline(reads.scene(), id)
        : undefined;
    },
    getStrokeFrame: (id) => {
      const source = sourceOf(reads, id);
      return source ? poseFrameOf(source.drawn.box) : undefined;
    },
    getLocalPath: (id) => {
      const leaf = leafOf(reads, id);
      return leaf ? pathInPoseBox(leaf.path, leaf.drawn.box) : undefined;
    },
    compareZ: (a, b) => compareZ(reads.scene())(a, b),
    createPathNode: (path, _op, sourceId, paint) => createScenePiece(reads, path, sourceId, paint ? { paint } : {}),
    applyOps: (ops, label) => reads.applier().applyOps(ops, label),
  };
}
