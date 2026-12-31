/**
 * How a `<CanvasView>` sits in the view it is nested in: the frame its
 * `bounds` and derived camera are measured against, and the layers it may
 * paint. Without a `parent` the frame is the surface's.
 */
import { useCallback, useRef, useMemo } from 'react';
import { paintedLayers, type Dims, type RenderLayer } from 'core/layers/render';
import type { View } from 'core/viewport/view';
import type { SelectionApi } from '@weasel-js/routing';
import type { CanvasViewProps, ViewRect } from '../subviews/canvasViewProps';
import { sceneCarrierId, sceneLayerRank, sceneLayerRanks } from '../sceneView/sceneLayerPaint';
import type { ViewRegistration, ViewRegistry } from '../subviews/viewRegistry';

export const NO_RECT: ViewRect = { x: 0, y: 0, width: 0, height: 0 };

/** What a view's `bounds` and `view` are measured against: the surface, or
 *  the view it is nested in. `origin`, `clip`, and `within`, the rects of the round views around it, are in canvas
 *  CSS px. */
export interface OuterFrame {
  view: View; dims: Dims; origin: { x: number; y: number }; clip?: ViewRect; within?: readonly ViewRect[];
}

/** Where `a` and `b` overlap, empty where they do not. */
function overlapOf(a: ViewRect, b: ViewRect): ViewRect {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  return {
    x, y,
    width: Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x),
    height: Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y),
  };
}

/** The props the nesting reads, as of the last committed render. */
export type ViewNestingInputs = Pick<CanvasViewProps, 'parent' | 'follows' | 'bounds' | 'layers' | 'layerVisibility' | 'layerOrder'> & {
  /** The surface's selection: its session's, which every view on it acts on. */
  shared: SelectionApi;
};

export function useViewNesting(
  registry: ViewRegistry | null,
  live: { readonly current: ViewNestingInputs },
) {
  // Set while this view asks its parent for a frame, so a parent chain that
  // loops back finds no frame rather than recursing.
  const measuring = useRef(false);
  /** The frame this view is measured in, for a surface frame; `null` while
   *  its parent is missing. */
  const frameIn = useCallback((outer: View, dims: Dims): OuterFrame | null => {
    const p = live.current.parent;
    if (p === undefined) return { view: outer, dims, origin: { x: 0, y: 0 } };
    const reg = registry?.get(p);
    if (!reg || measuring.current) return null;
    measuring.current = true;
    try {
      const r = reg.layer.resolvable(outer, dims);
      return {
        view: r.view, dims: r.rect, origin: { x: r.rect.x, y: r.rect.y }, clip: r.clip ? overlapOf(r.rect, r.clip) : r.rect,
        within: r.shape === 'round' ? [...(r.within ?? []), r.rect] : r.within ?? [],
      };
    } finally {
      measuring.current = false;
    }
  }, [live, registry]);

  const rectAt = useCallback((outer: View, dims: Dims): ViewRect => {
    const frame = frameIn(outer, dims);
    if (!frame) return NO_RECT;
    const b = live.current.bounds;
    const r = typeof b === 'function' ? b(frame.view, frame.dims) : b;
    return { ...r, x: r.x + frame.origin.x, y: r.y + frame.origin.y };
  }, [live, frameIn]);

  /** A derived camera or aim, for a surface frame: asked of the frame it is measured in,
   *  which is as empty as the view's rect while its parent is missing. */
  const derivedAt = useCallback(<T>(derive: (outer: View, dims: Dims) => T, outer: View, dims: Dims): T => {
    const frame = frameIn(outer, dims);
    return frame ? derive(frame.view, frame.dims) : derive(outer, NO_RECT);
  }, [frameIn]);

  // Set while this view asks the view it is nested in, so a parent chain that
  // loops back finds no parent rather than recursing.
  const nesting = useRef(false);
  /** `read` asked of the view this one is nested in, while it is registered. */
  const ofParent = useCallback(<T>(read: (reg: ViewRegistration) => T): { value: T } | null => {
    const p = live.current.parent;
    const reg = p === undefined || nesting.current ? undefined : registry?.get(p);
    if (!reg) return null;
    nesting.current = true;
    try {
      return { value: read(reg) };
    } finally {
      nesting.current = false;
    }
  }, [live, registry]);

  // Set while this view asks the view it follows, so two views following each
  // other find nothing to follow rather than recursing.
  const following = useRef(false);
  /** `read` asked of the view this one follows, while it names a live one. */
  const ofFollowed = useCallback(<T>(read: (reg: ViewRegistration) => T): { value: T } | null => {
    const id = live.current.follows?.() ?? null;
    const reg = id === null || following.current ? undefined : registry?.get(id);
    if (!reg) return null;
    following.current = true;
    try {
      return { value: read(reg) };
    } finally {
      following.current = false;
    }
  }, [live, registry]);

  /** The layers this view draws, in the order it draws them: of the surface's,
   *  or of what the view it follows draws, and only those the view it is nested in draws. */
  const resolveLayers = useCallback((markers: readonly RenderLayer<unknown>[]): readonly RenderLayer<unknown>[] => {
    const { parent, layers, layerVisibility, layerOrder } = live.current;
    const followed = ofFollowed((reg) => reg.drawnLayers());
    const outer = parent === undefined ? null : ofParent((reg) => reg.drawnLayers());
    const inherited = followed?.value ?? (parent === undefined ? undefined : outer?.value ?? []);
    const base = inherited ?? registry?.surface()?.layers() ?? [];
    const selected = layers ? layers(base) : base;
    const inParent = followed && parent !== undefined ? new Set(outer?.value) : null;
    const allowed = inParent ? selected.filter((layer) => inParent.has(layer)) : selected;
    return paintedLayers([...allowed, ...markers], layerVisibility ?? {}, layerOrder, inherited && new Set(inherited));
  }, [registry, live, ofParent, ofFollowed]);

  const drawnLayers = useCallback(() => resolveLayers([]), [resolveLayers]);
  const paintedStack = useCallback((id: string) => resolveLayers(registry?.markerLayers(id) ?? []), [registry, resolveLayers]);

  /** What this view's picks, marquees and select-alls ask of a scene layer: whether {@link drawnLayers} holds the
   *  render layer carrying it, its own `scene:<id>` or the bundled `scene`, which is what paint draws. A surface
   *  carrying neither paints the scene some other way, which is not this gate's to judge, so it passes, in every view
   *  this one is nested in or follows. Answered afresh at each ask, since a `layers` selector may read state of its
   *  own: a walk asking once per candidate takes {@link gateSnapshot} of it. */
  const layerIsPainted = useCallback((layerId: string): boolean => {
    const surface = registry?.surface()?.layers() ?? [];
    const carrier = sceneCarrierId((id) => surface.some((layer) => layer.id === id), layerId);
    if (carrier !== undefined) return drawnLayers().some((layer) => layer.id === carrier);
    const followed = ofFollowed((reg) => reg.layerIsPainted(layerId));
    if (followed && !followed.value) return false;
    if (live.current.parent === undefined) return true;
    return ofParent((reg) => reg.layerIsPainted(layerId))?.value ?? false;
  }, [registry, live, drawnLayers, ofParent, ofFollowed]);

  /** The order those picks rank scene layers in: this view's own. */
  const layerRanks = useCallback(
    () => sceneLayerRanks(registry?.surface()?.layers() ?? [], drawnLayers()), [registry, drawnLayers]);

  const layerGate = useMemo(() => ({ layerIsPainted, layerRanks }), [layerIsPainted, layerRanks]);

  /** `ChromeState.layerRank`: a scene layer's place among {@link drawnLayers}. */
  const layerRank = useCallback((layerId: string) => sceneLayerRank(drawnLayers(), layerId, registry?.surface()?.layers() ?? []), [drawnLayers, registry]);

  /** The selection this view acts on: its surface's. */
  const selectionNow = useCallback(() => live.current.shared, [live]);
  return { frameIn, rectAt, derivedAt, drawnLayers, paintedStack, layerIsPainted, layerGate, layerRank, selectionNow };
}
