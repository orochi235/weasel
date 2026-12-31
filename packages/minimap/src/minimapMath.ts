/** Pure math helpers for `<MinimapCanvas>` and `createMinimapContribution`: no GL, DOM, or renderer. */
import {
  documentOf, DRAWS_CHILDREN, DRAWS_SELF, drawnAabbOf, drawnBoundsScene, drawnParts, fitViewToBounds, nodeAsShown, paintedSceneLayers,
  paintsGroupBox, sceneContentBounds, unionAabb, viewportWorldRect, worldPoses,
} from '@weasel-js/core';
import type { PoseReading, Scene, SceneViewLayers } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import type { View, FramedRect as Bounds } from '@weasel-js/geom';
import type { ViewportDims } from '@weasel-js/core';
import { FALLBACK_ACCENT, type PoseDescriptor } from '@weasel-js/core';
import type { PathDrawCommand } from '@weasel-js/renderer';

/** Inset (CSS px) around the fit rect on each side. */
const DEFAULT_FIT_PADDING = 8;

/** Fallback view returned when there is nothing to fit (empty scene, etc.). Frozen: {@link computeFitView} hands
 *  each caller a copy of its own. */
export const FALLBACK_FIT_VIEW: View = Object.freeze({ x: 0, y: 0, scale: Object.freeze({ x: 1, y: 1 }) });

const fallbackFitView = (): View => ({ x: 0, y: 0, scale: { x: 1, y: 1 } });

/**
 * Fit policy for `<MinimapCanvas>` / `computeFitView`.
 *
 * - `"scene"` — union of the pose AABBs (via the pose descriptor) of the shown
 *   marks and of the groups that paint a box, and every copy a group draws of them, cut to the clips above them, read from the document:
 *   a pose override moves what is painted and not the frame.
 * - `"live"` — the same union over the poses being shown, overrides and
 *   scrolled containers' offsets included, so the frame follows a drag, a
 *   settle, a simulation writing overrides, or a container scrolling its
 *   content. Refit on every override publish and scroll, each a sweep of every leaf and
 *   rescales the whole minimap while one moves past the edge.
 * - `{ kind: "world", rect }` — caller-supplied world rect.
 * - `(scene, dims) => View` — caller derives the view directly. It is handed
 *   the scene as shown, so it is taken to read overrides and scroll offsets
 *   and is called again when either changes, as a `"live"` fit is refit.
 */
export type MinimapFit<TData, TLayer extends string, TPose> =
  | 'scene'
  | 'live'
  | { kind: 'world'; rect: Bounds }
  | ((scene: Scene<TData, TLayer, TPose>, dims: ViewportDims) => View);

/** Whether `fit` reads the scene as shown, overrides and scroll offsets included, and so must be computed again when
 *  either changes: a `"live"` fit, and a function, whose reads the kit cannot know. */
export function fitReadsShown<TData, TLayer extends string, TPose>(fit: MinimapFit<TData, TLayer, TPose>): boolean {
  return fit === 'live' || typeof fit === 'function';
}

/** Style for the visible-window indicator rect drawn over the minimap. */
export interface IndicatorStyle {
  /** Stroke color (any CSS color). Defaults to the theme's `--wzl-accent`, the color of the minimap's crosshair. */
  stroke?: string;
  /** Stroke width in CSS px. Defaults to `1`. */
  width?: number;
  /** Dash pattern in CSS px. Defaults to `[2, 3]`. */
  dash?: number[];
}

const DEFAULT_INDICATOR_WIDTH = 1;
const DEFAULT_INDICATOR_DASH: readonly number[] = [2, 3];

/** Internal: fit a world rect uniformly into dims with padding, at whatever
 *  scale that takes, up to the largest double for a rect too small to have one. A rect with nothing to fit, or a minimap not yet measured,
 *  gets identity scale centered on the rect's top-left. */
function fitRectInto(rect: Bounds, dims: ViewportDims, padding: number): View {
  if (dims.width > 0 && dims.height > 0) {
    const fitted = fitViewToBounds(rect, dims, FALLBACK_FIT_VIEW, { padding, minScale: 0, maxScale: Number.MAX_VALUE });
    if (fitted) return fitted === FALLBACK_FIT_VIEW ? fallbackFitView() : fitted;
  }
  return {
    x: rect.x - dims.width / 2,
    y: rect.y - dims.height / 2,
    scale: { x: 1, y: 1 },
  };
}

/**
 * The world box a scene's content covers, as `sceneContentBounds` frames it
 * for zoom to fit: every shown node, and every copy a group draws of it. A
 * node is boxed by the union of the marks under it and the boxes groups paint
 * (`background` or `border`), each its world pose as `reading` says, read
 * through `descriptor`; a group that paints none adds no box of its own, and one whose bounds are not finite is skipped, which would
 * otherwise make the whole union non-finite. Each is measured as the painter draws it, strokes left out: a node that
 * shows a computed path (a derived one, or an override's) is boxed by that path turned by the frame it is painted in,
 * and the children a mark consumes (a boolean group's operands) add nothing, as neither is painted apart from its
 * result. A document fit reads the document alone, operands and all. A hidden
 * node is left out with its subtree, and a node on a layer the view does not
 * paint is left out alone, at any depth. What a container's clip cuts away is
 * left out, a clip of any shape cutting by its box. `null` when nothing has bounds.
 */
function sceneLeafBounds<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  descriptor: PoseDescriptor<TPose>,
  reading: PoseReading,
  layers: Pick<SceneViewLayers, 'layerVisibility' | 'layerOrder'> = {},
): Bounds | null {
  // `reading` picks the poses, and the document's own view of a scene derives paths, and so outline clips, from them.
  const read = reading === 'document' ? documentOf(scene) : scene;
  const worldPose = worldPoses(scene, reading);
  const painted = new Set(paintedSceneLayers(scene.layers, layers).filter((l) => l.visible !== false).map((l) => l.id));
  const unpainted = new Set<string>(scene.layers.filter((l) => !painted.has(l.id)).map((l) => l.id));
  const layerDraws = (layer: string) => !unpainted.has(layer);
  // The node as the painter draws it: shown data and paths, a computed path turned as painting turns it.
  const drawn = drawnBoundsScene(read);
  const ownBoxOf = (id: NodeId): Bounds | null => {
    const node = drawn.get(id);
    if (!node || (node.kind === 'group' && !paintsGroupBox(node.data, worldPose(id)))) return null;
    // Strokes stay out of the fit, and so do members: this is the node's own box.
    const b = drawnAabbOf(drawn, id, worldPose(id), { descriptor: descriptor as PoseDescriptor<unknown>, includeStroke: false });
    return [b.x, b.y, b.width, b.height].every(Number.isFinite) ? b : null;
  };
  const boxOf = (id: NodeId): Bounds | null => {
    const node = scene.get(id);
    if (!node) return null;
    const parts = drawnParts(nodeAsShown(read.overrides, node), layerDraws(node.layer));
    const boxes: (Bounds | null)[] = (parts & DRAWS_CHILDREN) === 0 ? [] : scene.childrenOf(id).map(boxOf);
    if ((parts & DRAWS_SELF) !== 0) boxes.push(ownBoxOf(id));
    return unionAabb(boxes);
  };
  return sceneContentBounds(read, boxOf, (node) => worldPose(node.id), { layerDraws, ownBoxOf });
}

/** Options for {@link computeFitView}. */
export interface ComputeFitViewOptions {
  /** Inset (CSS px) around the fit rect on each side. Defaults to `8`. */
  padding?: number;
  /** The view's own layer map, keyed `scene:<layerId>` as on `<SceneCanvas>`: a layer it hides, or leaves out of
   *  `layerOrder`, is left out of the `"scene"` and `"live"` fits as one the scene hides is. */
  layers?: Pick<SceneViewLayers, 'layerVisibility' | 'layerOrder'>;
}

/**
 * Derive a `View` that fits the chosen world rect into a minimap of
 * `dims.width × dims.height` CSS px. Uniform scale on both axes; the rect
 * is centered with `padding` (default 8) on each side. The smaller-axis
 * fit ratio wins, so the whole rect is visible. An empty scene gives a copy of
 * {@link FALLBACK_FIT_VIEW}; a function `fit` is passed through unchanged.
 *
 * A rect with one zero axis (a line) is fitted along the other. One with no
 * positive axis, or a side that is not finite, falls back to identity scale
 * centered on its top-left.
 */
export function computeFitView<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  dims: ViewportDims,
  fit: MinimapFit<TData, TLayer, TPose>,
  descriptor: PoseDescriptor<TPose>,
  opts: ComputeFitViewOptions = {},
): View {
  const padding = opts.padding ?? DEFAULT_FIT_PADDING;

  if (typeof fit === 'function') {
    return fit(scene, dims);
  }
  if (fit === 'scene' || fit === 'live') {
    const rect = sceneLeafBounds(scene, descriptor, fit === 'live' ? 'shown' : 'document', opts.layers);
    if (rect === null) return fallbackFitView();
    return fitRectInto(rect, dims, padding);
  }
  // { kind: 'world', rect }
  return fitRectInto(fit.rect, dims, padding);
}

/**
 * Build the visible-window indicator `DrawCommand` for the minimap: the main
 * canvas's visible world rect as a dashed-stroke `path` rect with no fill, in
 * world coordinates. Pass the `minimapView` it will be drawn through, so the
 * stroke width and dash come out as `{ px }` CSS pixels on both axes at any fit
 * scale, a stretched one included; without it they are in world units. `themeStroke` is the stroke when `style` names none: the
 * theme's accent as read off the minimap's element (`accentColorOf`).
 */
export function computeIndicatorCommand(
  mainView: View,
  mainViewDims: ViewportDims,
  style: IndicatorStyle = {},
  minimapView?: View,
  themeStroke: string = FALLBACK_ACCENT,
): PathDrawCommand {
  // World-space rect, returned as-is: the caller wraps the command list in a
  // group transformed by the minimap's view, and screen coords here would get
  // that transform applied a second time.
  const { x, y, width, height } = viewportWorldRect(mainView, mainViewDims);
  const strokeWidth = style.width ?? DEFAULT_INDICATOR_WIDTH;
  return {
    kind: 'path',
    path: { kind: 'rect', x, y, width, height },
    stroke: {
      paint: { kind: 'solid', color: style.stroke ?? themeStroke },
      // A `{ px }` stroke resolves against the transform it is drawn under, on each axis.
      width: minimapView ? { px: strokeWidth } : strokeWidth,
      dash: [...(style.dash ?? DEFAULT_INDICATOR_DASH)],
    },
  };
}
