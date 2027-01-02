import type { InsertBatch } from 'core/ops/create';
import { rectToPlane } from 'core/viewport/parallax';
import type { LayerPlaneOf } from '../deps/insertParent';
/**
 * Synthesize a `<Canvas>`-compatible adapter from a `Scene` primitive.
 * `getPose` / `setPose` return / write **local** coordinates (relative to
 * parent); `getWorldPose` composes them to world through `composeWorldPose`.
 */
import type {
  AreaSelectAdapter,
  ClipboardSnapshot,
  InsertAdapter,
  PasteCtx,
  LassoHitMode,
  LassoSelectAdapter,
  PickingView,
  LayerEnumerableAdapter,
  MoveAdapter,
} from 'core/adapters/types';
import type { LayoutStrategy } from '../../layout/types';
import type { Op } from 'core/ops/types';
import type { Node, Scene } from 'core/scene/types';
import { definesFrame, effectivePose } from 'core/scene/posing/effectivePose';
import { sceneMutators } from 'core/scene/store/sceneMutators';
import type { NodeFnKeys } from 'core/scene/nodeFields/nodeFnFields';
import { asNodeId } from 'core/scene/types';
import { nodeGates } from 'core/scene/nodeState/nodeGates';
import { applyOpsTo } from 'core/applyOps';
import { hitTestRect, hitTestLassoPolygon, regionPickOptions } from 'canvas/deps/hitTestArea';
import type { ScenePickSourceOptions } from 'canvas/picking/pickWalk';
import {
  poseDescriptorForNode,
  translatePoseViaDescriptor,
  visualBoundsViaDescriptor,
  type PoseDescriptor,
} from 'core/geometry/poseDescriptor';
import { AUTO_POSE_DESCRIPTOR } from 'core/geometry/autoPoseDescriptor';
import { composeChildFrame, composesFrames, composeWorldPose, frameAtOrAbove, type PoseAdapter } from 'core/scene/posing/composePose';
import { memoizeCompose } from 'core/scene/posing/composeFrame';
import { scrolledFrames } from 'core/scene/layout/scrollOffsets';
import { insertSite } from '../deps/insertSite';
import type { CanDropIntoDep } from 'interactions/actions/depTypes/layoutDeps';
import { scenePickIds } from '../pixelReads/scenePickIds';
import type { Bounds } from '../../core/viewport/fitViewToBounds';
import { scenePoseTarget } from '../../animation/poseTarget';
import { pasteSceneSnapshot, snapshotSceneSelection, type SceneClipboardEnv } from './sceneClipboard';
import { DUPLICATE_OFFSET } from '../../interactions/actions/params/duplicateOffset';
import type { Rect } from '@weasel-js/geom';

/** A scene adapter's pose reads: the stored pose, the world pose, and the fold between them. */
function scenePoseReads<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>) {
  const composes = composesFrames(scene.composition);
  const compose = memoizeCompose(scene.composition.compose);
  const childFrame = composes ? scrolledFrames(scene) : undefined;
  const reads: PoseAdapter<TPose> & { definesFrame(id: string): boolean } = {
    getParent: (id) => scene.get(asNodeId(id))?.parent ?? null,
    getPose(id) {
      const n = scene.get(asNodeId(id));
      if (!n) throw new Error(`sceneToAdapter: unknown node "${id}"`);
      return effectivePose(scene, n);
    },
    definesFrame(id) {
      const n = scene.get(asNodeId(id));
      return n === undefined || definesFrame(n);
    },
    ...(childFrame ? { childFrame } : {}),
  };
  return {
    getPose: reads.getPose,
    definesFrame: reads.definesFrame,
    getWorldPose: (id: string): TPose => (composes ? composeWorldPose(reads, id, compose) : reads.getPose(id)),
    worldOfStored(id: string, stored: TPose, parent: string | null = reads.getParent(id)): TPose {
      const frame = composes ? frameAtOrAbove(reads, parent) : null;
      return frame === null ? stored : compose(composeChildFrame(reads, frame, compose, id), stored);
    },
    // Only present when it would do something: the render walk skips the fold
    // entirely when this is absent, which is the absolute-pose path.
    ...(composes ? { composePose: compose } : {}),
    ...(childFrame ? { childFrame } : {}),
  };
}

/** Minimal selection contract `sceneToAdapter` needs to wire `getSelection` /
 *  `setSelection`. Matches `useSelection().adapterMethods` plus an imperative
 *  read; pass `useSelection()` itself or `selection.adapterMethods`. */
export interface SceneAdapterSelection {
  get?(): readonly string[];
  set?(ids: readonly string[]): void;
  getSelection?(): readonly string[];
  setSelection?(ids: readonly string[]): void;
}

/** Everything the interaction layer can ask of a scene, as one type: the
 *  move, selection, layer and reorder contracts combined.
 *  `<SceneCanvas>` synthesizes one of these, which is why most consumers never
 *  touch an adapter directly. */
export type SceneCanvasAdapter<TData, TLayer extends string, TPose> =
  & MoveAdapter<Node<TData, TLayer, TPose>, TPose>
  & AreaSelectAdapter
  & LassoSelectAdapter
  & LayerEnumerableAdapter<TLayer>
  // The sibling z-order reorder ops write; a `null` parent is the root list.
  & { getChildren(parentId: string | null): string[]; setChildOrder(parentId: string | null, ids: string[]): void }
  & Partial<InsertAdapter<Node<TData, TLayer, TPose>>>
  // Optional on the underlying adapter contracts, but unconditionally
  // provided by a scene-backed adapter.
  & {
      getParent(id: string): string | null;
      getLayers: NonNullable<LayerEnumerableAdapter<TLayer>['getLayers']>;
      /** The node's pose with every ancestor's frame folded in. Equal to
       *  `getPose` unless the scene composes poses. */
      getWorldPose(id: string): TPose;
      /** Where `id` is drawn if it stores `stored`: `stored` folded into the
       *  child frame of the nearest frame at or above its parent: `parent`
       *  when given, as for a node the scene does not hold. */
      worldOfStored(id: string, stored: TPose, parent?: string | null): TPose;
      /** Whether `id`'s pose is a frame its children are expressed in — see
       *  `definesFrame`. */
      definesFrame(id: string): boolean;
      /** Present only when a composing strategy is configured; the render
       *  walk feature-detects it. */
      composePose?(parent: TPose, child: TPose): TPose;
      /** The frame a container gives its children, scrolled by the scene's
       *  `scroll` offset — see `PoseAdapter.childFrame`. Present only when the
       *  composition can scroll. */
      childFrame?(id: string, world: TPose, child?: string): TPose;
      /** The `pickId` a node's paint carries into an id frame: `scenePickIds`. */
      pickIdOf?(id: string): number;
      /** `Scene.childrenVersion`: moves whenever a child of `id` or the list of them can have changed. */
      childrenVersion?(id: string): number;
      /** `Scene.incarnation`: tells the node `id` names from a later one of the same id. */
      incarnation(id: string): number | undefined;
      getSelection(): readonly string[];
      setSelection(ids: readonly string[]): void;
      /** Add `node` as it is. A function it lost to JSON is the one `fnKeys` names in the scene's registry. */
      insertNodes?(...args: Parameters<InsertBatch<Node<TData, TLayer, TPose>>>): void;
      insertNode(node: Node<TData, TLayer, TPose>, index?: number, fnKeys?: NodeFnKeys, parentId?: string | null): void;
      /** The registry keys of the functions `ids` carry: what an insert or a delete op records to save. */
      getFnKeys(ids: readonly string[]): NodeFnKeys[];
      removeNode(id: string): void;
      /** Remove `ids` and what they take, leaving each node of `keep` untouched: what an insert's undo writes through. */
      removeNodes(ids: readonly string[], keep?: readonly string[], undoInsert?: boolean): void;
      /** Replace a node's `data` — what a `setData` op writes through. */
      setData(id: string, data: TData): void;
      /** Swap a container's layout — what a `setLayout` op writes through. */
      setLayout(id: string, layout: LayoutStrategy<TPose> | string | null): void;
      /** Move a node to another layer — what a `setLayer` op writes through. */
      setLayer(id: string, layer: TLayer): void;
      /** Retarget a derived node's sources — what a `setDependsOn` op writes through. */
      setDependsOn(id: string, dependsOn: readonly string[] | 'children' | undefined): void;
      /** Hide or show a node — what a `setHidden` op writes through. */
      setHidden(id: string, hidden: boolean): void;
      /** Lock or unlock a node — what a `setLocked` op writes through. */
      setLocked(id: string, locked: boolean): void;
      getRemovalClosure(ids: readonly string[], keep?: readonly string[]): string[];
      /** Apply `ops`, as one undo entry with `label`. The scene-backed adapter answers false where the scene refused
       *  the batch (`Scene.applyBatch`), and true otherwise. */
      applyOps(ops: Op[], label?: string): void | boolean;
      snapshotSelection(ids: string[]): ClipboardSnapshot;
      commitPaste(
        clipboard: ClipboardSnapshot,
        offset: { dx: number; dy: number },
        ctx?: PasteCtx,
      ): Node<TData, TLayer, TPose>[];
      getPasteOffset(clipboard: ClipboardSnapshot): { dx: number; dy: number };
      /** The scene: every adapter over it shares one run of pastes. */
      readonly pasteRunOwner: object;
    };

/** Optional extras for the synthesized adapter. Pass `commitInsert` to wire
 *  the insert gesture into a Scene-owned canvas; the returned object becomes
 *  a leaf on the layer named by `layer` (default `'default'`). */
export interface SceneToAdapterOptions<TData, TLayer extends string, TPose> {
  /** Factory for new objects. Returning `null` aborts the insert. */
  commitInsert?: (bounds: Bounds) => {
    pose: TPose;
    data: TData;
    id?: string;
  } | null;
  /** Layer to place inserted nodes on. Defaults to the trivial-form layer. */
  insertLayer?: TLayer;
  /** Selection source: the result of `useSelection()` (or its
   *  `adapterMethods`). When omitted, the adapter reads and writes the
   *  scene's own selection. */
  selection?: SceneAdapterSelection;
  /** How to read and rewrite this scene's poses. Default `AUTO_POSE_DESCRIPTOR`. */
  poseDescriptor?: PoseDescriptor<TPose>;
  /** The container a paste lands in, read at each paste: `<SceneCanvas>` passes the `insertInto` dep's. */
  pasteInto?: () => string | null;
  /** The `canDropInto` dep, read at each paste: `<SceneCanvas>` passes its dep registry's. */
  canDropInto?: () => CanDropIntoDep | undefined;
  /** A live lookup of layer planes relative to the camera that supplies the paste point. */
  planeOf?: () => LayerPlaneOf | null;
}

/** Derive the adapter for a scene. Reads go straight to the scene; writes are
 *  ops applied through its history, so anything done through the adapter is
 *  undoable. A container's pose is a frame its children are stored in, so the
 *  one pose written moves its contents. */
export function sceneToAdapter<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  options: SceneToAdapterOptions<TData, TLayer, TPose> = {},
): SceneCanvasAdapter<TData, TLayer, TPose> {
  const sel = options.selection;
  // Called on `sel`, so a selection class whose methods read its own fields works.
  const getSelection = (sel?.getSelection ?? sel?.get)?.bind(sel) ?? (() => [...scene.getSelection()] as string[]);
  const setSelection = (sel?.setSelection ?? sel?.set)?.bind(sel)
    ?? ((ids: readonly string[]) => scene.setSelection(ids.map(asNodeId)));
  const d = (options.poseDescriptor ?? AUTO_POSE_DESCRIPTOR) as PoseDescriptor<TPose>;
  const poseBounds = (p: TPose, node: unknown): Bounds =>
    visualBoundsViaDescriptor(p, poseDescriptorForNode(d, node));
  const translate = (p: TPose, dx: number, dy: number, node?: unknown): TPose =>
    translatePoseViaDescriptor(p, dx, dy, node === undefined ? d : poseDescriptorForNode(d, node));

  const pickOpts: ScenePickSourceOptions<unknown> = {};
  // The asking view's layer gate and camera, over the adapter's own options.
  const pickOptsFor = (view: PickingView | undefined): ScenePickSourceOptions<unknown> =>
    (view ? { ...pickOpts, ...regionPickOptions(view, undefined) } : pickOpts);

  const clipboardEnv: SceneClipboardEnv<TData, TLayer, TPose> = {
    scene,
    worldPoseOf: (id) => adapter.getWorldPose(id),
    frameAtOrAbove: (id) => frameAtOrAbove(adapter, id),
    poseBounds,
    translate,
    ...(options.planeOf ? {
      planeOf: options.planeOf,
      remapPose(pose, map, node) {
        const descriptor = poseDescriptorForNode(d, node);
        const bounds = descriptor.getBounds(pose);
        return descriptor.remapBounds(pose, bounds, rectToPlane(map, bounds));
      },
    } : {}),
    ...(options.pasteInto ? {
      landing: (arriving) => insertSite(scene as never, { into: options.pasteInto!(), canDropInto: options.canDropInto?.(), planeOf: options.planeOf?.() ?? undefined, arriving }),
    } : {}),
    ...(options.canDropInto ? { canDropInto: options.canDropInto } : {}),
  };

  const adapter: SceneCanvasAdapter<TData, TLayer, TPose> = {
    ...sceneMutators(scene),
    // What is shown, where the mutators' other users read the document:
    // the nodes not hidden, and the effective pose.
    getNodes() {
      const gates = nodeGates(scene);
      return scene.renderOrderNodes().filter((n) => !gates.hidden(n.id));
    },
    ...scenePoseReads(scene),
    poseHistory: {
      index: scene.historyIndex,
      lastApplied() {
        const index = scene.historyIndex();
        return index > 0 ? scene.historyEntries().at(index - 1)?.id : undefined;
      },
      isApplied(id) {
        const at = scene.historyEntries().findIndex((entry) => entry.id === id);
        return at >= 0 && at < scene.historyIndex();
      },
    },
    getDocumentPose: (id) => scene.get(asNodeId(id))?.pose,
    poseDescriptor: d,
    untracked: (fn) => scene.untracked(fn),
    poseTarget: (id, descriptor) => scenePoseTarget(scene, id, descriptor ?? d),
    getLayers: () => scene.layers.map((l) => ({ id: l.id, visible: l.visible, locked: l.locked, parallax: l.parallax })),
    pickIdOf: (id) => scenePickIds(scene).pickIdOf(id),
    childrenVersion: (id) => scene.childrenVersion(asNodeId(id)),
    incarnation: (id) => scene.incarnation(asNodeId(id)),
    subscribeLayers: (listener) => scene.subscribe(listener),
    getLayout: (id) => scene.layoutOf(asNodeId(id)),
    // With a label the ops are one batch checkpoint; without one each op
    // lands in a scene method, which records it as a bare call does.
    applyOps(ops: Op[], label?: string) {
      if (label !== undefined) return scene.applyBatch(ops, label, this);
      applyOpsTo(this, ops);
      return true;
    },
    getSelection,
    setSelection,
    // The live marquee's and lasso's own hit-tests. Groups come back:
    // this adapter's consumer has nothing to fold children into them.
    hitTestArea(rect: Bounds, view?: PickingView) {
      return hitTestRect(
        scene,
        rect,
        pickOptsFor(view),
        d as PoseDescriptor<unknown>,
        { includeGroups: true },
      );
    },
    hitTestLasso(polygon, mode: LassoHitMode, view?: PickingView) {
      return hitTestLassoPolygon(
        scene,
        polygon,
        mode,
        pickOptsFor(view),
        d as PoseDescriptor<unknown>,
        { includeGroups: true },
      );
    },
    // A pure factory: it constructs a Node spec but does NOT touch the scene.
    // The `InsertOp` → `adapter.insertNode` → `scene.add` path is the sole
    // insertion path. Calling `scene.add` here too would double-insert, and
    // the second add throws on id collision.
    ...(options.commitInsert
      ? {
          commitInsert: (bounds: Rect) => {
            const created = options.commitInsert!(bounds);
            if (!created) return null;
            const layer = (options.insertLayer ?? ('default' as TLayer));
            const id = created.id === undefined ? scene.mintId() : asNodeId(created.id);
            return {
              kind: 'mark',
              id,
              layer,
              pose: created.pose,
              data: created.data,
              parent: null,
            } as Node<TData, TLayer, TPose>;
          },
        }
      : {}),
    // Clipboard seam (`useClipboardOps` / the paste ingestion path).
    snapshotSelection(ids: string[]): ClipboardSnapshot {
      return snapshotSceneSelection(clipboardEnv, ids);
    },
    commitPaste(
      clipboard: ClipboardSnapshot,
      offset: { dx: number; dy: number },
      ctx?: PasteCtx,
    ): Node<TData, TLayer, TPose>[] {
      return pasteSceneSnapshot(clipboardEnv, clipboard, offset, ctx);
    },
    // Constant cascade: the paste recipe sums one step per paste of a copy,
    // so repeated pastes land one offset further each time.
    getPasteOffset(): { dx: number; dy: number } {
      return { dx: DUPLICATE_OFFSET, dy: DUPLICATE_OFFSET };
    },
    // Every adapter over this scene, a canvas's or an app's own, pastes on from one run.
    pasteRunOwner: scene,
  };

  return adapter;
}
