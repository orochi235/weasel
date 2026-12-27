// Checked by the typecheck, never run: a drag's context and overlay are read, and only a rectangle's setters move it.
import type {
  DragGestureEndCtx, DragRadialController, DragRadialEndCtx, DragRectController, DragRectEndCtx,
} from '@weasel-js/core';

interface Trace { points: number[] }

export function gestureReads(ctx: DragGestureEndCtx<Trace>): void {
  // @ts-expect-error the press point belongs to the gesture
  ctx.start = ctx.current;
  // @ts-expect-error nor can it be edited in place
  ctx.current.worldX = 1;
  // @ts-expect-error the modifiers are the input's
  ctx.modifiers.shift = true;
  // @ts-expect-error the phase is the gesture's
  ctx.phase = 'active';
  // @ts-expect-error the threshold flag is the gesture's
  ctx.wasSubThreshold = false;
  // @ts-expect-error the scratch is replaced by no callback
  ctx.scratch = { points: [] };
  ctx.scratch.points.push(1);
}

export function rectReads(ctx: DragRectEndCtx<Trace>, controller: DragRectController): void {
  // @ts-expect-error setStart moves the start
  ctx.start = { x: 0, y: 0 };
  // @ts-expect-error setCurrent moves the current corner
  ctx.current.x = 1;
  // @ts-expect-error the bounds follow the corners
  ctx.bounds.width = 1;
  // @ts-expect-error the modifiers are the input's
  ctx.modifiers = { ...ctx.modifiers };
  // @ts-expect-error the scratch is replaced by no callback
  ctx.scratch = { points: [] };
  ctx.scratch.points = [];
  ctx.setCurrent({ ...ctx.current, x: 1 });
  // @ts-expect-error the overlay is published, not written
  controller.overlay = null;
  // @ts-expect-error nor are its points
  controller.overlay!.start.x = 1;
}

export function radialReads(ctx: DragRadialEndCtx<Trace>, controller: DragRadialController): void {
  // @ts-expect-error a radial context is a snapshot
  ctx.center.x = 1;
  // @ts-expect-error a radial context is a snapshot
  ctx.radius = 1;
  // @ts-expect-error a radial context is a snapshot
  ctx.isSubThreshold = true;
  // @ts-expect-error a radial context is a snapshot
  ctx.modifiers.alt = true;
  // @ts-expect-error the scratch is replaced by no callback
  ctx.scratch = { points: [] };
  ctx.scratch.points.push(1);
  // @ts-expect-error the overlay is published, not written
  controller.overlay!.rotation = 1;
}
