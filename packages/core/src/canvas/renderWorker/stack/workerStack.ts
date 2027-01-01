/**
 * The canvases of a `<SceneCanvas worker>` stack and how one frame reaches them: each page run
 * drawn through a renderer of its own, each worker run handed its layers and the frame's view.
 */
import { clientFrameSync } from '../page/frameSync';
import { paintedIdOptions } from '../../pixelReads/paintedIdOptions';
import { frameTileHost } from '../../sceneView/tileHosts';
import { lazyIdCommands } from '../../pixelReads/idReadFrame';
import { viewToMat3, type DrawCommand, type IdBuffer, type WeaselRenderer } from '@weasel-js/renderer';
import { drawLayers, isLayerVisible, type LayerCommandCache, type LayerDrawSpan, type LayerRetainPolicy, type RenderLayer } from '../../../core/layers/render';
import { storeWorkerTiming, type TimedWorkerRun } from '../../../debug/frameStats';
import type { LayerGroup } from '../../../core/layers/layerGroup';
import type { View } from '../../../core/viewport/view';
import type { TileBudgetOptions } from '../../../core/layers/tiles';
import type { CanvasIdReadOptions } from '../../extension/canvasExtension';
import { idFramesReadable } from '../../pixelReads/useIdReaders';
import type { FrameLoop } from '../../frame/useFrameLoop';
import type { CanvasPaintOptions, CanvasRendererLease } from '../../backend/canvasRenderer';
import type { LayerRun } from './layerRuns';
import type { AnyRenderWorker } from '../page/liveClients';
import type { SceneRenderInputs } from '../page/startSceneRenderWorker';
import { composeSamples } from '../worker/sampleScene';
import { opaqueHexOfBytes } from '@weasel-js/paint';
import { setOwn } from '@weasel-js/registry';
import type { Rect } from '@weasel-js/geom';
import type { TimedRun } from '../../../debug/frameStats';

/** What a canvas painted partly by a worker is told by its owner: which layers the worker paints,
 *  how to start one, and what the worker's frame reads beside the view and the size. */
export interface CanvasWorkerSurface {
  start: () => Worker;
  /** Whether the worker paints layer `id`. */
  paints(id: string): boolean;
  /** Milliseconds each worker's requests wait; see `RenderWorkerOptions`. Read when a worker starts. */
  timeout?: number;
  /** Read once a frame. */
  inputs(): Omit<SceneRenderInputs<unknown, string, unknown>, 'view' | 'width' | 'height' | 'dpr' | 'layerOrder' | 'layerVisibility'>;
}

/** One canvas of the stack as a frame finds it. */
export type StackSurface =
  | { by: 'page'; run: LayerRun; canvas: HTMLCanvasElement | null; lease: CanvasRendererLease | null }
  | { by: 'worker'; run: LayerRun; client: AnyRenderWorker | null };

/** One frame's paint, in the terms `useCanvasPaint` has it. */
export interface StackFrame {
  layers: RenderLayer<unknown>[];
  helpers: unknown;
  visibility: Record<string, boolean>;
  order: string[] | undefined;
  view: View;
  dims: { width: number; height: number; dpr: number };
  cache: LayerCommandCache;
  groups: readonly LayerGroup[] | undefined;
  paints: (id: string) => boolean;
  retain: LayerRetainPolicy | false;
  options: CanvasPaintOptions;
  inputs: ReturnType<CanvasWorkerSurface['inputs']>;
  /** Set when the frame is timed: each page run adds what its renderer drew, bottom first. */
  timed?: TimedRun[];
  /** What each page run's tiled layers share: `CanvasProps.tileBudget`. */
  tileBudget?: TileBudgetOptions;
}

/** What each page canvas drew last, for an id read of it: with no layer from tiles, whose pixels carry no ids. */
/** Each page run's last frame, by its index in the stack. `built`: whether `commands` is built yet, and so is the
 *  painted frame's own whatever has changed since (see {@link idFramesReadable}). */
export type PageFrames = Map<number, { renderer: WeaselRenderer; commands: () => DrawCommand[]; built: () => boolean; view: View }>;

/** What a stack keeps across its frames. */
export interface StackMemory {
  frames: PageFrames;
  /** The ids of the layer groups the stack has warned about. */
  warnedGroups: Set<string>;
}

const claims = (name: string, id: string): boolean => id === name || id.startsWith(`${name}:`);
/** The groups with a member in `ids`. A group naming a layer a worker paints is warned about once
 *  per id in `warned`, the stack's own: its effects cannot reach the worker's canvas, so they
 *  apply to its page-painted members only. `warned` keeps only the groups present, so a group
 *  removed and added again warns again. */
export function groupsFor(
  groups: readonly LayerGroup[] | undefined, ids: ReadonlySet<string>, paints: (id: string) => boolean,
  warned: Set<string>,
): LayerGroup[] | undefined {
  if (!groups) {
    warned.clear();
    return undefined;
  }
  if (warned.size > 0) {
    const present = new Set(groups.map((g) => g.id));
    for (const id of warned) if (!present.has(id)) warned.delete(id);
  }
  const out: LayerGroup[] = [];
  for (const g of groups) {
    if (g.layers.some((name) => paints(name) || name === 'scene') && !warned.has(g.id)) {
      warned.add(g.id);
      console.warn(`[weasel] layer group "${g.id}" names a layer the render worker paints; ` +
        'its effects reach only the layers the page paints.');
    }
    if ([...ids].some((id) => g.layers.some((name) => claims(name, id)))) out.push(g);
  }
  return out;
}

const onlyIds = (layers: readonly RenderLayer<unknown>[], ids: ReadonlySet<string>) => layers.filter((l) => ids.has(l.id));

/** Draw one page run into `renderer`, and record it in `memory.frames` under `index`. Answers whether its tiled
 *  layers want another frame. */
export function paintPageRun(
  renderer: WeaselRenderer, run: LayerRun, index: number, frame: StackFrame, memory: StackMemory,
): boolean {
  const ids = new Set(run.ids);
  const spans: LayerDrawSpan[] | undefined = frame.timed ? [] : undefined;
  const layers = onlyIds(frame.layers, ids);
  const order = frame.order?.filter((id) => ids.has(id));
  const groups = groupsFor(frame.groups, ids, frame.paints, memory.warnedGroups);
  const tiles = frameTileHost(renderer, layers, frame.tileBudget);
  const commands = renderer.withImageReads(() => {
    const commands = drawLayers(
      layers, frame.helpers, frame.visibility, order, frame.view, frame.dims, frame.cache, undefined, groups, spans, frame.retain, tiles,
    );
    memory.frames.delete(index);
    renderer.render(commands, viewToMat3(frame.view), spans ? { spans } : undefined);
    return commands;
  });
  if (spans) frame.timed!.push({ spans, render: renderer.lastFrameStats() });
  const idsFrame = tiles
    ? lazyIdCommands(layers, frame.helpers, frame.visibility, order, frame.view, frame.dims, groups)
    : { built: () => true, commands: () => commands };
  memory.frames.set(index, { renderer, view: frame.view, ...idsFrame });
  return tiles?.owesFrame() ?? false;
}

/** Hand one worker run its frame and ask for it. Each of its layers shows as the page would show
 *  it (`isLayerVisible`); a whole `scene` layer the page hides paints nothing. */
export function paintWorkerRun(client: AnyRenderWorker, run: LayerRun, frame: StackFrame, timed?: TimedWorkerRun): void {
  const shown = (id: string): boolean => {
    const layer = frame.layers?.find((l) => l.id === id);
    if (layer) return isLayerVisible(layer, frame.visibility);
    return Object.hasOwn(frame.visibility, id) ? frame.visibility[id]! : true;
  };
  const whole = run.ids.length === 1 && run.ids[0] === 'scene';
  const layerVisibility: Record<string, boolean> = {};
  if (!whole) for (const id of run.ids) setOwn(layerVisibility, id, shown(id));
  client.update({
    ...frame.inputs,
    timed: frame.timed !== undefined,
    view: frame.view, width: frame.dims.width, height: frame.dims.height, dpr: frame.dims.dpr,
    layerOrder: whole ? (shown('scene') ? undefined : []) : run.ids, layerVisibility,
  });
  if (timed) client.sync((timing) => storeWorkerTiming(timed, timing));
  else client.sync();
}

/** Wait out in-flight frames when a page paint could not post to every worker. */
export function readAlignedStack<T>(
  surfaces: () => readonly StackSurface[], paintNow: () => boolean, read: () => Promise<T | null>,
): Promise<T | null> {
  const workers = () => surfaces().flatMap((surface) => {
    if (surface.by !== 'worker' || !surface.client) return [];
    const sync = clientFrameSync.get(surface.client);
    return sync ? [sync] : [];
  });
  const current = workers();
  if (!current.some((sync) => sync.owesFrame())) return read();
  return Promise.all(current.map((sync) => sync.pendingFrame())).then(() => {
    if (workers().some((sync) => sync.pendingFrame()) || !paintNow()) return null;
    return workers().some((sync) => sync.owesFrame()) ? null : read();
  });
}

/**
 * The ids every canvas of the stack last painted over `rect`, topmost first: a pixel takes the
 * id of the highest canvas that painted one there. Worker canvases answer a round trip later.
 * `null` when any canvas has no ids to give, or gave them over a different area than the top one
 * (a frame painted at another size), since a pixel it would have named cannot be told from one
 * where nothing was hit. A page run's tiled frame is brought up to date first, as a page canvas's is
 * ({@link idFramesReadable}), before any canvas is read: `null` when it cannot be.
 */
export async function readStackIds(
  surfaces: () => readonly StackSurface[],
  frames: PageFrames,
  rect: Rect,
  options: CanvasIdReadOptions | undefined,
  loop: Pick<FrameLoop, 'paintNow' | 'contentPending'>,
): Promise<IdBuffer | null> {
  if (!idFramesReadable(frames.values(), loop)) return null;
  return readAlignedStack(surfaces, loop.paintNow, () => readIdsFromSurfaces(surfaces(), frames, rect, options));
}

async function readIdsFromSurfaces(
  surfaces: readonly StackSurface[], frames: PageFrames, rect: Rect, options?: CanvasIdReadOptions,
): Promise<IdBuffer | null> {
  const reads = surfaces.map((s, i): IdBuffer | Promise<IdBuffer | null> | null => {
    if (s.by === 'worker') return s.client ? s.client.readIds(rect, options) : null;
    const last = frames.get(i);
    if (!last || last.renderer.isContextLost()) return null;
    return last.renderer.renderIds(last.commands(), viewToMat3(last.view), paintedIdOptions(rect, options));
  });
  const buffers = await Promise.all(reads);
  if (buffers.length === 0 || buffers.some((b) => b === null)) return null;
  const top = buffers.at(-1)!;
  const data = top.data.slice();
  for (let b = buffers.length - 2; b >= 0; b--) {
    const under = buffers[b]!;
    if (under.x !== top.x || under.y !== top.y || under.width !== top.width || under.height !== top.height) return null;
    for (let i = 0; i < data.length; i++) if (data[i] === 0) data[i] = under.data[i]!;
  }
  return { ...top, data };
}

/** The document's color at `point`, `#rrggbb`: each worker canvas's own answer, laid over the ones under it. The page's
 *  canvases hold no scene layer. `null` where nothing is drawn, or when a worker gives no answer. */
export async function sampleStack(
  surfaces: readonly StackSurface[], point: { x: number; y: number },
): Promise<string | null> {
  const answers = await Promise.all(surfaces.flatMap((s) =>
    (s.by === 'worker' ? [s.client?.sampleColor(point) ?? Promise.resolve(null)] : [])));
  const colors = answers.filter((c) => c !== null);
  return colors.length < answers.length ? null : opaqueHexOfBytes(composeSamples(colors));
}

/** A copy of `canvas` as it shows now, drawn synchronously, for a snapshot composed later: `null` with no canvas or no
 *  2D context to copy it into. A canvas with no pixels stands for itself. */
function copyNow(canvas: HTMLCanvasElement | null): OffscreenCanvas | HTMLCanvasElement | null {
  if (!canvas || canvas.width === 0 || canvas.height === 0) return canvas;
  const copy = new OffscreenCanvas(canvas.width, canvas.height);
  const c = copy.getContext('2d');
  if (!c) return null;
  c.drawImage(canvas, 0, 0);
  return copy;
}

type SnapshotLayer = ImageBitmap | OffscreenCanvas | HTMLCanvasElement;

/** Let go of what a snapshot layer holds: a worker's bitmap is closed, and a copy of a page canvas emptied. */
function release(layer: SnapshotLayer | null): void {
  if (!layer) return;
  if ('close' in layer) layer.close();
  else if (typeof OffscreenCanvas !== 'undefined' && layer instanceof OffscreenCanvas) layer.width = layer.height = 0;
}

/** Every canvas of the stack composed bottom first, as the page shows it at the call. `null` when any canvas
 *  gives no answer, as for {@link readStackIds}: an image missing one would look whole. Each page canvas is copied
 *  before any worker answers. The caller aligns the stack first if a page paint owes a worker frame. */
export async function snapshotStack(
  surfaces: readonly StackSurface[], width: number, height: number,
): Promise<ImageBitmap | null> {
  const pages = surfaces.map((s) => (s.by === 'page' ? copyNow(s.canvas) : null));
  // Every request settles before anything is read, so a bitmap that lands beside a failed request is still closed.
  const settled = await Promise.allSettled(surfaces.map(async (s, i): Promise<SnapshotLayer | null> =>
    s.by === 'worker' ? ((await s.client?.snapshot()) ?? null) : pages[i] ?? null));
  const layers: (SnapshotLayer | null)[] = settled.map((r, i) => (r.status === 'fulfilled' ? r.value : pages[i] ?? null));
  try {
    const failure = settled.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    if (failure) throw failure.reason;
    if (layers.some((l) => l === null)) return null;
    const sized = layers.find((l) => l !== null && l.width > 0);
    if (!sized) return null;
    const out = new OffscreenCanvas(sized.width || width, sized.height || height);
    const c = out.getContext('2d');
    if (!c) return null;
    for (const l of layers) if (l && l.width > 0) c.drawImage(l, 0, 0, out.width, out.height);
    return out.transferToImageBitmap();
  } finally {
    for (const l of layers) release(l);
  }
}
