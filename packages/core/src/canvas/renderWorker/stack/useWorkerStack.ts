/**
 * `<Canvas>`'s worker mode: the stack of canvases its layers are cut into, the workers and
 * renderers behind them, and the frame, id read and snapshot that cross all of them.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import type { TimedWorkerRun } from '../../../debug/frameStats';
import type { IdBuffer, WeaselRenderer } from '@weasel-js/renderer';
import type { RenderLayer } from '../../../core/layers/render';
import type { View } from '../../../core/viewport/view';
import type { FrameLoop } from '../../frame/useFrameLoop';
import type { CanvasIdReadOptions } from '../../extension/canvasExtension';
import { leaseCanvasRenderer, type CanvasRendererLease } from '../../backend/canvasRenderer';
import { layerRuns, runsKey, type LayerRun } from './layerRuns';
import { holdRenderWorker, type AnyRenderWorker } from '../page/liveClients';
import { createStatusRelay } from '../page/statusRelay';
import { createLodSkipsJoiner } from '../../lod/lodSkips';
import type { WorkerAnimationHandle, WorkerAnimator } from '../animations/workerAnimator';
import { oneStamp } from '../animations/animationStamp';
import {
  paintPageRun, paintWorkerRun, readAlignedStack, readStackIds, sampleStack, snapshotStack,
  type CanvasWorkerSurface, type StackFrame, type StackMemory, type StackSurface,
} from './workerStack';
import type { WorkerCanvasHandle } from './WorkerSceneView';
import type { Rect } from '@weasel-js/geom';

export interface WorkerStack {
  runs: readonly LayerRun[];
  /** How many times the stack restarted: part of each worker canvas's key, so a restart mounts new ones. */
  generation: number;
  /** React's ref callback for the canvas of run `index`, below the top one. */
  canvasRef(index: number): (el: HTMLCanvasElement | null) => void;
  paint(frame: StackFrame, top: WeaselRenderer): void;
  readIds(rect: Rect, options?: CanvasIdReadOptions): Promise<IdBuffer | null>;
  handle: WorkerCanvasHandle;
  /** The page's frames are back after time nobody saw. */
  resumed(): void;
}

/** The ids in draw order the stack is cut from: `order` where given, as `paintedLayers` reads it. */
function orderedIds(layers: readonly RenderLayer<unknown>[], order: readonly string[] | undefined): string[] {
  const ids = layers.map((l) => l.id);
  if (!order) return ids;
  const known = new Set(ids);
  return [...new Set(order)].filter((id) => known.has(id));
}

/** Every worker's animator as one: a call goes to each worker, which paints the layers it holds, made at one time
 *  for all of them, so a run starts at one position on every canvas whichever frame carries it. */
function fanOut(clients: () => readonly AnyRenderWorker[]): WorkerAnimator {
  let next = 0;
  const each = (fn: (a: WorkerAnimator) => void) => oneStamp(() => { for (const c of clients()) fn(c.animator); });
  return {
    play(key, params) {
      const handles: WorkerAnimationHandle[] = oneStamp(() => clients().map((c) => c.animator.play(key, params)));
      const all = (fn: (h: WorkerAnimationHandle) => void) => () => oneStamp(() => { for (const h of handles) fn(h); });
      return {
        id: ++next,
        cancel: all((h) => h.cancel()), pause: all((h) => h.pause()), resume: all((h) => h.resume()),
        setTimeScale: (scale) => oneStamp(() => { for (const h of handles) h.setTimeScale(scale); }),
      };
    },
    cancelKey: (key) => each((a) => a.cancelKey(key)),
    pauseKey: (key) => each((a) => a.pauseKey(key)),
    resumeKey: (key) => each((a) => a.resumeKey(key)),
    cancelAll: () => each((a) => a.cancelAll()),
    pause: () => each((a) => a.pause()),
    resume: () => each((a) => a.resume()),
    setTimeScale: (scale) => each((a) => a.setTimeScale(scale)),
  };
}

type Held = { release: () => void; off: () => void };

/** Hold a worker for every worker run with a canvas, each followed by `relay` and recorded in
 *  `clients`. `spent` when a canvas can take no worker, and the holds stop there. A hold that
 *  throws lets go of those already taken first. */
function holdRuns(
  runs: readonly LayerRun[], canvases: ReadonlyMap<number, HTMLCanvasElement>, surface: CanvasWorkerSurface,
  at: { viewRef: { readonly current: View }; dims: () => { width: number; height: number }; requestRedraw: () => void;
    relay: ReturnType<typeof createStatusRelay>; clients: Map<number, AnyRenderWorker> },
): { held: Held[]; spent: boolean } {
  const held: Held[] = [];
  const options = surface.timeout === undefined ? undefined : { timeout: surface.timeout };
  try {
    for (const [i, run] of runs.entries()) {
      const canvas = run.by === 'worker' ? canvases.get(i) : undefined;
      if (!canvas) continue;
      const hold = holdRenderWorker(canvas, surface.start, { ...surface.inputs(), view: at.viewRef.current, ...at.dims() }, options);
      if (!hold) return { held, spent: true };
      at.clients.set(i, hold.client);
      const offDue = hold.client.subscribe(at.requestRedraw);
      const offStatus = at.relay.follow(hold.client);
      held.push({ release: hold.release, off: () => { offDue(); offStatus(); } });
    }
  } catch (e) {
    for (const h of held) { h.off(); h.release(); }
    at.clients.clear();
    throw e;
  }
  return { held, spent: false };
}

export function useWorkerStack(
  surface: CanvasWorkerSurface | undefined,
  layers: readonly RenderLayer<unknown>[],
  order: readonly string[] | undefined,
  top: { canvas: { readonly current: HTMLCanvasElement | null }; lease: CanvasRendererLease },
  frame: {
    viewRef: { readonly current: View }; dims: () => { width: number; height: number }; requestRedraw: () => void;
  } & Pick<FrameLoop, 'paintNow' | 'contentPending'>,
): WorkerStack | null {
  const paints = surface?.paints;
  const runs = useMemo(
    () => (paints ? layerRuns(orderedIds(layers, order), paints) : []),
    [layers, order, paints],
  );
  const key = runsKey(runs);
  const canvases = useRef(new Map<number, HTMLCanvasElement>());
  const leases = useRef(new Map<number, CanvasRendererLease>());
  const restoredOff = useRef(new Map<number, () => void>());
  const joinLodSkips = useMemo(() => createLodSkipsJoiner(), []);
  const clients = useRef(new Map<number, AnyRenderWorker>());
  const memory = useRef<StackMemory>({ frames: new Map(), warnedGroups: new Set() });
  const surfaceRef = useLatest(surface);
  const runsRef = useLatest(runs);
  const frameRef = useLatest(frame);
  const [generation, setGeneration] = useState(0);
  const [relay] = useState(() => createStatusRelay(
    () => [...clients.current.values()], () => runsRef.current.some((r) => r.by === 'worker'),
  ));

  useLayoutEffect(() => {
    const current = surfaceRef.current;
    if (!current) return;
    const { requestRedraw } = frameRef.current;
    const { held, spent } = holdRuns(runsRef.current, canvases.current, current, { ...frameRef.current, relay, clients: clients.current });
    if (spent) {
      // A canvas the stack kept went with its worker; new ones take every run.
      for (const h of held) { h.off(); h.release(); }
      clients.current.clear();
      setGeneration((g) => g + 1);
      return;
    }
    relay.changed();
    requestRedraw();
    const clientMap = clients.current, leaseMap = leases.current, frameMap = memory.current.frames, offMap = restoredOff.current;
    return () => {
      for (const h of held) { h.off(); h.release(); }
      clientMap.clear();
      relay.changed();
      for (const off of offMap.values()) off();
      offMap.clear();
      for (const lease of leaseMap.values()) lease.release();
      leaseMap.clear();
      frameMap.clear();
    };
  }, [key, generation, surfaceRef, runsRef, frameRef, relay]);

  const stack = useMemo<WorkerStack>(() => {
    const surfaces = (): StackSurface[] => runsRef.current.map((run, i, all) => {
      if (run.by === 'worker') return { by: 'worker', run, client: clients.current.get(i) ?? null };
      const last = i === all.length - 1;
      return { by: 'page', run, canvas: last ? top.canvas.current : canvases.current.get(i) ?? null, lease: last ? top.lease : null };
    });
    return {
      runs: [],
      generation: 0,
      canvasRef: (index) => (el) => {
        if (el) canvases.current.set(index, el);
        else canvases.current.delete(index);
      },
      paint(f, topRenderer) {
        const all = runsRef.current;
        const paintPage = (renderer: WeaselRenderer, run: LayerRun, i: number) => {
          if (paintPageRun(renderer, run, i, f, memory.current)) frameRef.current.requestRedraw();
        };
        all.forEach((run, i) => {
          if (run.by === 'worker') {
            const client = clients.current.get(i);
            const timed: TimedWorkerRun | undefined = f.timed && { worker: run.ids.join(', ') };
            if (timed) f.timed!.push(timed);
            if (client) paintWorkerRun(client, run, f, timed);
            return;
          }
          if (i === all.length - 1) return paintPage(topRenderer, run, i);
          const canvas = canvases.current.get(i);
          if (!canvas) return;
          let lease = leases.current.get(i);
          if (!lease) {
            leases.current.set(i, lease = leaseCanvasRenderer());
            // A context restored on a middle canvas needs a frame nothing else asks for.
            restoredOff.current.set(i, lease.subscribeRestored(() => frameRef.current.requestRedraw()));
          }
          const renderer = lease.bind(canvas, f.dims, f.options);
          if (renderer) paintPage(renderer, run, i);
        });
      },
      // One time for the whole stack.
      resumed: () => oneStamp(() => { for (const c of clients.current.values()) c.resumed(); }),
      readIds: (rect, options) => readStackIds(surfaces, memory.current.frames, rect, options, frameRef.current),
      handle: {
        animator: fanOut(() => [...clients.current.values()]),
        snapshot: () => readAlignedStack(surfaces, frameRef.current.paintNow, () => {
          const { width, height } = frameRef.current.dims();
          return snapshotStack(surfaces(), width, height);
        }),
        colorAt: (point) => sampleStack(surfaces(), point),
        lodSkips: () => joinLodSkips([...clients.current.values()].map((c) => c.lodSkips?.() ?? null)),
        get status() { return relay.status(); },
        subscribeStatus: relay.subscribe,
        restart: () => setGeneration((g) => g + 1),
      },
    };
  }, [runsRef, top.canvas, top.lease, frameRef, relay, joinLodSkips]);
  const present = surface !== undefined;
  return useMemo(() => (present ? { ...stack, runs, generation } : null), [present, stack, runs, generation]);
}

/** {@link useWorkerStack}, and the two halves `<Canvas>` hands on: what the paint cuts its frame
 *  across, and what the handle reads ids and the worker through. */
export function useCanvasWorker(
  surface: CanvasWorkerSurface | undefined,
  layers: readonly RenderLayer<unknown>[],
  order: readonly string[] | undefined,
  at: {
    top: { canvas: { readonly current: HTMLCanvasElement | null }; lease: CanvasRendererLease };
    viewRef: { readonly current: View };
    dims: () => { width: number; height: number };
    requestRedraw: () => void;
    subscribeResume: (fn: () => void) => () => void;
  } & Pick<FrameLoop, 'paintNow' | 'contentPending'>,
) {
  const { top, subscribeResume, ...frame } = at;
  const stack = useWorkerStack(surface, layers, order, top, frame);
  const stackRef = useLatest(stack && surface ? { paint: stack.paint, paints: surface.paints, inputs: surface.inputs } : null);
  useEffect(() => (stack ? subscribeResume(stack.resumed) : undefined), [stack, subscribeResume]);
  const handleWorker = useMemo(() => (stack ? { readIds: stack.readIds, handle: stack.handle } : null), [stack]);
  return { stack, stackRef, handleWorker };
}
