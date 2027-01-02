import type { CoordMapping } from '../SceneCanvas/coordTrace';
import type { WorkerCanvasHandle } from '../renderWorker/stack/WorkerSceneView';
import type { LayerHit } from '../../affordances/types';
import type { Dims, LayerDims, RenderLayer } from '../../core/layers/render';
import type { LayerStack } from '../../core/layers/layerStack';
import type { View } from '../../core/viewport/view';
import type { InputEvent } from '@weasel-js/gestures';
import type { IngestItem, ResolveAllOptions, ResolvedCandidate } from '@weasel-js/routing';
import type { AnimateToBoundsOptions, ViewAnimationOptions } from '../../core/viewport/useViewAnimation';
import type { Bounds } from '../../core/viewport/fitViewToBounds';
import type { CursorSink, PaintedCursorState } from '@weasel-js/cursor';
import type { DrawCommand, IdBuffer } from '@weasel-js/renderer';
import type { CanvasViewProps } from '../subviews/CanvasView';
import type { CanvasDebugSink } from '../../debug/types';
import type { ViewAim } from '../../domains/viewports/aim';
import type { ViewRect } from '../../domains/viewports/viewResolver';
import type { Target } from '@weasel-js/animator';
import type { Animator } from '@weasel-js/animator';
import type { Rect } from '@weasel-js/geom';
import type { PathEditOpening } from '../SceneCanvas/pathEditHost';

/**
 * A view added through {@link SceneCanvasApi.addView}.
 */
export interface CanvasViewHandle {
  readonly id: string;
  /** Paint the view for one frame of the canvas: its layers through its own
   *  camera, clipped to its rect. For a view added with `paint: false`, whose
   *  host draws it; empty until the view has mounted. */
  draw(data: unknown, outer: View, dims: LayerDims): DrawCommand[];
  /** What the view draws for one frame of the canvas, as a stack `renderLayersToPixels` draws at any
   *  `pixelRatio`: the export path for the view. `null` until the view has mounted. */
  content(data: unknown, outer: View, dims: LayerDims): LayerStack | null;
  /** Stop painting and routing the view. */
  remove(): void;
}

/** The view under a canvas point, as {@link SceneCanvasApi.viewAt} answers. */
export interface ViewAt {
  /** `null` for the canvas itself. */
  id: string | null;
  view: View;
  /** The view’s live bounds, in canvas CSS px. */
  rect: ViewRect;
}

/**
 * A `<CanvasView>`'s camera, as its `cameraRef` receives it: the members a
 * canvas's own handle carries for its camera, with the same contract. A camera
 * derived from a thunk or an aim reads fresh and notifies subscribers after a
 * surface paint if the camera has changed.
 */
export type CanvasViewCamera = Pick<CanvasExtensionApi, 'getView' | 'setView' | 'subscribeView'>;

/** How {@link CanvasExtensionApi.readIds} and `pickAt` read an id frame. */
export interface CanvasIdReadOptions {
  /** The least alpha, 0 to 1, a fragment claims its pixel with. Default `1 / 255`. */
  minAlpha?: number;
  /** `pickId`s whose paint is left out, so the read shows what is beneath it. */
  exclude?: ReadonlySet<number>;
}

/**
 * The **base imperative ref handle** shared by the canvas components. For
 * `<SceneCanvas>` refs use {@link SceneCanvasApi} (this type plus the
 * scene-level surfaces, e.g. a non-optional `ingest`).
 *
 * Consumers use `element` for focus / screenshots / `getBoundingClientRect`;
 * plugin packages (e.g. `@weasel-js/hud`) additionally use `requestRedraw`
 * and `registerLayer` to attach externally-owned draw layers.
 *
 * @public
 */
export interface CanvasExtensionApi {
  /** Where pointer input, focus and the cursor live, and the element every
   *  client→world conversion measures. Null until the canvas mounts.
   *  Use this for `getBoundingClientRect` and focus management.
   *
   *  Normally the `<canvas>` the component renders, so `element === surface`.
   *  Under `paintInto` it is the caller's `inputElement` instead — a plain box
   *  over one pane of a shared surface — so use {@link surface} for anything
   *  that needs the pixels. */
  readonly element: HTMLElement | null;
  /** The canvas pixels land on — for screenshots and readback. Null until the
   *  canvas mounts.
   *
   *  Under `paintInto` this is the caller's shared canvas, which co-tenant
   *  panes also paint into: its rect is the whole surface, not this pane's, so
   *  read geometry off {@link element} rather than off this, and find this
   *  pane's pixels on it with {@link getSurfaceRect}. */
  readonly surface: HTMLCanvasElement | null;
  /**
   * The rect of {@link surface} this canvas paints into, in the surface's CSS
   * px — the rect the renderer is confined to. Under `paintInto` that is the
   * pane's `x`/`y` and this canvas's size; otherwise the whole canvas at the
   * origin. A point measured against {@link element} sits at
   * `(x + px, y + py)` on the surface, which is where a direct readback of the shared canvas must look.
   * Read live: the value is the one the next paint uses.
   */
  getSurfaceRect(): Rect;
  /**
   * A client point in this canvas's world: through the `clientToWorld`
   * override when the canvas was given one, and through {@link element}'s
   * rect and the current view otherwise. It is the conversion the canvas
   * makes for hover and for its registered layers' hit-tests, so a point
   * converted here lands where the canvas says it does. Before the canvas
   * mounts there is nothing to measure and the point comes back unchanged.
   * Null while a transform flattens the canvas, where no client point maps in,
   * or where the override answers null.
   */
  clientToWorld(clientX: number, clientY: number, record?: (mapping: CoordMapping) => void): [number, number] | null;
  requestRedraw(): void;
  /**
   * Run `fn` after every paint, on the frame that painted — for chrome that
   * must observe landed pixels (a loupe readback, a frame counter). `time` is
   * the frame's timestamp, on `performance.now()`'s clock. Returns an
   * unsubscribe. A subscriber that throws is reported to `console.error` and
   * skipped, here and on the two below, so the paint and the rest still run.
   */
  subscribeFrame(fn: (time: number) => void): () => void;
  /**
   * Run `fn` before each paint attempt. If it lands pixels, {@link subscribeFrame}
   * receives the same `time`. Attempts that throw or land no pixels have no
   * after-paint notification. Advance state by `time` instead of counting calls.
   * Returns an unsubscribe.
   */
  subscribeBeforePaint(fn: (time: number) => void): () => void;
  /**
   * Run `fn` when the frame loop resumes after being suspended (a hidden tab,
   * a canvas scrolled out of the viewport), before the frame that follows. No
   * frame runs while suspended, so a subscriber that advances by the time
   * between frames rebases its clock here rather than taking the whole
   * suspension as one step. Returns an unsubscribe.
   */
  subscribeResume(fn: () => void): () => void;
  /** The exact live camera, readable mid-frame. Paint can snap its translation
   *  by up to half a device pixel while the camera moves. */
  getView(): View;
  /**
   * Set the view without a React render: the ref updates now and the next
   * frame paints with it.
   *
   * Not applied locally when the canvas is controlled by a `view` prop — there
   * the prop is the authority and a local write would only desynchronize
   * pixels from props. The value still goes out through `onViewChange`, so a
   * controlled owner can honor it; without an `onViewChange` it is dropped.
   * Either way the canvas warns once per mount.
   */
  setView(next: View | ((current: View) => View)): void;
  /** Called after each view change, for chrome that mirrors the camera — a
   *  zoom readout, a minimap, DOM pinned to world coordinates. Returns an
   *  unsubscribe. */
  subscribeView(fn: (view: View) => void): () => void;
  /** The `contentVersion` the current pixels were painted from — on
   *  `<SceneCanvas>`, the scene version. Chrome in lockstep with canvas
   *  content compares this against the version it is about to render and
   *  defers a frame when they differ. `0` until the first paint lands, which
   *  no scene version is; `1` once painted on a canvas given no `contentVersion`. */
  getPaintedVersion(): number;
  /**
   * The painted tier's channel for this surface.
   *
   * Most cursors are a CSS `url()` string the compositor draws, and nothing
   * needs this. A cursor that is sized in world units or too big to be a CSS
   * cursor at all is drawn into the canvas instead, and whoever decides which
   * cursor is showing publishes it here — the kit's gesture dispatcher does,
   * and so should an input layer built against a bare `<Canvas>`.
   */
  paintedCursor: PaintedCursorState;
  /**
   * Where this surface's cursor is written: its input element's `cursor`
   * style and `paintedCursor`. The canvas sets the active tool's cursor as the
   * base. Whoever shows a cursor over it, as the kit's gesture dispatcher does
   * on hover, sets the override here, and clearing that puts the tool's back.
   */
  cursorSink: CursorSink;
  /** The sink this canvas's debug overlay reads, or null while `debug` is off.
   *  Its `snapshot()` is what `renderDebugSnapshot` rasterizes. */
  getDebug(): CanvasDebugSink | null;
  /**
   * An object naming this canvas, the same for its life, that every draw
   * envelope it hands a layer carries too (`canvasKeyFrom(data)`), its views'
   * included. A layer shared by several canvases, such as a contribution's
   * `overlay`, keys what each canvas's `attach` gave it by this, and finds it
   * again in `draw`. A pane over a shared surface has a key of its own.
   */
  readonly canvasKey: object;
  /**
   * The `pickId` (`GroupDrawCommand.pickId`) of what the canvas last painted
   * at a point, in CSS pixels from this pane's top-left, the rectangle this canvas paints. A point on a
   * shared surface must first subtract the x and y from `getSurfaceRect()`. Returns 0 where nothing that
   * carries one painted. `null` when there is no frame to read: before the
   * first paint, while the context is lost, or where a render worker gave no
   * answer. It draws that frame again
   * as an id frame (`WeaselRenderer.renderIdsAsync`) culled to the one device
   * pixel, so it sees what custom shaders and effects paint, not their bounds.
   * `<SceneCanvas>` gives each node's paint `scenePickIds(scene).pickIdOf(id)`.
   *
   * A 3D host (`@weasel-js/kernel3d`) draws with its consumer's renderer rather
   * than this one, so this sees none of what it draws; it picks by ray.
   */
  pickAt(x: number, y: number, options?: CanvasIdReadOptions): Promise<number | null>;
  /**
   * The ids the canvas last painted over `rect`, one per device pixel it touches: {@link pickAt} for an
   * area, in CSS pixels from the same pane top-left, including when painting into a shared surface.
   * `null` when there is no frame to read, as for `pickAt`. Where a worker
   * paints part of the canvas, it reads every canvas of the stack, and a pixel
   * takes the id of the highest one that painted there; `null` when any of
   * them has no ids to give, timed out or failed included.
   */
  readIds(rect: Rect, options?: CanvasIdReadOptions): Promise<IdBuffer | null>;
  /**
   * {@link readIds} answered at once, for a pick that must answer inside the
   * event that asked. `null` when there is no frame to read, and where the
   * canvas reads an id frame back only asynchronously: where it paints with
   * WebGPU, and where a worker paints part of it (`<SceneCanvas worker>`),
   * whose ids are a round trip away.
   */
  readIdsSync(
    rect: Rect, options?: CanvasIdReadOptions,
  ): IdBuffer | null;
  /** The render worker's side of a canvas a worker paints part of: its animator and a snapshot of
   *  the whole stack of canvases. `null` when the page paints it all. */
  readonly worker: WorkerCanvasHandle | null;
  /** Register an externally-owned RenderLayer. The layer participates in the
   *  draw stack and, if it implements `hitTest`, in {@link hitTestExtras}.
   *  Registering a layer again moves it to the top; it stays until every
   *  registration of it is released. */
  registerLayer(layer: RenderLayer<unknown>): () => void;
  /**
   * Whether the canvas paints `layer`, one registered here, by its `layerVisibility` and `layerOrder` as they are now:
   * the test painting and {@link hitTestExtras} hold it to. False for a layer that is not registered. For what a
   * layer's owner does outside the canvas's input, such as taking keys, which a hidden layer should not.
   */
  isLayerPainted(layer: RenderLayer<unknown>): boolean;
  /**
   * Hit-test the registered layers and the `layers` map's painted slot layers (topmost first in paint order) at a
   * world-space point. Returns the id of the layer that claimed the point and
   * whatever its `hitTest` resolved, or `null` when none did.
   *
   * `<SceneCanvas>` folds this into the gesture dispatcher's hit-test ahead of
   * the kit's own selection chrome, so a hit surfaces to actions as an
   * `AffordanceHit` with the hit's `kind`, else `layer:<id>`, the hit's `initialScratch` as its
   * `payload`, `owner` set to the layer id, and `cursor` / `strength` carried
   * through. A layer's owner binds a `kindOf` predicate on that kind to claim
   * the gesture.
   *
   * `frame` names the camera and surface size the point is expressed against.
   * Omit it for the canvas's own view.
   */
  hitTestExtras(
    worldX: number,
    worldY: number,
    frame?: { view: View; dims: Dims },
  ): { layerId: string; hit: LayerHit } | null;
  /** Feed external content into the ingestion pipeline imperatively — the
   *  same content-handler registry that OS drop and clipboard paste hit.
   *  `input` may be raw `File[]` (e.g. from `openFilePicker`) or
   *  pre-normalized `IngestItem[]`. `point` is a world-space placement
   *  anchor; omitted → handlers use their point-less policy (the kit image
   *  handler centers on the viewport).
   *
   *  Routing needs an `ingest` action, which `presets.ingest` from
   *  `@weasel-js/editing` registers; handlers passed in
   *  `<SceneCanvas ingestion={{ handlers }}>` need it as well. Returns whether
   *  the canvas had that action to hand the items to. `false` means nothing
   *  will be inserted: there were no items, or the canvas has no `ingest`
   *  action. Handlers run after it returns, so `true` does not say one of them
   *  accepted the content.
   *
   *  Optional because ingestion needs the SceneCanvas action stack — the
   *  handle is always populated on `<SceneCanvas>` refs, absent on the
   *  bare-primitive handle. */
  ingest?(input: File[] | IngestItem[], point?: { x: number; y: number }): boolean;
  /** Add a view to the canvas from outside React. See
   *  {@link SceneCanvasApi.addView}; absent on the bare-primitive handle,
   *  which hosts no views. */
  addView?(props: CanvasViewProps): CanvasViewHandle;
}

/**
 * The imperative ref handle for `<SceneCanvas>` — everything on
 * {@link CanvasExtensionApi} plus the surfaces only the scene-level canvas
 * can provide. `ingest` is always populated here (the optional declaration
 * on the base type exists for the bare-primitive handle).
 * @public
 */
export interface SceneCanvasApi extends CanvasExtensionApi {
  /** List matching bindings in dispatch order using the canvas's live root surface context. */
  resolveAll(input: InputEvent, options?: ResolveAllOptions): ResolvedCandidate[];
  ingest(input: File[] | IngestItem[], point?: { x: number; y: number }): boolean;
  /**
   * Glide the camera to `to` rather than jumping there — a fit-to-selection, a
   * recenter, a scripted tour. A thunk receives the pending target when an
   * animation is already in flight, so steps compound. Any other view write
   * cancels it.
   */
  animateView(to: View | ((base: View) => View), opts?: ViewAnimationOptions): void;
  /**
   * Glide the camera to fit `bounds`, in world space, into the canvas's surface: `fitViewToBounds`
   * composed with `animateView`. `zoom: 'keep'` centers them at the scale the camera has, or is
   * heading to, and `zoom: 'out'` zooms out only as far as they need. `false`, and nothing moves,
   * when the bounds have nothing to fit.
   */
  animateViewToBounds(bounds: Bounds, opts?: AnimateToBoundsOptions): boolean;
  /** Cancel a camera animation. The view stays where it is. */
  stopViewAnimation(): void;
  isViewAnimating(): boolean;
  /** Where the camera animation in flight is heading, or `null` when none is. */
  viewAnimationTarget(): View | null;
  /**
   * The camera as an animation target, and the animator that moves it. An
   * animation started on `animator` with `target` adds to a glide in flight: a
   * shake, a nudge, a spring toward a followed node. Start it without a
   * `cancelKey` and neither `animateView` nor `stopViewAnimation` ends it.
   *
   * `animator` is the canvas's own for its camera, apart from the `animator`
   * prop. A target is moved by one animator at a time, so use this one.
   */
  readonly camera: { readonly target: Target<View>; readonly animator: Animator };
  /**
   * Add a view — the same declaration as a `<CanvasView>` child, for code
   * outside React: chrome that opens a lens, a panel a plugin owns. Input over
   * it resolves through its camera unless `interactive` is `false`.
   *
   * Pass thunks for `bounds` and `view` rather than re-adding to move it.
   * Adding the same id through this handle replaces its previous addition. If a declared view
   * holds the id, the addition reports a conflict and waits until the id is released.
   */
  addView(props: CanvasViewProps): CanvasViewHandle;
  /**
   * The innermost view the current stack places under `at`, in CSS px from the
   * canvas's top-left, by its live bounds. This includes host-drawn views and
   * views awaiting a paint. A host can return empty bounds while hiding its view.
   * Where no view is, the canvas itself,
   * with `id: null`. Views declared with `follows`, the view named by
   * `except`, and their descendants are skipped.
   */
  viewAt(at: { x: number; y: number }, opts?: { except?: string }): ViewAt;
  /** What view `id` shows (`null`: the canvas's own camera), or `null` while no such view is mounted. */
  aimOf(id: string | null): ViewAim | null;
  /** Point view `id` at `aim`. A writable camera shows the aim per axis, subject to its
   *  `viewBounds`. For a uniform fit, use `fitViewToBounds` or `animateView`. A controlled camera sends
   *  the requested view to `onViewChange`, whose owner decides what to show.
   *  An aim-held view reports the aim through `onAimChange`. `false` when there is no such view, the aim is
   *  not one it can read, or the write goes nowhere: no camera writer, or a controlled view with no handler.
   *  `true` means the write had a destination. Read `aimOf` for the extent shown. */
  setAim(id: string | null, aim: ViewAim): boolean;
  /**
   * Open `opening`'s path in anchor edit, as a double-click on it would, selecting its `anchors`; `null` closes
   * the open path. It opens only while `opening.id` is selected. `defaultPathEdit` is this, applied on mount,
   * so a host restoring a document to how it opened (a Reset) passes the same value again.
   */
  setPathEdit(opening: PathEditOpening | null): void;
}
