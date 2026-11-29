/** The canvases a renderer was refused on, so a redraw does not rebuild and fail again, and each reason is reported once. */
import type { CanvasBackend } from './canvasBackend';

/** The backends each canvas was refused for. Asking for another one tries again. */
const REFUSED: WeakMap<HTMLCanvasElement, Set<CanvasBackend>> = new WeakMap();
/** Canvases a tile was refused on. */
const TILE_REFUSED: WeakSet<HTMLCanvasElement> = new WeakSet();

/** Refuse `canvas` for `asked` from now on, and warn why. */
export function refuse(canvas: HTMLCanvasElement, asked: CanvasBackend, reason: unknown): void {
  let set = REFUSED.get(canvas);
  if (!set) REFUSED.set(canvas, set = new Set());
  set.add(asked);
  console.warn('weasel: this canvas cannot be painted:', reason);
}

/** Whether `canvas` was refused when it asked for `asked`. */
export function isRefused(canvas: HTMLCanvasElement, asked: CanvasBackend): boolean {
  return REFUSED.get(canvas)?.has(asked) === true;
}

/** Refuse a tile of `canvas`, warning the first time. */
export function refuseTile(canvas: HTMLCanvasElement, reason: string): void {
  if (TILE_REFUSED.has(canvas)) return;
  TILE_REFUSED.add(canvas);
  console.warn('weasel: this canvas cannot be painted as a tile:', reason);
}
