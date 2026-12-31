import { useLatest, useVisibleRaf } from '@weasel-js/react';
import { type RefObject, useEffect, useRef } from 'react';
import type { ViewTransform2D } from '../instrument/types';
import { DEFAULT_FRAME, type WorldFrame } from './worldSpec';

/** One layer of a canvas stack: its id, whether it is currently shown, and how
 *  it paints itself. */
export interface CanvasLayerDescriptor {
  id: string;
  visible: boolean;
  /** Repaint on every `ticks` frame, not only when `render` or the view change. */
  timed?: boolean;
  render: (ctx: CanvasRenderingContext2D, view: ViewTransform2D, frame: WorldFrame) => void;
}

/** The layers labkit adds to an instrument's stack itself, such as the drop ring. Marked where each is made, since a
 *  layer's id is the instrument's to choose and says nothing about who owns it. */
const labkitLayers = new WeakSet<CanvasLayerDescriptor>();

/** Marks `layer` as one labkit added, not the instrument's. */
export function markLabkitLayer<T extends CanvasLayerDescriptor>(layer: T): T {
  labkitLayers.add(layer);
  return layer;
}

/** Whether labkit added `layer` itself (`markLabkitLayer`), rather than the instrument declaring it. */
export const isLabkitLayer = (layer: CanvasLayerDescriptor): boolean => labkitLayers.has(layer);

interface SchedulerOptions {
  layers: CanvasLayerDescriptor[];
  view: ViewTransform2D;
  /** The instrument's coordinate system, resolved against `size`. */
  frame?: WorldFrame;
  canvasRefs: RefObject<Map<string, HTMLCanvasElement>>;
  size: { width: number; height: number; dpr: number };
  /** The element the stack occupies. Given one, the scheduler also stops while
   *  the stack sits outside the viewport. */
  host?: RefObject<Element | null>;
  /** Subscribes to frames — a trial clock's — after each of which every timed
   *  layer repaints. Returns the unsubscribe. */
  ticks?: (fn: () => void) => () => void;
  /** Called after each frame that painted at least one layer. */
  onPaint?: () => void;
}

/** Drop every state `ctx` holds, saved states and clip included. A layer that throws may leave saves of its own, or a
 *  clip, that no restore of the scheduler's pops. */
function resetContext(ctx: CanvasRenderingContext2D): void {
  if (typeof ctx.reset === 'function') ctx.reset();
  else {
    const canvas: HTMLCanvasElement | undefined = ctx.canvas;
    // Reassigning the width resets the context, the clip and the state stack with it, as `reset` does. Guarded: this
    // runs in a catch, and a throw from it would cost the layers after it their frame.
    // biome-ignore lint/correctness/noSelfAssign: the assignment is the reset
    if (canvas) canvas.width = canvas.width;
  }
}

/** Logs what a layer's `render` threw. */
export function reportLayerError(layer: CanvasLayerDescriptor, err: unknown): void {
  console.error(`[labkit] canvas layer ${JSON.stringify(layer.id)} threw`, err);
}

/** Paints one layer on a cleared canvas, at `size.dpr` backing px per layout px (per axis where the two differ). What
 *  its `render` throws goes to `onError` (logged by default), and its context is reset, so one failing layer costs the
 *  others neither their frame nor a clean context, and costs its own canvas no later frame. False when it threw. */
export function paintLayer(
  ctx: CanvasRenderingContext2D,
  layer: CanvasLayerDescriptor,
  view: ViewTransform2D,
  frame: WorldFrame,
  size: { width: number; height: number; dpr: number | { x: number; y: number } },
  onError: (layer: CanvasLayerDescriptor, err: unknown) => void = reportLayerError,
): boolean {
  const k = typeof size.dpr === 'number' ? { x: size.dpr, y: size.dpr } : size.dpr;
  ctx.save();
  try {
    // The whole backing store, in its own pixels: it is rounded up from the layout size times the density, so a clear
    // in layout px under the density would leave its last row and column.
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.setTransform(k.x, 0, 0, k.y, 0, 0);
    // Neither clearRect nor restore drops the current path, which a stroke would draw again.
    ctx.beginPath();
    layer.render(ctx, view, frame);
  } catch (err) {
    onError(layer, err);
    resetContext(ctx);
    return false;
  }
  ctx.restore();
  return true;
}

export function useLayerScheduler({
  layers,
  view,
  frame = DEFAULT_FRAME,
  canvasRefs,
  size,
  host,
  ticks,
  onPaint,
}: SchedulerOptions): void {
  const dirty = useRef<Set<string>>(new Set());
  const lastRef = useRef<Map<string, Pick<CanvasLayerDescriptor, 'render' | 'visible'>>>(new Map());

  // Only a layer whose own paint could differ is dirtied: a new array replacing one descriptor leaves the rest.
  useEffect(() => {
    for (const layer of layers) {
      const prev = lastRef.current.get(layer.id);
      if (!prev || prev.render !== layer.render || (layer.visible && !prev.visible)) {
        dirty.current.add(layer.id);
      }
      lastRef.current.set(layer.id, { render: layer.render, visible: layer.visible });
    }
    const ids = new Set(layers.map((l) => l.id));
    for (const id of [...lastRef.current.keys()]) if (!ids.has(id)) lastRef.current.delete(id);
    for (const id of [...dirty.current]) if (!ids.has(id)) dirty.current.delete(id);
  }, [layers]);

  // The layers as they are, not a trigger: a new layers array dirties only what the effect above finds changed.
  const latestLayers = useLatest(layers);
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-mark dirty when view or size changes
  useEffect(() => {
    for (const layer of latestLayers.current) dirty.current.add(layer.id);
  }, [view, frame, size, latestLayers]);

  // Painting only what is dirty is not the same as doing nothing: a hidden tab
  // still commits React updates, and the effect above marks every layer dirty
  // on any view or size change. The gate is what actually stops the work.
  const frameLoop = useVisibleRaf(
    () => {
      if (dirty.current.size === 0) return;
      const map = canvasRefs.current;
      if (!map) {
        dirty.current.clear();
        return;
      }
      let painted = false;
      for (const layer of layers) {
        if (!dirty.current.has(layer.id)) continue;
        if (!layer.visible) continue;
        const canvas = map.get(layer.id);
        if (!canvas) continue;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        paintLayer(ctx, layer, view, frame, size);
        painted = true;
      }
      dirty.current.clear();
      if (painted) onPaint?.();
    },
    { target: host },
  );

  useEffect(() => {
    if (dirty.current.size > 0) frameLoop.request();
  });

  useEffect(() => {
    if (!ticks || !layers.some((l) => l.timed)) return;
    return ticks(() => {
      for (const layer of layers) if (layer.timed) dirty.current.add(layer.id);
      frameLoop.request();
    });
  }, [ticks, layers, frameLoop]);
}
