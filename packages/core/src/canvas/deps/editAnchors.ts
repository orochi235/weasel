/**
 * `useEditAnchorsDepSource` — wires the `editAnchors` dep.
 *
 * A node's editable polygon lives in one of two places: the pose itself
 * (`pose.kind === 'polygon'`), or `data.path` with a rect pose, stored pose-local.
 * `getEditablePath` returns it in **world coords** either way, and `applyEdit` commits in the
 * correct storage shape as one undoable batch, preserving the render invariant
 * `pathInWorld(stored, pose) === world`. What the node keeps per anchor — a `data.skin`, vertex
 * colors — is renumbered in that batch when the caller says where the points came from, and each path-edit extension finishes
 * the edit first (`PathEditExtension.finishEdit`). Live previews ride the standard
 * `OngoingHandle.previewIds/Pose/Data` triple — this dep doesn't own preview state.
 */
import { useState } from 'react';
import { useDepRegistry, useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { EditAnchorsDep } from 'interactions/actions/depTypes/depSchema';
import { createCommitSelectionOps } from 'interactions/actions/defaultCommitAdapter';
import { locksOf, type EditAnchorsParams } from 'interactions/actions/edit-anchors/params';
import type { Scene, NodeId } from 'core/scene/types';
import type { SelectionApi } from '@weasel-js/routing';
import { asPolygonPath, pathThroughPoseFrame, remapAnchorSelection, type PointOrigin, type PolygonPath } from '@weasel-js/geom';
import { sceneOverridePathAt } from 'canvas/nodeDraw/derivedPath';
import { anchorDataPatch } from 'domains/paths/anchorData';
import { anchorIndexUnder } from 'domains/paths/anchorUnder';
import { classifyPathStorage, formInUse, pathEditPathOf, resolveEditablePathOf } from 'domains/paths/editablePath';
import { documentFramesOf, shownNodeOf } from 'domains/paths/nodeFrame';
import { nodeShapesOf } from 'canvas/shapeTrait/nodeShapeRegistry';
import type { PathEditExtension } from 'domains/paths/pathEditExtension';
import {
  finishCtx, finishEdit, otherOps, pathEditFollower, reshapeOps, type EditableNode,
} from './pathEditCommits';
import { useTransformFollower } from './transformFollowers';
import { createPathEditState, isSelectedNode, type PathEditState } from 'domains/paths/pathEditState';
import { createSetAnchorSelectionOp, type AnchorSelectionHolder } from 'domains/paths/anchorSelectionOp';
import { resolveParams, type ActionTunings } from '@weasel-js/routing';
import type { Op } from 'core/ops/types';
import { writtenBy } from 'core/ops/writtenBy';
import { quantizedShape } from 'core/scene/poseWrites/outputGrid';
import { deriveParallaxView } from 'core/viewport/parallax';
import { heldMark, identifiedMark } from 'domains/paths/selectedMark';
import type { View } from 'core/viewport/view';
import type {} from '../../interactions/actions/params/actionParamSchema';

/** What a dep source writes its batch through. An adapter satisfies it. */
export interface OpsApplier {
  /** Apply `ops`. May answer false where the scene refused them, as the scene adapter does; an adapter that records
   *  them elsewhere answers nothing, and the caller cannot tell from the scene whether they landed. */
  applyOps(ops: Op[], label?: string): void | boolean;
}

/** The part of a `PathEditState` the dep reads and writes. */
export type EditAnchorsStateRef =
  & Omit<PathEditState, 'subscribe' | 'getEditingIds' | 'setExtensions' | 'reconcileHost' | 'getEditTarget' | 'setRequestedSelection'>
  & Partial<Pick<PathEditState, 'getEditTarget' | 'setRequestedSelection'>>;

const editTargetOf = (state: EditAnchorsStateRef): string => state.getEditTarget?.() ?? state.getStoredId();
/** The same, with the change notice chrome reading the dep waits on. */
export type EditAnchorsStateSource = EditAnchorsStateRef & Partial<Pick<PathEditState, 'subscribe'>>;

export { resolveEditablePathOf };

function tunedHandleLock(tune: ActionTunings | undefined): EditAnchorsParams['handleLock'] {
  return resolveParams(tune?.editAnchors?.params)?.handleLock;
}

const EMPTY_ANCHOR_SELECTION: ReadonlySet<number> = new Set<number>();

/**
 * Publish the `editAnchors` dep for `scene`: its path access and commits
 * through `adapter`, and the edit state of `externalState` (or one of its
 * own), with the extensions that state holds finishing every edit.
 */
export function useEditAnchorsDepSource(
  scene: Scene<unknown, string, unknown>,
  selection: SelectionApi,
  adapter: OpsApplier,
  externalState?: EditAnchorsStateRef,
  /** `<SceneCanvas tune>`: the handle locks start from its `editAnchors`
   *  `handleLock` param until a toggle sets them. */
  tune?: ActionTunings,
): void {
  const registry = useDepRegistry();
  const tuneRef = useLatest(tune);
  const sceneRef = useLatest(scene);
  const selectionRef = useLatest(selection);
  const adapterRef = useLatest(adapter);

  // A caller that shares the state with nothing else gets one of its own.
  const [ownState] = useState(() => createPathEditState({
    isSelectedNode: (id) => isSelectedNode(sceneRef.current, selectionRef.current, id),
  }));
  const stateRef = useLatest(externalState ?? ownState);

  useDepSource('editAnchors', (): EditAnchorsDep => {
    const sc = sceneRef.current;
    const ad = adapterRef.current;
    const state = stateRef.current;
    const effectiveId = state.getEditingId();
    // The path this dep's writes belong to: the one it resolved on, or the one it asked for since. A request made
    // elsewhere changes the target and ends its claim.
    let ownedId = state.getStoredId();
    let ownedTarget = editTargetOf(state);
    const ownedPart = (live: EditAnchorsStateRef, clearing: boolean): 'open' | 'requested' | null => {
      if (ownedId === '' || editTargetOf(live) !== ownedTarget) return null;
      if (live.getStoredId() !== ownedId) return ownedTarget === ownedId ? 'requested' : null;
      return clearing || live.getEditingId() === ownedId ? 'open' : null;
    };
    // Anchor selection and the marquee belong to one specific edited node, so never
    // hand them out alongside an empty id.
    const selectedAnchors = effectiveId ? state.getSelectedAnchors() : EMPTY_ANCHOR_SELECTION;
    const marquee = effectiveId ? state.getMarquee() : null;
    const access = pathAccess(sc, ad, state.getExtensions(), () => stateRef.current);
    return {
      editingId: effectiveId,
      // Every setter reads the state as it is when called, not as it was when the dep
      // resolved: a drag holds the dep from its press, and the edit can change under it.
      setEditingId(id: string | null) {
        const live = stateRef.current;
        const was = live.getStoredId();
        const next = id ?? '';
        if (was !== next) {
          registry.get('dispatchTrace')?.recordModeSwitch(
            'editAnchors.editingId',
            was || null,
            next || null,
            next ? 'enter' : 'exit',
          );
        }
        live.setEditingId(id);
        ownedId = ownedTarget = editTargetOf(live);
      },
      selectedAnchors,
      setSelectedAnchors(next: Iterable<number>) {
        const live = stateRef.current;
        const set = new Set(next);
        const part = ownedPart(live, set.size === 0);
        if (part === 'requested') live.setRequestedSelection?.({ anchors: set });
        if (part !== 'open') return;
        if (set.size > 0) live.setSelectedMark(null);
        live.setSelectedAnchors(set);
      },
      // Asked when read, since the list a mark numbers can change while the dep is held.
      get selectedMark() {
        const live = stateRef.current;
        if (live !== state || !effectiveId || live.getEditingId() !== effectiveId) return null;
        return heldMark(live.getSelectedMark(), live.getExtensions(), shownNodeOf(sc, effectiveId, 'document'));
      },
      setSelectedMark(mark) {
        const live = stateRef.current;
        const part = ownedPart(live, mark === null);
        if (part === null) return;
        const identified = mark && identifiedMark(mark, live.getExtensions(), shownNodeOf(sc, ownedId, 'document'));
        if (part === 'requested') {
          live.setRequestedSelection?.({ mark: identified });
          return;
        }
        if (mark !== null) live.setSelectedAnchors(EMPTY_ANCHOR_SELECTION);
        live.setSelectedMark(identified);
      },
      extensions: state.getExtensions(),
      shapes: nodeShapesOf(sc),
      marquee,
      setMarquee(rect) {
        const live = stateRef.current;
        if (ownedPart(live, rect === null) !== 'open') return;
        live.setMarquee(rect);
      },
      // A getter, for the same reason.
      get handleLocks() {
        return stateRef.current.getHandleLocks() ?? locksOf(tunedHandleLock(tuneRef.current));
      },
      setHandleLocks(next) {
        stateRef.current.setHandleLocks(next);
        registry.changed?.();
      },
      anchorUnder(world, drawnScale) {
        if (!effectiveId) return -1;
        const reachPx = registry.get('kitSettings')?.get('targets.anchorClickPx');
        const camera = drawnScale === undefined ? registry.get('view')?.get() : undefined;
        const scale = drawnScale ?? (camera && drawnViewOf(sc, effectiveId, camera).scale);
        return anchorIndexUnder(access.getEditablePath(effectiveId), world, reachPx, scale);
      },
      ...access,
    };
  });
  useTransformFollower(() => pathEditFollower(sceneRef.current, stateRef.current.getExtensions()));
}

/** The view node `id` is drawn with: its layer's parallax view of `camera`, else the camera. A point in the node's
 *  own plane is measured on screen at this view's scale. */
function drawnViewOf(sc: Scene<unknown, string, unknown>, id: string, camera: View): View {
  const layer = sc.get(id as NodeId)?.layer;
  const parallax = layer === undefined ? undefined : sc.layers.find((l) => l.id === layer)?.parallax;
  return parallax ? deriveParallaxView(camera, parallax) : camera;
}

/** The path path edit edits for `id` in `sc`, read through `extensions`, in world coords; null for a node that
 *  stores no edits. */
export function editablePathIn(
  sc: Scene<unknown, string, unknown>, id: string, extensions: readonly PathEditExtension[],
): PolygonPath | null {
  // Read and stored as the document holds the node, as the commit stores it.
  return (documentFramesOf(sc)(sc.get(id as NodeId))?.inverts ?? true)
    ? pathEditPathOf(shownNodeOf(sc, id, 'document'), extensions, nodeShapesOf(sc))
    : null;
}

function pathAccess(
  sc: Scene<unknown, string, unknown>,
  ad: OpsApplier,
  extensions: readonly PathEditExtension[],
  anchorSelection: () => AnchorSelectionHolder,
): Pick<
  EditAnchorsDep,
  | 'getActiveRepresentation' | 'getEditablePath' | 'getOutlinePath' | 'getStorageKind' | 'getNodeShape' | 'applyEdit' | 'editOps' | 'editedShapes'
  | 'finishEdit'
  | 'store' | 'storedPose' | 'quantized'
> {
  let overridePathAt: ReturnType<typeof sceneOverridePathAt<unknown, string, unknown>> | undefined;
  // The ops committing an edit writes and the nodes they delete, or null when there is no node or an extension
  // cannot finish the edit.
  const frameOps = (
    id: string, worldPath: unknown, label: string, origins?: readonly (PointOrigin | null)[],
  ) => {
    const node = shownNodeOf(sc, id, 'document') as EditableNode | undefined;
    if (!node) return null;
    const done = finishEdit(extensions, node, worldPath as PolygonPath, origins, finishCtx(sc, id, extensions));
    if (!done) return null;
    // A form's origins number the anchors of its edit path, not data.path's.
    const before = done.origins && !formInUse(node, extensions, nodeShapesOf(sc)) ? resolveEditablePathOf(node, nodeShapesOf(sc)) : null;
    const patch = { ...(before && done.origins ? anchorDataPatch(node.data, before, done.path, done.origins) : {}), ...done.data };
    const primary = reshapeOps(sc, id, done.path, label, Object.keys(patch).length > 0 ? patch : null, extensions, done.origins);
    if (primary.length === 0) return null;
    const companions = otherOps(sc, done.others, label, extensions);
    if (!companions) return null;
    return { ops: [...primary, ...companions.ops], removed: companions.removed, done };
  };
  const editOps = (id: string, worldPath: unknown, label: string, origins?: readonly (PointOrigin | null)[]): Op[] =>
    frameOps(id, worldPath, label, origins)?.ops ?? [];
  const editedShapes = (id: string, worldPath: unknown, origins?: readonly (PointOrigin | null)[]) => {
    const frame = frameOps(id, worldPath, 'preview', origins);
    const written = frame && writtenBy(sc, frame.ops);
    if (!written?.has(id)) return null;
    const shapes = new Map<string, { pose: unknown; data: unknown; layer?: string } | null>();
    for (const [pid, w] of written) shapes.set(pid, { pose: w.pose, data: w.data });
    for (const pid of frame!.removed) if (pid !== id && sc.get(pid)) shapes.set(pid, null);
    return shapes;
  };
  return {
    getActiveRepresentation: (id: string) =>
      formInUse(shownNodeOf(sc, id, 'document'), extensions, nodeShapesOf(sc))?.representation ?? null,
    getEditablePath: (id: string) => editablePathIn(sc, id, extensions),
    getOutlinePath(id: string): PolygonPath | null {
      const node = shownNodeOf(sc, id);
      if (node && sc.overrides.read(node.id)?.path !== undefined) {
        overridePathAt ??= sceneOverridePathAt(sc);
        const override = overridePathAt(sc.get(node.id)!, node.pose);
        if (override !== undefined) return asPolygonPath(pathThroughPoseFrame(override, node.pose));
      }
      return resolveEditablePathOf(node, nodeShapesOf(sc));
    },
    getStorageKind(id: string): 'pose' | 'data' | null {
      const node = sc.get(id as NodeId);
      const storage = classifyPathStorage(node as { pose: unknown; data: unknown }, nodeShapesOf(sc));
      return storage?.kind ?? null;
    },
    getNodeShape(id: string): { pose: unknown; data: unknown; layer?: string } | null {
      const node = shownNodeOf(sc, id);
      if (!node) return null;
      // The shown pose with the stored data: an edit made from it commits, and an override must not be written.
      return { pose: node.pose, data: sc.get(id as NodeId)!.data, layer: node.layer };
    },
    storedPose(id: string, worldPose: unknown): unknown {
      // The frame the commit stores through (`reshapeOps`), so the preview is the commit.
      const frame = documentFramesOf(sc)(sc.get(id as NodeId));
      return frame ? frame.local(worldPose) : worldPose;
    },
    quantized: (_id, stored) => quantizedShape(sc, stored),
    applyEdit(id, worldPath, label, origins, select, anchors) {
      const frame = frameOps(id, worldPath, label, origins);
      if (!frame?.ops.length) return false;
      const live = anchorSelection();
      const from = live.getEditingId() === id ? [...live.getSelectedAnchors()] : [];
      const requested = anchors ?? from;
      const { path, finishOrigins } = frame.done;
      const to = finishOrigins ? remapAnchorSelection(worldPath as PolygonPath, path, finishOrigins, requested) : [...requested];
      const selectAnchors = createSetAnchorSelectionOp(anchorSelection, id, from, to, label);
      return ad.applyOps([...frame.ops, ...createCommitSelectionOps(select, id, label), selectAnchors], label) !== false;
    },
    editOps,
    editedShapes,
    finishEdit(id: string, worldPath: unknown, origins?: readonly (PointOrigin | null)[]) {
      const node = shownNodeOf(sc, id, 'document') as EditableNode | undefined;
      if (!node) return { path: worldPath, others: [] };
      const done = finishEdit(extensions, node, worldPath as PolygonPath, origins, finishCtx(sc, id, extensions));
      if (!done) return null;
      return {
        path: done.path, others: [...done.others.values()], ...(done.data ? { data: done.data } : {}),
        ...(done.origins ? { origins: done.origins } : {}),
        ...(done.finishOrigins ? { finishOrigins: done.finishOrigins } : {}),
      };
    },
    store(id, worldPath, label, data) {
      const ops = reshapeOps(sc, id, worldPath as PolygonPath, label, data ?? null, extensions);
      if (ops.length > 0) ad.applyOps(ops, label);
    },
  };
}
