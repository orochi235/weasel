/**
 * Reading a layer's draw envelope.
 *
 * Every `RenderLayer.draw` receives the drawing view's `CanvasHelpers` as its
 * `data` argument. A layer that answers from a construction closure instead
 * answers for view zero in every view. A layer drawn by a bare consumer may
 * get plain data, so each reader has an "unwired" answer rather than throwing.
 */
import { createPart } from '@weasel-js/registry';
import { paintsLayer, type ChromeState } from 'core/selection/chromeState';
import type { OngoingOverlay } from '@weasel-js/routing';
import type { GesturePreviewSource } from '../frame/gestureBounds';
import { debugInView, type DebugViewPlacement } from '../../debug/debugViews';
import type { DebugSink } from '../../debug/types';
import { readingLodState, viewKeyOf, type LodState } from '../lod/lodState';
import { isIdReadReplay } from '../pixelReads/idReadFrame';
import type { CanvasSurfaceHelpers, CanvasViewHelpers } from '../viewWiring/useViewHelpers';

/** One reader per sink, so a view's draws and hit-tests are handed the same `getDebug`. */
const readerOf = createPart((sink: DebugSink) => () => sink);
const NO_DEBUG = (): null => null;

export function viewEnvelope(
  outer: unknown, helpers: CanvasViewHelpers<unknown>, viewId: string, placement?: DebugViewPlacement,
): object {
  const sink = debugInView(debugSinkFrom(outer), viewId, placement);
  return { ...(outer as object), ...helpers, viewId, getDebug: sink ? readerOf(sink) : NO_DEBUG };
}

type PartialEnvelope = Partial<CanvasViewHelpers<unknown>>;

function thunk<K extends keyof CanvasViewHelpers<unknown>>(
  data: unknown,
  key: K,
): CanvasViewHelpers<unknown>[K] | undefined {
  const maybe = data as PartialEnvelope | null | undefined;
  return typeof maybe?.[key] === 'function' ? maybe[key] : undefined;
}

/** This view's chrome state, or `null` when the caller passed plain data. */
export function chromeStateFrom(data: unknown): ChromeState | null {
  return thunk(data, 'getChromeState')?.() ?? null;
}

/** Which view is drawing: a declared view's id, or `null` for the surface's and for a caller that passed plain data. */
export function viewIdFrom(data: unknown): string | null {
  const id = (data as { viewId?: unknown } | null | undefined)?.viewId;
  return typeof id === 'string' ? id : null;
}

/** The level-of-detail record of the view drawing: `state`, the surface's own, or the one in it for a declared view. */
export function lodStateOf(state: LodState | undefined, data: unknown): LodState | undefined {
  const viewId = viewIdFrom(data);
  return viewId === null ? state : state?.within?.(viewId);
}

/**
 * What a scene slot's walk and its painters are told of the view drawing a frame, read once so every walk of the slot
 * (its layers, and the ghosts drawn over them) hears the same: the view's level-of-detail record, also the `viewKey` a
 * node at a rung is painted with, and its selection, which a rung's `keeps` reads. Both absent for a render that is no
 * view's frame (`frame: false`), such as a tile bake.
 */
export interface SlotViewFacts {
  readonly lodState: LodState | undefined;
  readonly selected: readonly string[] | undefined;
}

const NO_VIEW_FACTS: SlotViewFacts = { lodState: undefined, selected: undefined };

/** The {@link SlotViewFacts} of the view whose envelope is `data`, for a slot holding the record `state`. */
export function slotViewFacts(state: LodState | undefined, data: unknown, frame = true): SlotViewFacts {
  if (!frame) return NO_VIEW_FACTS;
  const lodState = lodStateOf(state, data);
  return {
    lodState: lodState && isIdReadReplay(data) ? readingLodState(lodState) : lodState,
    selected: chromeStateFrom(data)?.selection,
  };
}

/** The `viewKey` a node painted at `rung` is handed: the view's own record, and none for a node the walk gave no rung. */
export function viewKeyAt(facts: SlotViewFacts, rung: string | undefined): object | undefined {
  return rung === undefined || !facts.lodState ? undefined : viewKeyOf(facts.lodState);
}

/** Where this view shows `id` this frame, in-flight preview included, or
 *  `undefined` when the caller passed plain data or the id is unknown. */
export function effectivePoseFrom(data: unknown, id: string): unknown {
  return thunk(data, 'getEffectivePose')?.(id) ?? undefined;
}

/** Whether the drawing view paints scene layer `id`: the scene shows it, and the view's
 *  `layerVisibility` / `layerOrder` keep it. Plain data reads as a view that hides nothing. */
export function sceneLayerPaintedFrom(
  data: unknown,
  layers: readonly { id: string; visible: boolean }[],
): (id: string) => boolean {
  const shown = new Set(layers.filter((l) => l.visible).map((l) => l.id));
  const view = chromeStateFrom(data);
  return (id) => shown.has(id) && paintsLayer(view, id);
}

/** Where each scene layer comes in the order the drawing view paints them (`ChromeState.layerRank`), or
 *  `null` when it paints them in the scene's own, as plain data reads. */
export function sceneLayerRankFrom(data: unknown): ((id: string) => number | undefined) | null {
  const view = chromeStateFrom(data);
  return view?.layerRank ? (id) => view.layerRank!(id) : null;
}

/** Whether the view a layer's `data` came from shows a chrome element, asked by its id (`ChromeId`), or `null` when the
 *  caller passed plain data — the layer then paints unconditionally. */
export function isVisibleFrom(data: unknown): ((id: string) => boolean) | null {
  return thunk(data, 'getIsVisible')?.() ?? null;
}

/** This view's in-flight preview surfaces, in resolution order. Empty when
 *  nothing is in flight and when the caller passed plain data. */
export function previewSourcesFrom(data: unknown): readonly GesturePreviewSource[] {
  return thunk(data, 'getPreviewSources')?.() ?? EMPTY_SOURCES;
}

/** The overlay shapes this view's in-flight handles publish. */
export function gestureOverlaysFrom(data: unknown): readonly OngoingOverlay[] {
  return thunk(data, 'getGestureOverlays')?.() ?? EMPTY_OVERLAYS;
}

/** The canvas drawing, as `CanvasExtensionApi.canvasKey` names it, or `null` when the caller passed plain data. */
export function canvasKeyFrom(data: unknown): object | null {
  const key = (data as Partial<CanvasSurfaceHelpers> | null | undefined)?.canvasKey;
  return typeof key === 'object' && key !== null ? key : null;
}

/** The surface's debug sink, or `null` when debugging is off and when the
 *  caller passed plain data. */
export function debugSinkFrom(data: unknown): DebugSink | null {
  const getDebug = (data as Partial<CanvasSurfaceHelpers> | null | undefined)?.getDebug;
  return typeof getDebug === 'function' ? getDebug() : null;
}

/** Whether the surface's debug sink records the nodes a paint draws, as a kept frame or tile would skip them. */
export function debugRecordsNodes(data: unknown): boolean {
  const sink = debugSinkFrom(data);
  return sink !== null && (sink.wantsNodeRecords?.() ?? true);
}

export { previewDataIn, previewPoseIn } from '../previews/previewLookup';

const EMPTY_SOURCES: readonly GesturePreviewSource[] = [];
const EMPTY_OVERLAYS: readonly OngoingOverlay[] = [];
