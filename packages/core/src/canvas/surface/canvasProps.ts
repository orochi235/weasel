/** The props `<Canvas>` takes. */
import type { CanvasWorkerSurface } from '../renderWorker/stack/workerStack';
import type React from 'react';
import type { Paint } from '@weasel-js/paint';
import type { FlattenTolerance, ImageMinification, ShaderProgramHandle } from '@weasel-js/renderer';
import type { LayerGroup, RedrawSource, RenderLayer } from 'core/layers/render';
import type { TileBudgetOptions } from 'core/layers/tiles';
import type { SelectionApi } from '@weasel-js/routing';
import type { Bounds } from 'core/viewport/fitViewToBounds';
import type { PoseDescriptor } from 'core/geometry/poseDescriptor';
import type { CanvasDebugSink, DebugFlags } from '../../debug/types';
import type { ToolsApi } from '../../tools/overlayBinding';
import type { DrawnBoundsScene } from '../bounds/drawnBounds';
import type { CanvasBackend } from '../backend/canvasBackend';
import type { ChromeColors } from 'core/selection/chromeColors';
import type { RungId } from 'core/scene/nodeState/nodeLod';
import type { GestureSource } from '../frame/gestureBounds';
import type { CanvasLayers, SceneSlotLayers } from '../layers/layerSlots';
import type { CanvasViewState } from '../viewWiring/useCanvasView';
import type { SurfaceSizeProps } from './useSurfaceSize';
import type { CanvasHelpers, ViewPoseAdapter } from '../viewWiring/useViewHelpers';

/** How a canvas retains its layers. Unset fields keep their defaults. */
export interface CanvasRetainOptions {
  /** Drawing commands a layer must hold to be retained, when it does not say
   *  for itself. Default `DEFAULT_LAYER_RETAIN.minCommands`. */
  minCommands?: number;
  /** The same for a layer that runs effects passes. Default
   *  `LayerRetainPolicy.minCommandsWithEffects`'s. */
  minCommandsWithEffects?: number;
  /** GPU memory, in bytes, retained layers may hold together:
   *  `WeaselRendererOptions.retainBudget`. 0 retains nothing. */
  budget?: number;
  /** Round the view's translation to whole device pixels while it moves, so
   *  a retained layer is composited moved rather than drawn again; it draws
   *  exactly once the view holds. Drawn and hit positions then differ by up
   *  to half a device pixel while the view moves. Default `true`. */
  whole?: boolean;
}

/**
 * Props for `<Canvas>` apart from its placement and coordinate overrides. Canvas is scene-agnostic: it owns the GL surface, view state, hover
 * delivery, and slot composition, and not gesture dispatch, selection state, picking logic,
 * kind registries, or scene-aware overlays.
 */
export interface CanvasPropsBase<TPose = unknown> extends SurfaceSizeProps {
  /** Drawing-buffer density (device pixels per CSS pixel). When omitted the
   *  canvas reads `window.devicePixelRatio` per paint. */
  dpr?: number;

  /** Flatness tolerance for curve tessellation, forwarded to
   *  `WeaselRendererOptions.flattenTolerance`: world units, or `{ px }` in
   *  device pixels. Unset, curves stay within half a device pixel at every
   *  zoom, whatever the scene's world unit. A number holds a fixed world
   *  tolerance instead. */
  flattenTolerance?: FlattenTolerance;

  /** How images drawn smaller than their pixels are filtered, forwarded to
   *  `WeaselRendererOptions.imageMinification`. Default `'auto'`, which builds
   *  an image's mipmaps the first time a frame draws it at half size or less;
   *  `'linear'`, one tap, aliases it. Changing it re-uploads every image. */
  imageMinification?: ImageMinification;

  /** Which unchanged layers the renderer keeps as pixels between frames and
   *  composites as one quad, instead of drawing their commands again — see
   *  `RenderLayer.retain` and `LayerRetainPolicy`. `false` retains no layer on
   *  this canvas, whatever the layer asks. */
  retain?: false | CanvasRetainOptions;

  /** What this canvas's tiled layers share each frame: the time and tiles they may bake, and the bytes they
   *  may hold. Unset fields take `DEFAULT_TILE_BUDGET`'s; a change applies from the next frame, keeping
   *  the tiles held. See `TileBudgetOptions`. */
  tileBudget?: TileBudgetOptions;

  /** The version of whatever content this canvas draws, sampled at paint time
   *  and reported by {@link CanvasExtensionApi.getPaintedVersion}.
   *  `<SceneCanvas>` wires this to `scene.getVersion`. Chrome that must not
   *  show DOM ahead of pixels compares the two and defers a frame. Start it at
   *  1 or above: `0` is the report for nothing painted yet. */
  contentVersion?: () => number;

  /** Paint inside the React commit rather than on the next animation frame.
   *  Costs a synchronous paint per commit and per redraw request; buys
   *  single-commit consistency between React-rendered DOM and canvas pixels.
   *  For consumers with DOM chrome pinned to canvas content that cannot
   *  tolerate a frame of skew. Live: toggling it switches modes from the next
   *  redraw on. A redraw requested from inside a layer's `draw`, or from a
   *  `subscribeBeforePaint` or `subscribeFrame` callback, still waits for a frame — painting it in place
   *  would recurse. */
  syncPaint?: boolean;

  /** External state the paint reads that no layer declares — typically what
   *  an `alphaFor` consults. Each source is subscribed while mounted and
   *  repaints the canvas when it notifies. A layer that reads outside state
   *  declares it on `RenderLayer.subscribe` instead. */
  redrawOn?: readonly RedrawSource[];

  /** Adapter the pose and bounds lookups on `helpersRef` read. */
  adapter?: ViewPoseAdapter<TPose>;
  /** The nodes the adapter's ids name. With it, the default bounds are each
   *  node's box as drawn, stroke included (`drawnBoundsOf`); without, its
   *  pose box. Ignored where `boundsOf` / `boundsOfPose` answer. */
  nodes?: DrawnBoundsScene;

  /** Layer map. Slot semantics are in `Canvas.tsx`'s module docstring. */
  layers: CanvasLayers;
  /** The built scene passes, in document order. */
  sceneLayers?: SceneSlotLayers | null | undefined;

  /**
   * Current selection state; Canvas owns none of its own and never writes it. When absent,
   * Canvas behaves as if nothing is selected: no selection chrome.
   */
  selection?: SelectionApi;


  /**
   * How to read and rewrite a pose. Drives the default `boundsOf` fallback and the
   * selection-overlay bounds. Defaults to the rect identity (`AUTO_POSE_DESCRIPTOR`); supply
   * one for a non-rect pose type.
   */
  poseDescriptor?: PoseDescriptor<TPose>;

  /**
   * Override for committed bounds lookup, taking precedence over the `poseDescriptor`-derived
   * fallback. Used by the selection overlay, the multi-select union AABB, and
   * `helpersRef.getEffectiveBounds`.
   */
  boundsOf?: (id: string) => Bounds | null;
  /** Bounds of `id` drawn at an in-flight pose — how chrome boxes a preview.
   *  Defaults to the `poseDescriptor`'s box of that pose. */
  boundsOfPose?: (id: string, pose: TPose) => Bounds | null;
  /** Class for the `<canvas>` this component renders. Under `paintInto` it
   *  renders none, and the input element is the caller's to style. In worker
   *  mode it goes on the box around the stack of canvases, which takes the lone
   *  canvas's place in the layout, so a `canvas.name` selector does not match. */
  className?: string;
  /** Inline style for the `<canvas>` this component renders; a tool's cursor
   *  is merged over it. Not applied under `paintInto`, where only that cursor
   *  is written, onto the input element. In worker mode it goes on the box
   *  around the stack, as `className` does. */
  style?: React.CSSProperties;
  /** Tab order of the `<canvas>` this component renders. Default 0, so the
   *  canvas is focusable. Not applied under `paintInto`: whether the input
   *  element can take focus is the caller's to decide. */
  tabIndex?: number;
  /** Accessible name of the `<canvas>` this component renders; devtools lists the canvas under it.
   *  Not applied under `paintInto`. */
  'aria-label'?: string;
  /** Fired when the element input comes from gains focus: the canvas, or
   *  under `paintInto` the `inputElement`. Called with the DOM event. */
  onFocus?: (event: FocusEvent) => void;
  /** Fired when that element loses focus. */
  onBlur?: (event: FocusEvent) => void;
  /**
   * When `true` (default), the canvas element receives focus on `pointerdown` so keyboard
   * events are captured without a separate click-to-focus step. Set to `false` where
   * auto-focus would steal focus from sibling inputs.
   */
  autoFocusOnPointerDown?: boolean;

  /** The tool set. Canvas reads the active tool's cursor and its overlays;
   *  it dispatches nothing to a tool. */
  tools?: ToolsApi;

  /** The camera this surface looks through, from `useCanvasView`. Whoever
   *  made it holds the view props; the surface adopts and announces a
   *  controlled view among its own effects, and repaints when one moves. */
  viewState: CanvasViewState;
  /**
   * Mutable ref Canvas writes overlay-aware pose/bounds lookups to on every render. Custom
   * layers can read it from inside their `draw` closure to reflect in-flight gestures
   * (move/resize/rotate) instead of the committed scene; an id outside the active overlay
   * falls back to the adapter.
   */
  helpersRef?: React.MutableRefObject<CanvasHelpers<TPose> | null>;

  /**
   * Debug overlay configuration.
   *  - `undefined` (default): read `?debug=…` from the URL.
   *  - `false`: force off, ignore URL.
   *  - `DebugFlags` object: force on with that config, ignore URL.
   *
   * When enabled, the Canvas appends a screen-space `debug-overlay` layer and builds the
   * sink it paints: each paint records into it, and the layer helpers and the ref handle's
   * `getDebug` hand it to whatever else records.
   */
  debug?: DebugFlags | false;

  /** Test-only escape hatch: writes the live debug sink to this ref so tests
   *  can call `snapshot()` after a render. No effect when debug is off. */
  debugSinkRef?: React.MutableRefObject<CanvasDebugSink | null>;

  /**
   * Shader programs to compile before the frame that first draws them; one
   * not named here compiles on that frame. Each handle comes from a
   * module-level `registerProgram()`. The array is read at each paint and
   * registered again when its ids change, so a handle added after mount is
   * picked up. Replacing the source of one of these ids (`replace: true`) repaints the
   * canvas, and the renderer recompiles it for that frame.
   */
  shaders?: ShaderProgramHandle[];

  /**
   * Preview-pose lookup, so selection chrome tracks the ghost during dispatcher-driven
   * drags. Returns `null` / `undefined` when no preview is in flight.
   */
  previewPoseExtra?: (id: string) => unknown;

  /**
   * In-flight gesture state `<Canvas>` can't see for itself. Backs the `getGestureBounds` /
   * `subscribeGestures` / `getGestureVersion` trio on `helpersRef`. Unwired, those three
   * report "no gesture in flight" and never fire.
   */
  gestureSource?: GestureSource;

  /** A reader of how a view of this canvas draws each node now, for its chrome: `viewId` names a declared view, and
   *  `null` this canvas's own. See `ChromeState.drawnNow`. */
  drawnNow?: (viewId: string | null) => (id: string) => RungId | null;

  /**
   * The colors this canvas's chrome is painted in, by theme token name: the selection, its
   * handles, a marquee, guides, and the rest of `CHROME_COLORS`, plus any role a package or app
   * declares. A theme's resolved record is one. A token left out, or the whole prop, is read off
   * the theme the canvas element sits under, then falls to the role's own color; a layer's style
   * option naming a color wins over all of them. Either way a theme switch repaints.
   */
  chromeColors?: ChromeColors;

  /**
   * Fill for the full canvas surface, drawn as a screen-space layer beneath every other
   * layer, the grid and anything anchored before it included — independent of pan / zoom.
   */
  backgroundFill?: Paint;

  /**
   * Mode-owned decoration layer (e.g. path-edit anchor dots). Composed as a `decorationLayer`
   * entry in `layers` with no anchor, which this prop replaces: it paints above every slot
   * and every other custom layer, and beneath a tool's `'top'` overlays. A tool's
   * selection-anchored overlays sit beneath it too while there is selection chrome to anchor
   * them; with that slot empty they fall to the tail and paint above it.
   */
  decorationLayer?: RenderLayer<unknown>;

  /**
   * Chrome-caps visibility resolver. Exposed on `helpersForLayers.getIsVisible` so custom
   * layers (notably `composeAffordanceLayer`) can gate paint by chrome id, and threaded into
   * hit-testing so the same gate applies there. Called fresh per draw / per hitTest. Omit to
   * leave every chrome element visible.
   */
  getIsVisible?: () => (id: string) => boolean;

  /**
   * Show or hide whole render layers by id. An id absent from the map falls
   * back to the layer's own `defaultVisible`, and a layer marked `alwaysOn`
   * ignores the map entirely.
   *
   * Hiding a layer also stops it claiming pointer events through
   * `hitTestExtras` — a layer nobody can see must not swallow a click.
   *
   * This is `getIsVisible`'s coarser sibling: that one gates individual
   * chrome elements *within* a layer, this one gates the layer.
   */
  layerVisibility?: Record<string, boolean>;

  /**
   * Draw order, by layer id, bottom first. Omit for the order the layers
   * arrive in.
   *
   * **A listed order is the whole list:** any layer whose id is missing from
   * it is not drawn. Reordering two layers means naming all of them. An id
   * naming no layer is warned about.
   */
  layerOrder?: string[];

  /**
   * Runs of consecutive layers that composite as one — the surface for blurring the world
   * while the chrome above it stays sharp. Members are named by layer id. See
   * {@link LayerGroup}.
   */
  layerGroups?: readonly LayerGroup[];
}

/** A canvas's coordinate overrides: both directions, or neither. */
export type CanvasCoordinateMapping = { clientToWorld?: undefined; worldToClient?: undefined } | {
  /**
   * Custom pointer-to-world coordinate transform, overriding the default canvas-rect
   * calculation. Useful for consumers that apply an additional CSS transform to the canvas
   * element. Null means the client point is nowhere in the canvas's world just now, as while a transform flattens the
   * canvas: a hover or move there is skipped, and a gesture keeps its last point.
   */
  clientToWorld: (canvas: HTMLElement, cx: number, cy: number) => [number, number] | null;
  /** The exact inverse of `clientToWorld`. Provide both overrides together.
   *  Return null if the world point has no client position. */
  worldToClient: (canvas: HTMLElement, wx: number, wy: number) => [number, number] | null;
};

/** A canvas that renders its own element, and so takes neither a target canvas nor an input element. */
export interface CanvasAttached {
  paintInto?: undefined;
  inputElement?: undefined;
}

/** Where a canvas painted on the page draws: an element of its own, or a rect of a caller's canvas. */
export type CanvasPagePlacement = (CanvasAttached | {
  /**
   * Paint into a caller-owned canvas at a rect on it, instead of an element
   * this component creates. `x`/`y` are the rect's top-left in that canvas's
   * CSS pixels; the rect's size is the existing `width`/`height` props, which
   * it requires: a pane has no element of its own to measure.
   *
   * Requires `inputElement`: with no element of its own there is nowhere for
   * pointer input, focus or the cursor to live, and nothing renders.
   *
   * N canvases can then share one GL context and one buffer.
   */
  paintInto: { canvas: HTMLCanvasElement | null; x: number; y: number };
  /**
   * The element pointer input, focus and the cursor come from, and the element
   * every client→world conversion measures. Only read alongside `paintInto`;
   * an attached canvas uses the one it renders.
   *
   * While the canvas holds it, the element carries `data-wzl-input`, so the
   * kit's zero-specificity `touch-action: none` keeps a finger's drag from
   * the page as it does on a rendered canvas. The mark comes off when the last
   * canvas holding the element lets go, unless it was there before.
   */
  inputElement: HTMLElement | null;
  width: number;
  height: number;
}) & {
  /** The GPU API the canvas paints with; see `CanvasBackend`. Read once, when
   *  its first renderer is built. Default the nearest `CanvasBackendProvider`'s,
   *  else `'webgl2'`. */
  backend?: CanvasBackend;
};

/** A canvas that paints some of its layers from a render worker, always on an element of its own. */
export interface CanvasWorkerPlacement extends CanvasAttached {
  backend?: undefined;
  /** Paint the layers `paints` names from a render worker, the rest on the page, each run of
   *  them its own canvas stacked under this one. `<SceneCanvas worker>` sets it. */
  worker: CanvasWorkerSurface;
}

/** Props for the canvas surface, with paired coordinate overrides and placement-specific requirements. */
export type CanvasProps<TPose = unknown> = CanvasPropsBase<TPose> & CanvasCoordinateMapping & (
  | (CanvasPagePlacement & { worker?: undefined })
  | CanvasWorkerPlacement
);
