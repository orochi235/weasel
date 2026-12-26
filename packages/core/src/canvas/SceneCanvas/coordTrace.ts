import { contentBoxOf, drawnRectOf, type TraceRing } from '@weasel-js/routing';
import type { View } from 'core/viewport/view';

/** One `clientToWorld` call, so a cursor position can be reconciled with the
 *  world point it became. A canvas keeps these once an inspector asks for
 *  them (`CanvasInspection.coords`). */
export interface CoordTraceEntry {
  ts: number;
  clientX: number;
  clientY: number;
  rect: { left: number; top: number; width: number; height: number } | null;
  view: { x: number; y: number; scaleX: number; scaleY: number } | null;
  world: { x: number; y: number };
  /** True when the canvas or the view was not available; `world` is then identity, or the view's
   *  conversion when only the canvas element was missing. */
  fallback: boolean;
}

/** Record one conversion against the rect and view it was made under. A null
 *  `canvas` or a missing `view` records the identity fallback. */
export function traceConversion(
  ring: TraceRing<CoordTraceEntry>,
  clientX: number,
  clientY: number,
  canvas: HTMLElement | null,
  view: View | null | undefined,
  world: { x: number; y: number },
): void {
  if (!ring.recording()) return;
  if (!canvas || !view) {
    ring.push({ ts: Date.now(), clientX, clientY, rect: null, view: null, world, fallback: true });
    return;
  }
  // The box the conversion measured, in client px.
  const box = contentBoxOf(canvas);
  ring.push({
    ts: Date.now(), clientX, clientY,
    rect: drawnRectOf(box),
    view: { x: view.x, y: view.y, scaleX: view.scale.x, scaleY: view.scale.y },
    world, fallback: false,
  });
}
