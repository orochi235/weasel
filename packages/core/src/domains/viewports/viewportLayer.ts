import { readsBackdrop, type DrawCommand } from '@weasel-js/renderer';
import { liveSources, type Dims, type RenderLayer } from 'core/layers/render';
import { layerStackCommands, type LayerStack } from 'core/layers/layerStack';
import { normalizeView } from 'core/viewport/view';
import { ellipsePath, mat3, type GlMat3, type View } from '@weasel-js/geom';
import { viewContains, type ResolvableView, type ViewRect, type ViewShape } from './viewResolver';

/**
 * A "viewport node" — a screen-space rectangle on the outer canvas that
 * re-renders one or more `source` layers through an *inner* `View`, then
 * clips them to its rect. The same source layer can be rendered through
 * multiple viewports without duplicating data.
 *
 * **Inner view semantics.** The source layers draw as if the inner view
 * filled the screen at world-origin. The viewport then translates the result
 * so that the inner view's origin lands at `bounds.x, bounds.y` and clips to
 * `(bounds.width, bounds.height)`.
 *
 * **This layer paints; it does not take input.** `<CanvasView>` is built on
 * it and routes the pointer stream through the kit's gesture dispatcher —
 * declare one of those for a viewport that should be clickable. `resolvable`
 * is the seam it uses: feed it to `createViewResolver` to route input to a
 * raw viewport yourself.
 *
 * **Screen-space source layers** (e.g., debug overlays, selection chrome)
 * draw in the viewport's own CSS-pixel space: their coords are relative to
 * the rect's top-left, and they clip to it, rather than to the outer canvas.
 *
 * **`data` is required unless the outer data is already the source layers'.**
 * When `TData` is not assignable to `TSource`, there is no `data` to fall back
 * on, so the options name the mapper.
 */
export type CreateViewportLayerOptions<TData, TSource = TData> = {
  id: string;
  label: string;
  /** Layers re-rendered through `view`. Each receives `(data, view, dims)`
   *  exactly as the outer Canvas would call it.
   *
   *  Pass a thunk for a stack that is assembled elsewhere — it is read fresh
   *  on every `draw`, the same way a thunked `view` is, and the layer's
   *  subscription moves onto the layers each draw finds. */
  source: readonly RenderLayer<TSource>[] | (() => readonly RenderLayer<TSource>[]);
  /**
   * The `data` the source layers receive, derived from what the outer canvas
   * passed down. Omit and they get the outer canvas's own, which the types
   * allow only where that is a `TSource` already. A viewport showing
   * the same scene through a second camera wants its own per-view helpers
   * here — selection, chrome state and gesture previews. The second argument
   * supplies the placement when the viewport is painting.
   */
  data?: (outer: TData, placement?: ResolvableView) => TSource;
  /**
   * The inner view. Pass a thunk for a camera that moves — it is read fresh
   * on every `draw` and `resolvable`, so the two cannot
   * disagree about where the viewport is looking mid-gesture.
   *
   * The thunk receives the outer view and dims, so a derived camera
   * (parallax, node-anchored scroll) is a function of the one hosting it.
   */
  view: View | ((outer: View, dims: Dims) => View);
  /** Where on the outer canvas this viewport is painted, in screen-space
   *  CSS pixels. Recomputed every frame. */
  bounds: (outer: View, dims: Dims) => ViewRect;
  /** The part of the outer canvas the viewport shows through, in the same
   *  space as `bounds` and recomputed with it — the rect of a viewport it is
   *  nested in. Omit to show all of `bounds`. */
  clip?: (outer: View, dims: Dims) => ViewRect;
  /** The outline the viewport is cut to and takes input inside: all of `bounds` (`'rect'`, the default), or the
   *  ellipse inscribed in it. */
  shape?: ViewShape;
  /** The rects of the round viewports this one is nested in, in the space of `bounds` and recomputed with it: it shows
   *  only inside the ellipse inscribed in each. */
  within?: (outer: View, dims: Dims) => readonly ViewRect[];
  /** Visibility overrides by source layer id, read when the stack is drawn. */
  layerVisibility?: Record<string, boolean> | (() => Record<string, boolean> | undefined);
  /** The complete list of source layer ids to draw, bottom first. */
  layerOrder?: readonly string[];
  /** Optional opaque background painted before the source layers. */
  background?: string;
} & ([TData] extends [TSource] ? unknown : { data: (outer: TData, placement?: ResolvableView) => TSource });

/**
 * A {@link RenderLayer} that can also describe itself as a routing target.
 * Returned by {@link createViewportLayer}.
 */
export interface ViewportLayer<TData, TSource = TData> extends RenderLayer<TData> {
  /**
   * This viewport as a routing candidate for {@link createViewResolver} —
   * its inner view and the rect it paints into for the given outer frame.
   *
   * Pass the `outer` view and `dims` the frame was drawn with: `bounds` is a
   * pure function of those, so this reproduces the exact rect that was
   * painted rather than a remembered one.
   */
  resolvable(outer: View, dims: Dims): ResolvableView;
  /** Resolve the camera only if the canvas-local point is inside the viewport and its clip. */
  resolveAt?(outer: View, dims: Dims, x: number, y: number): ResolvableView | undefined;
  /**
   * What this viewport draws for the given outer frame — its source layers,
   * their data, the inner view, its background, and the size of `bounds` —
   * as a stack `renderLayersToPixels` draws on its own, at any `pixelRatio`.
   * The whole of `bounds`, without the outer `clip` or the outline.
   */
  content(data: TData, outer: View, dims: Dims): LayerStack<TSource>;
}

/** Build a layer that renders other layers through a second view, inside a
 *  sub-region of the canvas — a minimap, an inset, a magnifier. */
export function createViewportLayer<TData, TSource = TData>(
  opts: CreateViewportLayerOptions<TData, TSource>,
  layersArePainted = false,
): ViewportLayer<TData, TSource> {
  const { id, label, source, view, bounds, layerVisibility, layerOrder, clip: clipAt, shape, within: withinAt, background, data: sourceData } = opts;
  const fixedView = typeof view === 'function' ? null : normalizeView(view);
  const viewAt = (outer: View, dims: Dims): View =>
    fixedView ?? normalizeView((view as (outer: View, dims: Dims) => View)(outer, dims));
  const frame = (outer: View, dims: Dims): Omit<ResolvableView, 'id' | 'view'> => {
    const within = withinAt?.(outer, dims) ?? [];
    return {
      rect: bounds(outer, dims),
      ...(clipAt ? { clip: clipAt(outer, dims) } : {}),
      ...(shape === 'round' ? { shape } : {}),
      ...(within.length > 0 ? { within } : {}),
    };
  };
  const sourceAt = typeof source === 'function' ? source : () => source;
  const sources = liveSources(sourceAt);
  const contentAt = (data: TData, outer: View, dims: Dims, b: ViewRect, placement?: ResolvableView): LayerStack<TSource> => ({
    layers: sourceAt(),
    ...(layersArePainted ? { layersArePainted } : {}),
    layerVisibility: typeof layerVisibility === 'function' ? layerVisibility() : layerVisibility,
    layerOrder,
    // Sound because the options require `data` unless `TData` is assignable to `TSource`.
    data: sourceData ? sourceData(data, placement) : (data as unknown as TSource),
    view: placement?.view ?? viewAt(outer, dims),
    size: { width: b.width, height: b.height },
    background,
  });
  return {
    id,
    label,
    space: 'screen',
    subscribe: sources.subscribe,
    resolvable(outer, dims) {
      return { id, ...frame(outer, dims), view: viewAt(outer, dims) };
    },
    resolveAt(outer, dims, x, y) {
      const candidate = frame(outer, dims);
      if (!viewContains(candidate, x, y)) return undefined;
      return { id, ...candidate, view: viewAt(outer, dims) };
    },
    content: (data, outer, dims) => contentAt(data, outer, dims, bounds(outer, dims)),
    draw: (data, outerView, dims): DrawCommand[] => {
      const placement = { id, ...frame(outerView, dims), view: viewAt(outerView, dims) };
      const content = contentAt(data, outerView, dims, placement.rect, placement);
      sources.reconcile(content.layers);
      const commands = layerStackCommands(content, dims.dpr);
      return placeViewport(placement, commands, readsBackdrop(commands));
    },
  };
}

/** Place commands already projected into the viewport's local screen space. */
export function placeViewport(placement: ResolvableView, commands: DrawCommand[], isolate = false): DrawCommand[] {
  const { rect: b, shape, clip, within = [] } = placement;
  const outlines = shape === 'round' ? [...within, b] : within;
  const children = outlines.reduceRight<DrawCommand[]>(
    (inside, r) => [{ kind: 'group', clip: ellipsePath({ ...r, x: r.x - b.x, y: r.y - b.y }), children: inside }],
    commands,
  );
  const transform: GlMat3 = mat3.translated(mat3.identity(), b.x, b.y);
  return [{ kind: 'group', transform, clip: clipWithin(b, clip ?? b), ...(isolate ? { isolate: true } : {}), children }];
}


/** `clip` cut to `b`, measured from `b`'s top-left. */
function clipWithin(b: ViewRect, clip: ViewRect): { kind: 'rect'; x: number; y: number; width: number; height: number } {
  const x0 = Math.max(b.x, clip.x);
  const y0 = Math.max(b.y, clip.y);
  const x1 = Math.min(b.x + b.width, clip.x + clip.width);
  const y1 = Math.min(b.y + b.height, clip.y + clip.height);
  return { kind: 'rect', x: x0 - b.x, y: y0 - b.y, width: Math.max(0, x1 - x0), height: Math.max(0, y1 - y0) };
}
