import { useCallback, useMemo, useRef, useState } from 'react';
import { rectBetween, type Rect } from '@weasel-js/geom';
import { useLatest } from '@weasel-js/react';
import { useDragGesture } from '../dragGesture';
import { newDragScratch, type DragHookArgs, type DragScratchInit } from '../shared/dragScratch';
import type { ModifierState } from '../types';
import type { WorldPoint } from '@weasel-js/routing';
import { dlog } from '../../../debug/flag';

/** A point in world coordinates. */
export type DragRectPoint = WorldPoint;
/** The axis-aligned box between the drag's two corners, always with
 *  non-negative extents regardless of drag direction. */
export type DragRectBounds = Rect;

/** Live state of a rectangle drag, handed to each lifecycle callback. Either
 *  corner can be moved mid-gesture, which is how a tool re-anchors a drag
 *  without restarting it. */
export interface DragRectCtx<TScratch = unknown> {
  readonly start: Readonly<DragRectPoint>;
  readonly current: Readonly<DragRectPoint>;
  readonly bounds: Readonly<DragRectBounds>;
  readonly modifiers: Readonly<ModifierState>;
  /** The consumer's own per-gesture value. The reference is fixed; its contents are the consumer's to change. */
  readonly scratch: TScratch;
  /** Override the start point mid-gesture. Recomputes bounds and updates the
   *  live overlay so the next move (and the end ctx) reflect the new value. */
  setStart(p: Readonly<DragRectPoint>): void;
  /** Override the current point mid-gesture (between start and end). */
  setCurrent(p: Readonly<DragRectPoint>): void;
}

/** The context handed to `onEnd`, adding whether the final box is too small
 *  to be meaningful. */
export interface DragRectEndCtx<TScratch = unknown> extends DragRectCtx<TScratch> {
  /** True if the bounds are at or below `minBounds` on either axis, read
   *  after any `setStart`/`setCurrent` from `onEnd`. Present-tense state check — distinct from the base's retrospective
   *  `wasSubThreshold`. Computed by this wrapper, not by `useDragGesture`. */
  readonly isSubThreshold: boolean;
}

/** Options for `useDragRect`. */
export type UseDragRectOptions<TScratch = unknown> = DragScratchInit<TScratch> & {
  minBounds?: { width: number; height: number };
  onStart?: (ctx: DragRectCtx<TScratch>) => void;
  onMove?: (ctx: DragRectCtx<TScratch>) => void;
  onEnd?: (ctx: DragRectEndCtx<TScratch>) => boolean | void;
  onCancel?: (ctx: DragRectCtx<TScratch>) => void;
  onGestureStart?: () => void;
  onGestureEnd?: (committed: boolean) => void;
};

/** Drives a rectangle drag and publishes the live box for overlay drawing. */
export interface DragRectController {
  start(worldX: number, worldY: number, modifiers: ModifierState): void;
  move(worldX: number, worldY: number, modifiers: ModifierState): boolean;
  end(): void;
  cancel(): void;
  readonly overlay: {
    readonly start: Readonly<DragRectPoint>;
    readonly current: Readonly<DragRectPoint>;
    readonly bounds: Readonly<DragRectBounds>;
  } | null;
  readonly isActive: boolean;
}

function boundsFrom(start: DragRectPoint, current: DragRectPoint): DragRectBounds {
  return rectBetween(start.x, start.y, current.x, current.y);
}

interface DragRectScratch<TConsumer> {
  start: DragRectPoint;
  current: DragRectPoint;
  modifiers: ModifierState;
  consumer: TConsumer;
}

function rectCtx<T>(s: DragRectScratch<T>, onCorner: () => void): DragRectCtx<T> {
  return {
    get start() { return { ...s.start }; },
    get current() { return { ...s.current }; },
    get bounds() { return boundsFrom(s.start, s.current); },
    get modifiers() { return s.modifiers; },
    get scratch() { return s.consumer; },
    setStart(p) { s.start = { ...p }; onCorner(); },
    setCurrent(p) { s.current = { ...p }; onCorner(); },
  };
}

/**
 * The gesture "the user drew a rectangle": press, drag, release, with the
 * resulting box reported live and at commit.
 *
 * It is a spatial input primitive, not an insert mechanism — what the box
 * means is entirely up to whoever consumes it. Marquee selection, cropping and
 * shape insertion all sit on top of the same gesture.
 */
export function useDragRect<TScratch = unknown>(options: UseDragRectOptions<TScratch>): DragRectController;
export function useDragRect<TScratch = unknown>(
  ...args: DragHookArgs<TScratch, UseDragRectOptions<TScratch>>
): DragRectController;
export function useDragRect<TScratch>(
  options = {} as UseDragRectOptions<TScratch>,
): DragRectController {
  const optsRef = useLatest(options);

  const [overlay, setOverlay] = useState<DragRectController['overlay']>(null);

  const pressRef = useRef<{ point: DragRectPoint; modifiers: ModifierState }>(null);
  const scratchRef = useRef<DragRectScratch<TScratch> | null>(null);

  const writeOverlay = useCallback(() => {
    const s = scratchRef.current;
    if (!s) return;
    setOverlay({
      start: { ...s.start },
      current: { ...s.current },
      bounds: boundsFrom(s.start, s.current),
    });
  }, []);

  const buildConsumerCtx = useCallback(
    (s: DragRectScratch<TScratch>): DragRectCtx<TScratch> => rectCtx(s, writeOverlay),
    [writeOverlay],
  );

  const gesture = useDragGesture<DragRectScratch<TScratch>>({
    initScratch: () => {
      const { point, modifiers } = pressRef.current!;
      const scratch: DragRectScratch<TScratch> = {
        start: point,
        current: { ...point },
        modifiers,
        consumer: newDragScratch<TScratch>(optsRef.current),
      };
      return scratch;
    },
    onStart: (ctx) => {
      scratchRef.current = ctx.scratch;
      const opts = optsRef.current;
      dlog('drag-rect', 'start', ctx.scratch.start);
      writeOverlay();
      opts.onStart?.(buildConsumerCtx(ctx.scratch));
    },
    onMove: (ctx) => {
      scratchRef.current = ctx.scratch;
      const opts = optsRef.current;
      ctx.scratch.current = { x: ctx.current.worldX, y: ctx.current.worldY };
      ctx.scratch.modifiers = ctx.modifiers;
      writeOverlay();
      opts.onMove?.(buildConsumerCtx(ctx.scratch));
    },
    onEnd: (ctx) => {
      const opts = optsRef.current;
      const min = opts.minBounds ?? { width: 0, height: 0 };
      const b = boundsFrom(ctx.scratch.start, ctx.scratch.current);
      const s = ctx.scratch;
      const below = (r: DragRectBounds) => r.width <= min.width || r.height <= min.height;
      const endCtx = Object.defineProperty(rectCtx(s, writeOverlay), 'isSubThreshold', {
        get: () => below(boundsFrom(s.start, s.current)),
        enumerable: true,
      }) as DragRectEndCtx<TScratch>;
      dlog('drag-rect', 'end', { bounds: b, isSubThreshold: below(b) });
      let r: boolean | void;
      try {
        r = opts.onEnd?.(endCtx);
      } finally {
        if (scratchRef.current === ctx.scratch) {
          scratchRef.current = null;
          setOverlay(null);
        }
      }
      return r;
    },
    onCancel: (ctx) => {
      dlog('drag-rect', 'cancel');
      try {
        optsRef.current.onCancel?.(buildConsumerCtx(ctx.scratch));
      } finally {
        if (scratchRef.current === ctx.scratch) {
          scratchRef.current = null;
          setOverlay(null);
        }
      }
    },
    onGestureStart: () => optsRef.current.onGestureStart?.(),
    onGestureEnd: (committed) => optsRef.current.onGestureEnd?.(committed),
  });

  const start = useCallback((worldX: number, worldY: number, modifiers: ModifierState) => {
    pressRef.current = { point: { x: worldX, y: worldY }, modifiers: { ...modifiers } };
    gesture.start({ worldX, worldY, clientX: worldX, clientY: worldY }, modifiers);
  }, [gesture]);

  const move = useCallback((worldX: number, worldY: number, modifiers: ModifierState): boolean => {
    return gesture.move({ worldX, worldY, clientX: worldX, clientY: worldY }, modifiers);
  }, [gesture]);

  return useMemo<DragRectController>(() => ({
    start,
    move,
    end: gesture.end,
    cancel: gesture.cancel,
    overlay,
    get isActive() { return gesture.isActive; },
  }), [start, move, gesture, overlay]);
}
