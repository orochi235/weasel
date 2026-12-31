/**
 * The `DepSchema` entries a host of any dimension sources, and the value types
 * they name. The 2D canvas's own entries — booleans, outlines, anchor editing,
 * ingestion, preview paths, notices — are in `depSchema.ts`, which re-exports
 * these. Consumer apps add their own entries by declaration-merging against
 * `'@weasel-js/routing'` in their own files.
 */

import type { SelectionApi } from '@weasel-js/routing';
import type { View } from 'core/viewport/view';
import type { FramedRect } from '@weasel-js/geom';
import type { PlaneMap } from 'core/viewport/parallax';
import type { DecayLoopOptions } from 'core/viewport/useDecayLoop';
import type { ViewAnimationOptions } from 'core/viewport/useViewAnimation';
import type { Scene } from 'core/scene/types';
import type { Op } from 'core/ops/types';
import type { RunLifecycleOptions } from '../transforms/runLifecycle';
import type { History } from '@weasel-js/history';
import type { ActionsRegistry } from '@weasel-js/routing';
import type { BoundsConstraint } from '../../gestures/types';
import type { PoseDescriptor } from '../../../core/geometry/poseDescriptor';
import type { GeometryProjection } from '../transforms/geometryProjection';
import type { DebugSink, LongPressState } from '@weasel-js/routing';
import type { SnapDep } from './snapDep';
import type { EnteredGroupApi } from 'canvas/deps/enteredGroup';
import type { TransformFollower, TransformPreviewNode, TransformPreviewRemoval } from '../transforms/transformFinish';
import type { ColorAtDep, NodeAtPointDep, AreaSelectDep, LassoSelectDep } from './regionSelectDeps';
import type { PickingView } from 'core/adapters/types';
import type { InsertDep, InsertEnds, InsertPeek, InsertExtras, PathSymmetryDep, InsertIntoDep, InsertLive } from './insertDeps';
import type { CommitSelection } from '../defaultCommitAdapter';
import type { ArrivingNode, LayoutDep, CanDropIntoDep } from './layoutDeps';
import type { CanSwapDep } from '../targets/canSwap';
import type { ClipboardDep } from './editDeps';
import type { OperandsDep } from './operands';

export type { EnteredGroupApi, TransformFollower, TransformPreviewNode, TransformPreviewRemoval };
export type { SnapDep, SnapGeometry } from './snapDep';
export type { ColorAtDep, PickingView, NodeAtPointDep, AreaSelectDep, LassoSelectDep };
export type { InsertDep, InsertEnds, InsertPeek, InsertExtras, CommitSelection, PathSymmetryDep, InsertIntoDep, InsertLive };
export type { LayoutDep, ArrivingNode, CanDropIntoDep, CanSwapDep };
export type { ClipboardDep };
export type { OperandsDep };

/** Minimal view API the action layer consumes. */
export interface ViewApi {
  get(): View;
  set(v: View): void;
  /** Whether the camera accepts writes now. Omitted for writable cameras. */
  canSet?(): boolean;
  /** The camera dep for a pointer's view, published by the root canvas. */
  viewFor?(viewId: string | null): ViewApi | undefined;
  /** How this camera's world maps into the world the invocation edits in,
   *  when that is a parallax plane — set by `inPlane` on the view it hands a
   *  wrapped action. Absent or null: the camera's own world. */
  plane?(): PlaneMap | null;
  /** How the world the invocation edits in maps into the world `layer`'s
   *  nodes are stored in, read now — set by `inPlane` alongside `plane`.
   *  Absent or null: the same world. */
  planeOf?(layer: string): PlaneMap | null;
  /** Optional recenter callback. When wired, `viewportZoomAction`'s `reset`
   *  branch (Cmd-0) calls this instead of resetting to identity. Return the
   *  target `View` to let the action animate there; return nothing to keep
   *  dispatching the view yourself. */
  recenter?(): View | void;
  /** The world rect the scene's content covers, a gesture in flight
   *  included; `null` when nothing is drawn. When wired, `viewportZoomAction`'s
   *  `fit` branch (Cmd-Alt-0) fits the view to it. */
  contentBounds?(): FramedRect | null;
  /** Optional canvas-local host dimensions (CSS px). When wired,
   *  `viewportZoomAction`'s keyboard branches (Cmd+= / Cmd+-) anchor at the
   *  host center instead of the top-left origin. Null when the host isn't
   *  measurable (unmounted). */
  hostSize?(): { width: number; height: number } | null;
  /** Optional camera animation. `<SceneCanvas>` wires these three; a consumer
   *  publishing their own `view` dep need not, and actions fall back to `set`. */
  animate?(to: View, opts?: ViewAnimationOptions): void;
  stopAnimation?(): void;
  /** Where an in-flight camera animation is heading, or null. Compute the next
   *  discrete step from this so repeated presses compound. */
  animationTarget?(): View | null;
  /** Optional momentum decay. `<SceneCanvas>` wires this from `useDecayLoop`;
   *  a consumer publishing their own `view` dep need not, and `viewport.dragPan`
   *  simply lands the pan without coasting. */
  decay?(config: DecayLoopOptions): void;
  stopDecay?(): void;
  /** Whether a scene layer reaches the screen in this view — its own
   *  `layerVisibility` / `layerOrder`, on top of the scene's `visible` flag.
   *  Absent: this view paints every layer the scene shows. Selecting actions
   *  pass over what the asking view does not paint. */
  layerIsPainted?(layerId: string): boolean;
  /** Where this view paints each scene layer, higher being nearer the top. Absent, or
   *  null, it paints them in the document's order. A region pick answers in this order. */
  layerRanks?(): ReadonlyMap<string, number> | null;
}

/**
 * Adapter dep for `resizeAction`: bounds-frame behaviors (e.g.
 * `clampMinSize`) and group-expansion (`expandIds`). Snapping is the `snap`
 * dep's.
 */
export interface ResizePolicy extends RunLifecycleOptions {
  /** Bounds-frame constraints: each reads and rewrites the box the drag shapes, `{x,y,width,height}`, whatever
   *  the pose, and is handed that box, never a node's stored pose. */
  constraints: readonly BoundsConstraint[];
  /** Group-expansion at gesture start. Identity (`ids => ids`) when group
   *  resize isn't wanted. */
  expandIds: (ids: string[]) => string[];
}

/**
 * The names an action may declare in `requires`, and what each resolves to.
 *
 * This is the whole vocabulary of things an action can reach — selection,
 * scene, view, history, and the rest. The interface is declared in
 * `@weasel-js/routing`, which knows that an action names its dependencies and
 * declares the few its own machinery publishes (`activeTool` among them); these entries are the kit's, merged in from
 * outside exactly the way a consumer merges its own
 * (`declare module '@weasel-js/routing'`).
 */
declare module '@weasel-js/routing' {
  interface DepSchema {
    /** Kit selection state — ids of currently selected nodes. */
    selection: SelectionApi;
    /** The ids an edit acts on, and where it hands back what it leaves: every editing action reads this,
     *  not `selection`. `useStandardDeps` answers it with the `selection` dep unless a host sources its own
     *  (`createOperandList`, or anything else holding ids). */
    operands: OperandsDep;
    /** The group the user has entered, or null — session state beside the
     *  selection, not scene data and not undoable. Optional: absent means
     *  inside no group. */
    enteredGroup?: EnteredGroupApi;
    /** What a range click covers, the way the select tool ranges, for an action that applies a
     *  click outside it. Sourced by `<SceneCanvas>`; absent, a range walks the selection's order. */
    selectRange?: import('canvas/hitTargets/selectRange').SelectRangeDep;
    /** Current viewport — camera position + scale. */
    view: ViewApi;
    /**
     * Scene tree — structural reads + undoable mutations.
     *
     * The entry uses the fully-erased form `Scene<unknown, string, unknown>`
     * because `DepSchema` must be concrete; any `Scene<MyData, MyLayer,
     * MyPose>` is assignable to it. Actions that need a typed scene back
     * should cast: `deps.scene as Scene<MyData, MyLayer, MyPose>`.
     */
    scene: Scene<unknown, string, unknown>;
    /** Undo/redo history bound to the current scene. */
    history: History;
    /** Area-select dep — AABB hit-test + selection read/write. Override
     *  per-consumer for custom hit-testing (e.g. contain-mode). */
    areaSelect: AreaSelectDep;
    /** Topmost node at a world-space point. Optional: actions that read this
     *  (e.g. `moveAction` reparent-on-drop) fall back to a no-op when the dep
     *  isn't registered. */
    nodeAtPoint?: NodeAtPointDep;
    /** The color under a screen point. `<SceneCanvas>` sources one that
     *  redraws its document layers at the point (`sampleLayers`), so chrome
     *  drawn over them never answers. Optional: absent, nothing samples. */
    colorAt?: ColorAtDep;
    /** Insert dep — node factory for drag-to-insert. Override per-consumer to
     *  provide a typed node factory (e.g. with custom data payloads). */
    insert: InsertDep;
    /** Where `insertAction` keeps its gesture in flight, so
     *  `insert.rotate` reaches the one in its own input scope.
     *  Sourced by `<SceneCanvas>`; without it the rotation does nothing. */
    insertLive?: InsertLive;
    /** The params an action starts with in this scope when its binding
     *  passes `given`, `<SceneCanvas tune>` included: what a tool's chrome
     *  reads to draw what the action it binds will make. Sourced by
     *  `<SceneCanvas>`. */
    actionParams?: ActionsRegistry['paramsOf'];
    /** The container the `insert` dep puts new nodes into — every shape a
     *  tool draws and every dropped image or text. Absent, or answering
     *  `null`: the top of the tree. */
    insertInto?: InsertIntoDep;
    /** Snap dep: the sessions a gesture snaps through, over `<SceneCanvas
     *  snap>`'s sources. Absent means no snapping. */
    snap?: SnapDep;
    /** The store the snap readout layer draws, for an action's own marks. Sourced by `<SceneCanvas>`. */
    snapReadout?: import('../../../domains/snap/readoutDep').SnapReadoutDep;
    /**
     * The canvas's debug sink.
     * Sourced by `<SceneCanvas>`; absent while its `debug` overlay is off.
     * Actions report what they did here, and the overlay draws it.
     */
    debug?: DebugSink;
    /** Viewport point of a world point on this canvas, or null before it mounts.
     *  Sourced by `<SceneCanvas>`. */
    worldToClient?: (x: number, y: number) => { x: number; y: number } | null;
    /** Lasso-select dep — polygon hit-test + selection read/write. */
    lassoSelect: LassoSelectDep;
    /** What changes other nodes along with a whole-node transform, in order;
     *  add one with `useTransformFollower`. Absent: only what it transforms changes. */
    transformFollowers?: readonly TransformFollower[];
    /** The transforms a path being edited should stay its own image under.
     *  Absent: an anchor drag moves only what is dragged. */
    pathSymmetry?: PathSymmetryDep;
    /**
     * Resize-policy dep — bounds constraints, point-snap behaviors and
     * group expansion for `resizeAction`. Optional: when omitted,
     * `resizeAction` falls back to identity defaults. Consumers wire via
     * `useDepSource('resizePolicy', ...)` or the `useResizePolicyDepSource` helper.
     */
    resizePolicy?: ResizePolicy;
    /**
     * How to read and rewrite a pose — bounds, translate, remap, rotation. Every
     * built-in action that touches a pose reads it. Sourced by `<SceneCanvas>`
     * from its `poseDescriptor` prop; `AUTO_POSE_DESCRIPTOR` when absent.
     */
    poseDescriptor?: PoseDescriptor<unknown>;
    /** Whether the box resize, rotate, flip, align, and distribute work against
     *  includes the stroke. From `<SceneCanvas geometry.boundsIncludeStroke>`;
     *  absent means `true`. */
    boundsIncludeStroke?: boolean;
    /** How those actions measure the box a node is shown with. `<SceneCanvas>`
     *  sources each shape's ink (`inkBoxes`); absent, the pose box alone. */
    drawnBoxes?: import('../targets/drawnBoxes').DrawnBoxesSource;
    /** Gesture dispatcher control surface, so an action can abort an
     *  in-flight handle (Escape cancels a drag, etc.). */
    dispatcher?: { cancelAll(reason: 'commit' | 'cancel'): void };
    /**
     * Layout-strategy lookup. Sourced by `<SceneCanvas>` from the scene.
     * Optional: absent (or all-null) → `moveAction` skips reflow.
     */
    layout?: LayoutDep;
    /** Which containers a move may drop into; see {@link CanDropIntoDep}. */
    canDropInto?: CanDropIntoDep;
    /** Which two nodes may trade places, by a swap drop or the `swap` command; see {@link CanSwapDep}. */
    canSwap?: CanSwapDep;
    /** Clipboard dep; see {@link ClipboardDep}. `clipboard.copy` and
     *  `clipboard.cut` are disabled (`NotApplicable`) when it is absent. */
    clipboard?: ClipboardDep;
    /**
     * Optional consumer commit hook. When present, `moveAction` (and other
     * default actions) submit their committed ops through it instead of
     * `scene.applyBatch`, so apps with their own history integration
     * (checkpoint + push entry) capture the gesture as one undo entry.
     * When absent, commits fall back to `scene.applyBatch`. Answer `false`
     * where the batch was refused (a scene's `applyBatch` that a container
     * refused, say), so the action settles as not committed; nothing
     * returned is taken as landed.
     */
    applyOps?: (ops: Op[], label: string) => void | boolean;
    /**
     * Optional consumer seam for the eager-sync layer: lets pose-transform
     * actions (resize/move/nudge/flip — NOT rotate) ALSO rewrite a node's
     * data-held geometry. Given a node, the affine `m` applied to its pose,
     * and the pose change itself, `transform(node, m, change)` returns updated
     * `data` (geometry mapped the same way) or `null` for nodes with no
     * data-held geometry. A host whose poses are not planar reads `change`.
     *
     * Strictly opt-in: when absent (or when `transform` returns null), the kit
     * emits only the pose op and leaves `data` untouched. Rotate intentionally
     * never consults this seam (rotation lives on the pose, baked at render).
     */
    geometryProjection?: GeometryProjection;
    /**
     * The surface's own camera. Inside a `<CanvasView>`, `view` answers that
     * view's camera and this one does not change: an action bound in a view
     * that must move the main camera — a minimap's pan — reads this.
     */
    rootView: ViewApi;
    /**
     * The pointer store in scope: where the pointer is, in which view. Shared
     * by every surface under one `<PointerContextProvider>`.
     */
    pointer?: import('@weasel-js/routing/react').PointerContextValue;
    /**
     * The modifier keys held, between gestures as well as in one: what a tool trailing the pointer
     * reads to show where a press there would land, and hears change under a still pointer. A
     * press's own handler reads its `ctx.modifiers`. Sourced by `<SceneCanvas>`.
     */
    heldModifiers?: import('core/modifierState').HeldModifiers;
    /**
     * The touch or pen long-press being held, if any: where, since when, how
     * far through, and whether any binding would fire on it. Sourced by
     * `<SceneCanvas>` from its gesture dispatcher; press feedback reads it.
     */
    longPress?: LongPressState;
  }
}

/**
 * Re-exported so core's own call sites and every consumer name the merged
 * interface, not routing's own declaration alone.
 */
export type { DepSchema, DepName } from '@weasel-js/routing';
