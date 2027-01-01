/**
 * `<SceneCanvas worker>`'s half of the worker stack: which layers the worker paints, and what
 * its frames read of the scene canvas — the scene, `alphaFor`, the scene slot's `cull` and `lod`,
 * the clock.
 */
import { useImperativeHandle, useLayoutEffect, useMemo, type Ref } from 'react';
import type { SelectionApi } from '@weasel-js/routing';
import { useLatest } from '@weasel-js/react';
import type { Scene } from 'core/scene/types';
import { isCustomEntry } from '../layers/layerSlots';
import { isSceneLayer } from '../renderWorker/stack/layerRuns';
import type { CanvasWorkerSurface } from '../renderWorker/stack/workerStack';
import type { FollowedClock } from '../renderWorker/page/startSceneRenderWorker';
import type { LodOptions } from '../lod/lodWalk';
import type { TileBudgetOptions, WorkerTileOptions } from 'core/layers/tiles';

/** What a worker frame reads of the scene canvas now. A node an in-flight gesture is ghosting
 *  paints at alpha 0, since the page paints its ghost. */
export function workerInputs(args: {
  scene: Scene<unknown, string, unknown>;
  alphaFor: ((id: string) => number) | undefined;
  sceneSlot: unknown;
  clock: FollowedClock | undefined;
  previewIds: () => Iterable<string> | null;
  selection?: SelectionApi;
  /** `<SceneCanvas tiles>`, laid over the slot's own, and `tileBudget`. */
  tiles?: Readonly<Record<string, WorkerTileOptions | undefined>> | undefined;
  tileBudget?: TileBudgetOptions | undefined;
}): ReturnType<CanvasWorkerSurface['inputs']> {
  const { scene, alphaFor, sceneSlot, clock, previewIds, tiles, tileBudget } = args;
  const hidden = new Set(previewIds() ?? []);
  const slot = sceneSlot as { cull?: boolean; lod?: LodOptions; tiles?: Readonly<Record<string, WorkerTileOptions>> } | undefined;
  const cull = slot?.cull;
  return {
    scene,
    ...(args.selection ? { selected: args.selection.get() } : {}),
    alphaFor: hidden.size > 0 || alphaFor ? (id: string) => (hidden.has(id) ? 0 : (alphaFor?.(id) ?? 1)) : undefined,
    // What a color sample reads a hidden node at: the frame that hid it says so, so a sample between a drop and the
    // next frame still finds it.
    ghosts: [...hidden].map((id) => [id, alphaFor?.(id) ?? 1] as const),
    // Always present: the worker client keeps a field an update leaves out.
    cull: cull === true,
    lod: slot?.lod,
    tiles: slot?.tiles || tiles ? { ...slot?.tiles, ...tiles } : undefined,
    tileBudget,
    clock,
  };
}

/** What a render worker chooses rungs by, which the page's picks choose by too. */
export interface WorkerLod { options: LodOptions | undefined; dpr: number | undefined }

/** The props of `<SceneCanvas>` this reads. */
interface WorkerSurfaceProps {
  worker?: (() => Worker) | undefined;
  workerTimeout?: number | undefined;
  clock?: FollowedClock | undefined;
  alphaFor?: ((id: string) => number) | undefined;
  dpr?: number | undefined;
  tiles?: Readonly<Record<string, unknown>> | undefined;
  tileBudget?: TileBudgetOptions | undefined;
}

/**
 * @param previewIds Ids an in-flight gesture is ghosting.
 * @param sceneSlot The `scene` slot the page resolved, presets' layers and defaults included.
 * @param lodRef Filled with what the worker chooses rungs by, or null while the page paints the scene.
 */
export function useSceneWorkerSurface(
  props: WorkerSurfaceProps, scene: Scene<unknown, string, unknown>, previewIds: () => Iterable<string> | null,
  sceneSlot: unknown, lodRef?: Ref<WorkerLod>, selection?: SelectionApi,
  canvasApiRef?: { current: { requestRedraw(): void } | null },
): CanvasWorkerSurface | undefined {
  const args = { worker: props.worker, clock: props.clock, alphaFor: props.alphaFor, sceneSlot, scene, previewIds, ...(selection ? { selection } : {}), tiles: props.tiles as Readonly<Record<string, WorkerTileOptions>> | undefined, tileBudget: props.tileBudget };
  const latest = useLatest(args);
  const on = args.worker !== undefined;
  // A pre-built scene layer is the page's, and an empty slot has nothing to paint.
  const pageBuilt = args.sceneSlot === null || isCustomEntry(args.sceneSlot);
  const timeout = props.workerTimeout;
  const painting = on && !pageBuilt, { dpr } = props;
  const options = (args.sceneSlot as { lod?: LodOptions } | null | undefined)?.lod;
  useImperativeHandle(lodRef, () => (painting ? { options, dpr } : null) as WorkerLod, [painting, options, dpr]);
  const surface = useMemo<CanvasWorkerSurface | undefined>(() => (painting ? {
    start: () => latest.current.worker!(),
    paints: (id) => isSceneLayer(id, latest.current.scene.layers),
    inputs: () => workerInputs(latest.current),
    ...(timeout !== undefined ? { timeout } : {}),
  } : undefined), [painting, latest, timeout]);
  const selected = selection?.current;
  useLayoutEffect(() => {
    if (surface) canvasApiRef?.current?.requestRedraw();
  }, [surface, canvasApiRef, selected]);
  return surface;
}
