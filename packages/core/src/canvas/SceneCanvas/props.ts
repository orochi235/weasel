import type { TileOptions } from 'core/layers/tiles';
import type { ReadonlyModeRegistry } from '@weasel-js/modes';
import type { PathEditHost, PathEditOpening } from './pathEditHost';
import type { SceneCanvasGeometry } from './geometryProps';
import type { SceneCanvasHit, SceneCanvasPointerProps } from './pointerProps';
import type { Paint } from '@weasel-js/paint';
import type { SceneCanvasActionProps } from './actionProps';
import type { SceneCanvasToolProps } from './toolProps';
import type { SceneCanvasIngestion } from './ingestionProps';
import type { SceneCanvasSelectTool } from './selectToolProps';
export type { SceneCanvasIngestion } from './ingestionProps';
export type { SceneCanvasSelectTool } from './selectToolProps';
import type { SceneCanvasLongPress } from './longPressProps';
import type { SceneCanvasSampleProps } from './sampleProps';
import type { SceneCanvasDevProps } from './devProps';
export type { SceneCanvasLongPress } from './longPressProps';
import { Yoke } from '@weasel-js/routing/react';
import type { Op } from 'core/ops/types';
import type { Node } from 'core/scene/types';
import type { SelectionApi } from '@weasel-js/routing';
import type { SelectionOptions } from 'core/selection/selectionContract';
import type { SceneCanvasSnap } from 'domains/snap/types';
import type { GeometryProjection } from 'interactions/actions/transforms/geometryProjection';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { ReactNode } from 'react';
import type { Animator } from '@weasel-js/animator';
import type { PoseTransitionSeat } from '../../animation/poseTransition';
import { HANDLE_BASE_PX } from '../../core/device/targets';
import type { DeviceProfile } from '../../core/device/types';
import type { NodeRoutingEntry } from '../../core/scene/nodeState/NodeRouting';
import type { ReflowTransition } from '../../layout/types';
import type { FlattenTolerance, ShaderProgramHandle } from '@weasel-js/renderer';
import type { SceneSlotConfig } from '../sceneSlot/buildSceneLayer';
import type { CanvasCoordinateMapping, CanvasPropsBase } from '../surface/canvasProps';
import type { LayersMap } from '../layers/layerSlots';
import type { CanvasViewProps } from '../subviews/CanvasView';
import type { InsertNodeFactories } from '../deps';
import type { SurfaceContribution } from '../extension/surfaceContribution';
import type { SceneCameraProps } from './sceneViewBounds';
import type { SceneCanvasSceneProps } from './sceneProps';
import type { FeaturePreset } from './features';
import type { VersionCheck } from './useContributionRoles';
import type { SceneCanvasViewport } from './viewportProp';

/** The adapter surface delete / duplicate / group / ungroup need, narrowed from
 *  `SceneCanvasAdapter` because `useSceneStandardActions` is non-generic. */
export interface BridgeAdapter {
  applyOps(ops: Op[], label?: string): void;
  insertNode(node: { id: string; [k: string]: unknown }): void;
  removeNode(id: string): void;
  setSelection(ids: string[]): void;
}

/** Default size in CSS pixels for selection corner-handles AND their
 *  hit-test radius, at `targetScale = 1`. Deliberately unscaled; kit-internal
 *  use sites multiply by `DeviceProfile.targetScale`. */
export const DEFAULT_HANDLE_SIZE = HANDLE_BASE_PX;

/** The scene slot's config on `<SceneCanvas>`: every field optional, and none of those the scene answers itself. */
export type SceneCanvasSlot<TNode extends { id: string }, TPose> = {
  [K in keyof SceneSlotConfig<TNode, TPose>]?:
    K extends 'clipOf' | 'derivedPathOf' | 'flagsOf' | 'shapes' ? never : SceneSlotConfig<TNode, TPose>[K];
};

/** `<SceneCanvas layers>`: a {@link LayersMap} whose scene slot may be partial,
 *  since the defaults fill in whatever it leaves out. */
export type SceneCanvasLayers<TNode extends { id: string }, TPose> = LayersMap<
  TNode,
  TPose,
  SceneCanvasSlot<TNode, TPose>
>;

import type { SceneCanvasPaintedBy } from './workerProps';
export { BUILTIN_TOOL_IDS, type BuiltinToolId } from './builtinToolSets';

export type { SceneCanvasHit };

/** Props for `<SceneCanvas>`. A scene is the only thing it needs. With nothing
 *  else it renders that scene and keeps a selection no input sets; `features`
 *  turns behavior on by preset, and the rest configures what those turn on. */
export type SceneCanvasProps<TData, TLayer extends string, TPose> =
  Omit<
    CanvasPropsBase<TPose>,
    | 'adapter' | 'boundsOf' | 'boundsOfPose' | 'selection' | 'tools' | 'gestureSource' | 'previewPoseExtra' // wired from its own
    | 'viewState'       // SceneCanvas makes the camera from the view props below
    | 'layers'          // stripped so we can re-add as optional below
    | 'getIsVisible'    // SceneCanvas synthesizes this from chromeVisibility
    | 'contentVersion'  // SceneCanvas wires this to the scene's own version
    | 'drawnNow'        // SceneCanvas shares its draw predicate across root and declared views
    | 'layerVisibility' | 'layerOrder' // re-declared below: they gate picking here too
    | 'debug' // re-declared below with `slops`
  > & CanvasCoordinateMapping & SceneCameraProps & SceneCanvasSceneProps<TData, TLayer, TPose>
  & {
    /** Layer configuration. When omitted, SceneCanvas applies kit defaults
     *  (a scene slot that paints each node through its registered
     *  node-shape painter, and a selection overlay when an enabled preset
     *  supplies `selectionChrome`). A partial scene or selection-overlay config is
     *  spread over that slot's defaults; pass `slot: null` to suppress a
     *  default explicitly. */
    layers?: SceneCanvasLayers<Node<TData, TLayer, TPose>, TPose>;

    /** Scene layers this canvas keeps as tile pyramids, by layer id (`{ backdrop: {} }`): a zoom over
     *  one draws tiles it holds and bakes the rest under a frame budget, a coarser tile standing in.
     *  A view's choice, not the document's: nothing of it is saved. See `TileOptions`.
     *  They hold what `drawOne` painted, so a new `drawOne` bakes them all again: keep it stable across renders,
     *  and give a custom one its `paintBounds`, without which an edit bakes every tile again too. */
    tiles?: Readonly<Partial<Record<TLayer, TileOptions>>>;

    /** Carries the siblings a layout reflow displaces to their slots over time
     *  instead of snapping them — `useAnimatedReflow` builds one. Covers a
     *  drag's reflow and every one the scene records (an insert, delete,
     *  reorder or resize inside a laid-out container). Absent or `null`,
     *  they snap. */
    reflowTransition?: ReflowTransition<TPose> | null;

    /** Glides what is shown when the scene writes a pose — a `scene.setPose`, an undo — and sees
     *  removed nodes off with `exit`. Absent or `null`, writes snap. See {@link PoseTransitionSeat}. */
    poseTransition?: PoseTransitionSeat<TPose> | null;

    /**
     * Lets pose-transform actions (move, resize, nudge, flip — NOT rotate) also rewrite a
     * node's data-held geometry: `transform(node, m, change)` returns updated `data`, or
     * `null` for nodes with no data-held geometry. When absent, the kit emits only the pose
     * op and leaves `data` untouched.
     *
     * @see GeometryProjection
     */
    geometryProjection?: GeometryProjection;

    /**
     * Routing-trait classifiers. The kit builds a `NodeRouting` registry per `<SceneCanvas>`
     * from this prop and uses it to derive each hit's `kind`, which tool routing tables
     * (e.g. `{ target: 'rect', actionId: 'move' }`) match against. Default
     * `inferredNodeRouting`: groups, boolean groups, and data shaped as a path or an image;
     * text comes from `@weasel-js/text-tools`' preset, whose routing classifies ahead of these. A list given here replaces it, so add consumer kinds by spreading it
     * (`[...inferredNodeRouting, mine]`), or `defaultNodeRouting` for data carrying a
     * `kind` tag. An empty list leaves only the enabled presets' entries, so a hit none of
     * them classifies routes as `'unknown'`.
     *
     * **Memoize the `routing` value.** The registry is memoized on the prop's reference
     * identity: a fresh array each render rebuilds it and cascades into a new adapter,
     * churning gesture state.
     */
    routing?: readonly NodeRoutingEntry[];

    /** How to read and rewrite this scene's poses. Every built-in action,
     *  the selection chrome and picking read it. Default `AUTO_POSE_DESCRIPTOR`
     *  (rect poses and `Path` poses). */
    poseDescriptor?: PoseDescriptor<TPose>;

    // --- Geometry: hit-test + bounds overrides for the surface's picking,
    //     hover, clicks, chrome and actions, whatever `tools` it runs. ---
    geometry?: SceneCanvasGeometry;

    /** The select tool's options, and the move, resize and rotate presets'. See {@link SceneCanvasSelectTool}. */
    selectTool?: SceneCanvasSelectTool<TPose>;

    /** Consumer node factories for the `insert` action, keyed by tool `kind`.
     *  Each factory receives the drag AABB + tool `extras` and returns the
     *  node's `data` (in this canvas's own data shape) plus an optional `pose`.
     *  A factory for a kit kind (`rect`, `line`, …) replaces the kit's default
     *  `{ path, fill }` node for that kind. Declare a custom kind's extras in
     *  `InsertExtrasByKind` before registering its factory. The dep supplies id,
     *  layer, and the undoable op. Return `null` to reject an insert. */
    insertNodeFactories?: InsertNodeFactories;

    /** External-content ingestion: OS drop, clipboard paste, the file picker. See {@link SceneCanvasIngestion}. */
    ingestion?: SceneCanvasIngestion;

    /** The canvas's selection. A `SelectionApi` is drawn and written through in place of the canvas's own (a
     *  viewer takes one too); options are the click policy a preset's factory builds the canvas's own with, and
     *  their `initial` seeds an empty scene. */
    selection?: SelectionApi | SelectionOptions;

    /**
     * `false` stops the canvas writing the selection: no click, marquee,
     * lasso, action or tool, and no op committed through the adapter it hands
     * its tools. The consumer's own `SelectionApi` — the `selection` prop, or
     * editing's `useSelection({ scene })` — still writes, and the canvas draws what it
     * holds. Undo and redo still restore the selection each history entry
     * recorded. Default `true`.
     *
     * Click policy (whether Cmd-click toggles and Shift-click ranges) is the selection's `mode`:
     * editing's `useSelection({ mode: 'multiple' })`, or `selection={{ mode: 'multiple' }}`
     * for the selection the canvas's presets build.
     */
    selectable?: boolean;

    /**
     * Behavior presets to turn on, as `FeaturePreset` objects, composable in
     * any combination. A canvas with none renders its scene and keeps a
     * selection (the `selection` API works) that no input sets: no tools, no
     * standard actions or their keys but undo and redo (Mod+Z, Shift+Mod+Z),
     * no clipboard, no drop or paste, and no selection chrome. The dispatcher is still mounted, so bindings a
     * consumer adds work. A preset the app does not import is not in its bundle.
     *
     * - `corePresets.view` — wheel pan and zoom, pinch, the zoom keys, edge pan, and
     *   the hand tool (H, or hold Space). Mounting the hand tool alone also
     *   enables drag panning. The `viewport` prop configures the preset.
     * - `presets.select` — the select tool, as the initial active tool and
     *   Escape's return target: click to pick, drag on empty to marquee, click
     *   on empty to clear.
     * - `presets.outline` — the selection outline; `presets.pick` is it and `presets.select`.
     * - `presets.move` — drag a body to move it, Alt-drag to clone it. Ambient,
     *   so it runs under any tool that does not claim the drag.
     * - `presets.resize`, `presets.rotate` — the resize and rotation handles,
     *   drawn and bound; `presets.transform` is both.
     * - `presets.edit` — delete, duplicate, group/ungroup, nudge, select-all,
     *   Escape, cut/copy/paste of kit nodes, fill and stroke, and their keys.
     * - `presets.arrange` — align, distribute, reorder, flip, swap.
     * - `presets.pathfinder` — the pathfinder booleans and the live boolean group.
     * - `presets.ingest` — dropped and pasted content: images, SVG, files, and
     *   whatever `ingestion.handlers` accept, on Cmd/Ctrl+V or an OS drop.
     * - `presets.draw` — all of the above.
     * - `corePresets.viewTools` — a built-in tool set and nothing else.
     *   `presets.selectTools` and `presets.shapeTools` mount a tool set and
     *   include the preset offering its tools, with their actions, deps, and
     *   the `selection` or `insert` preset.
     *
     * Path edit, the pen, pencil and knife, and the path commands are
     * `@weasel-js/path-tools`' `pathTools.pathTools` and its tools.
     *
     * The parts of `presets.edit` and `presets.arrange` are presets
     * of their own (`presets.nudge`, `presets.align`, …), and a package's preset
     * goes beside them. Undo and redo are always on. Tools add the actions
     * they bind (a shape tool `insert`, the hand tool drag-pan), and `actions`
     * adds, overrides or removes on top. `namedFeatures` in
     * `@weasel-js/editing` maps its `FEATURE_PRESETS` names to these objects.
     */
    features?: readonly FeaturePreset[];

    /**
     * Auto-wire keyboard shortcuts. Default `true`. When `false`, SceneCanvas still mounts
     * its tools but routes no keyboard input to them — neither tool hotkeys nor
     * keyboard-bound actions like delete / escape / nudge. Pointer, wheel, and contextmenu
     * interactions are unaffected.
     */
    enableKeybindings?: boolean;

    /**
     * Take the keyboard on mount, as a press in the canvas would. A key that
     * reaches the page goes to the canvas last pressed or scrolled in, and to
     * none before that, so a canvas in a side panel does not take Space from a
     * page. An app whose canvas is the page sets this so its shortcuts work
     * before the first click, as after a selection made in its own UI. The keys
     * come back here when a canvas pressed later unmounts. Default `false`.
     */
    claimKeys?: boolean;

    /**
     * Auto-mount the gesture dispatcher (`useGestureDispatcher`). Default `true`. `false` is
     * for tests or demos that drive actions another way, or that call
     * `useGestureDispatcher` themselves.
     */
    enableGestureDispatcher?: boolean;

    /** What gestures snap to, and how near it pulls. */
    snap?: SceneCanvasSnap<TPose>;

    /** Always-on entries to register alongside the internal tools — every one
     *  a `SurfaceContribution`, whose views, deps, overlay, bindings, actions
     *  and `attach` all install from this one list, and uninstall when the
     *  entry leaves it. A tool is a contribution too, so one can go here.
     *  Under a `tools` takeover they still apply, except one whose id the
     *  takeover holds, which the takeover's entry replaces. */
    ambient?: readonly SurfaceContribution[];

    /** What an entry's `requires` does when the running kit does not meet
     *  it: `'warn'` (the default) logs in development, `'strict'` throws,
     *  `'off'` skips the check. */
    versionCheck?: VersionCheck;

    /** Touch and pen long-press: its hold time, its haptic, and the
     *  feedback shown while it is held. */
    longPress?: SceneCanvasLongPress;

    /** Configures what `corePresets.view` turns on, and turns nothing on itself.
     *  See {@link SceneCanvasViewport}. */
    viewport?: SceneCanvasViewport;

    /**
     * Given a scene node, return a short human-readable "kind" label (e.g. `'rectangle'`,
     * `'sticky note'`), which the kit publishes per id into any surrounding
     * `<SelectionContextProvider>`. Return `undefined` to skip an entry. When omitted,
     * each node reports its routing kind (see `routing`), and a node that routes as
     * `'unknown'` is left unlabeled.
     */
    describeKind?: (node: Node<TData, TLayer, TPose>) => string | undefined;

    /**
     * Animator to bind for per-frame redraws. SceneCanvas requests a redraw on every active
     * animation frame and paints `animator.colorOverrides` and `animator.trimOverrides` onto
     * the scene's nodes: the kit's path and shape painters apply them, and a custom `drawOne`
     * receives them as `ctx.vertexColors` and `ctx.trim`. Picking reads the authored trim.
     */
    animator?: Animator;

    /**
     * Extra views on this canvas: each is a camera over a rect of the same
     * surface, drawn through one GL context, with input routed to it. The flat
     * `view` / `onViewChange` props above stay the canvas's own camera — view
     * zero — and are unaffected by anything declared here.
     *
     * Order is paint and hit order, low to high. Each entry is a
     * `<CanvasView>`; mounting one as a child is the same declaration, and
     * children land after every entry here.
     */
    views?: readonly CanvasViewProps[];

    /**
     * Children rendered alongside the canvas, inside its input scope (e.g.
     * shortcuts overlays, probes).
     */
    children?: ReactNode;

    /** A yoke to join, from `useYoke()`: canvases on one yoke share the active tool and the gesture
     *  in flight; history only when they show one scene. Omitted, this canvas keeps its own. */
    yoke?: Yoke;

    /**
     * Chrome-caps visibility overrides, keyed by chrome id (`selection.outline`,
     * `selection.rotation-handle`, `action.marquee`, …). Each entry is a composable
     * {@link Condition} built from the `cond()` builder, or a raw `Rule`, merged on top of the kit's
     * `defaultVisibilityRules`. Set an id to `never` to suppress a chrome element
     * entirely (also unhittable), or to `always` to force-show.
     */
    chromeVisibility?: import('domains/chrome-caps').VisibilityRules;

    /**
     * The app's mode registry (`createModeRegistry` in `@weasel-js/modes`).
     * The canvas reads the active mode from it to gate chrome, tool
     * activation and the dispatcher's eligibility filter, repaints when it
     * switches, and hands every registered mode to the dev-time route-conflict
     * check. Omitted, the canvas behaves as the kit's normal mode and nothing
     * revokes anchor editing.
     */
    modes?: ReadonlyModeRegistry;

    /** Hands which path is being anchor-edited to the host. See {@link PathEditHost}. */
    pathEdit?: PathEditHost;
    /** A path to open in anchor edit as the canvas mounts, with anchors selected. Read once. */
    defaultPathEdit?: PathEditOpening;

    /**
     * Override detected device facts. Merged over what `matchMedia` reports;
     * `targetScale` is re-derived from the merged `coarsePointer` unless you
     * override it explicitly.
     */
    device?: Partial<DeviceProfile>;

    /**
     * Live focus getter for chrome-caps' `focused` ctx field, for visibility rules that
     * read the `focused` atom (the kit's default `selection.rotation-handle` rule does).
     * Omit to default `focused` to `true`.
     */
    getFocused?: () => boolean;

    /** Shader programs for the renderer (`CanvasProps.shaders`); under `worker`, the page's, not `serveSceneRender`'s. */
    shaders?: ShaderProgramHandle[];

    /** Curve flatness (`CanvasProps.flattenTolerance`); under `worker`, the page's, not `serveSceneRender`'s. */
    flattenTolerance?: FlattenTolerance;

    /** Fill for the full canvas behind the scene, drawn as a screen-space layer beneath
     *  every other, the grid included — independent of pan / zoom. */
    backgroundFill?: Paint;
    /**
     * Per-id alpha multiplier for the scene-render slot: each node's draw output is wrapped
     * in a group with the returned alpha, and 1 emits no wrapper. Typical use: dimming
     * non-active nodes during a mode transition.
     */
    alphaFor?: (id: string) => number;

    /**
     * Show or hide render layers in this canvas's own view, by id — the map
     * `<Canvas>` takes. Each scene layer paints as its own render layer, keyed
     * `scene:<layerId>`, so `{ 'scene:guides': false }` hides one scene layer
     * here and nowhere else.
     *
     * A layer hidden this way is gone from this view: it does not paint, and a
     * click, a marquee or Cmd+A here passes over it. Another view of the same
     * scene — a `<CanvasView>`, a second canvas, a minimap — still shows it and
     * can still take it. It applies on top of the scene's own
     * `LayerRecord.visible` and cannot show a layer the scene hides.
     */
    layerVisibility?: Record<string, boolean>;

    /**
     * Draw order for this view, by render-layer id, bottom first. A listed
     * order is the whole list: a scene layer left out of it is neither painted
     * nor picked here. See `CanvasProps.layerOrder`.
     */
    layerOrder?: string[];
  } & SceneCanvasPointerProps & SceneCanvasActionProps & SceneCanvasToolProps & SceneCanvasPaintedBy & SceneCanvasSampleProps & SceneCanvasDevProps;
