/**
 * The kit `createOutlinesAdapter` dep: what Create Outlines and Outline Stroke
 * convert through over a canvas's own leaves. `outlinesPreset` publishes it; a
 * consumer replaces it with `useCreateOutlinesAdapter` from under the canvas.
 */
import { useMemo } from 'react';
import { contentKeysOf, insertLayerOf, pieceData, UNION_OF_CHILDREN, unionOfChildren, useLiveOperands, type OpsApplier, type PresetComponentProps } from '@weasel-js/core';
import { asNodeId, type OperandsDep, type PoseDescriptor, type Scene } from '@weasel-js/core/engine';
import { createSceneBooleansAdapter, createScenePiece, useSceneLeafReads, type SceneLeafReads } from '@weasel-js/editing';
import { useDepSource } from '@weasel-js/routing/react';
import type { CreateOutlinesAdapter } from './createOutlines';

/**
 * A Create Outlines adapter over the scene's leaves, acting on the operands. A source that becomes one path is
 * replaced by it, and the path keeps the rest of the source's data less its content (`pieceData`); a source that
 * becomes several becomes an envelope group of them, and the group keeps that data instead. A source's children stay.
 */
export function createSceneOutlinesAdapter(reads: SceneLeafReads): CreateOutlinesAdapter {
  const {
    getSelection, getOutline, getWorldPath, getPaint, getStrokeFrame, getLocalPath, getNode, getParent, getChildren, applyOps,
  } = createSceneBooleansAdapter(reads);
  return {
    getSelection, getOutline, getWorldPath, getStrokeFrame, getLocalPath, getNode, getParent, getChildren, applyOps,
    getPaint: (id) => {
      const paint = getPaint(id);
      const colors = (reads.scene().get(id)?.data as { vertexColors?: unknown } | null | undefined)?.vertexColors;
      return paint && Array.isArray(colors) ? { ...paint, vertexColors: colors as number[] } : paint;
    },
    getScene: () => reads.scene(),
    createPathNode: (path, sourceId, { fill, stroke, parent, vertexColors }) => {
      const home = reads.scene().get(asNodeId(sourceId))?.parent ?? null;
      // A path under the source's own parent stands in for it; one under a minted group is a part of it, and the
      // group carries the data.
      const piece = createScenePiece(reads, path, sourceId, {
        paint: { fill, ...(stroke !== undefined ? { stroke } : {}) },
        parent,
        carry: parent === home,
      });
      // Per-anchor data is stripped from a piece; the fill Outline Stroke keeps is the source's own path, so its colors go back.
      return vertexColors ? { ...piece, data: { ...piece.data, vertexColors: [...vertexColors] } } : piece;
    },
    createContainerNode: (sourceId, { parent, bounds }) => {
      const scene = reads.scene();
      const source = scene.get(asNodeId(sourceId));
      const { fill: _fill, stroke: _stroke, path: _path, ...rest } = (source?.data ?? {}) as Record<string, unknown>;
      return {
        id: scene.mintId(),
        kind: 'group',
        layer: source?.layer ?? insertLayerOf(scene),
        parent,
        // The group derives its pose from its members: this world envelope is only its first.
        pose: bounds,
        data: pieceData(rest, contentKeysOf(scene, sourceId)),
        dependsOn: 'children',
        derivePose: scene.registry.derivePose?.[UNION_OF_CHILDREN] ?? unionOfChildren,
      } as { id: string };
    },
  };
}

/** Publish {@link createSceneOutlinesAdapter} over `scene`, acting on `operands`. */
export function useCreateOutlinesAdapterDepSource(
  scene: Scene<unknown, string, unknown>,
  operands: OperandsDep,
  applier: OpsApplier,
  poseDescriptor?: PoseDescriptor<unknown>,
): void {
  const reads = useSceneLeafReads(scene, operands, applier, poseDescriptor);
  const outlines = useMemo(() => createSceneOutlinesAdapter(reads), [reads]);
  useDepSource('createOutlinesAdapter', () => outlines);
}

/** `outlinesPreset`'s component: the `createOutlinesAdapter` dep over the canvas's scene. */
export function OutlinesDeps({ canvas }: PresetComponentProps) {
  const operands = useLiveOperands();
  const adapter = useMemo(() => createSceneOutlinesAdapter({
    scene: canvas.scene, operands: () => operands, applier: canvas.adapter, poseDescriptor: canvas.poseDescriptor,
  }), [canvas, operands]);
  useDepSource('createOutlinesAdapter', () => adapter);
  return null;
}
