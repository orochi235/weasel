import { createContext, type RefObject } from 'react';
import type { ViewTransform2D } from '../instrument/types';
import type { CanvasLayerDescriptor } from './useLayerScheduler';
import type { WorldFrame, WorldSpec } from './worldSpec';

/** The stack's own drawing surface, for an overlay that has to re-draw it at
 *  another camera or read back what it presented — a loupe. */
export interface CanvasStackSurface {
  /** The element the layers are stacked in, and the one pan/zoom listens on. */
  element: RefObject<HTMLElement | null>;
  /** Its measured CSS size, and the ratio the backing stores are scaled by. */
  size: { width: number; height: number; dpr: number };
  /** The presented `<canvas>` per layer id. */
  canvases: RefObject<Map<string, HTMLCanvasElement>>;
  /** The layers as the stack is drawing them, bottom first. */
  layers: readonly CanvasLayerDescriptor[];
  /** The coordinate system the stack was given, which `frame` resolves at
   *  its size — for a re-draw at another size. */
  worldSpec?: WorldSpec;
  /** The frames after each of which the stack repaints its `timed` layers, for a re-draw that keeps up with them. */
  ticks?: (fn: () => void) => () => void;
  /** Subscribes to every frame the stack painted a layer in, timed or not; the same function for the stack's life. */
  paints?: (fn: () => void) => () => void;
}

/** What a canvas stack publishes to its children: the view, and the resolved
 *  coordinate system it is read in, so DOM overlays can place themselves in the
 *  same coordinates the layers draw in. */
export interface CanvasStackContextValue {
  view: ViewTransform2D;
  frame: WorldFrame;
  /** Absent from a context assembled by hand, which has no stack behind it. */
  surface?: CanvasStackSurface;
  /** The touch the stack's camera leaves to the browser, as its layers carry it in `data-lk-touch`: for an overlay
   *  child that takes the pointer over the layers and must not let the browser take the camera's gestures. */
  touch?: 'none' | 'pinch' | 'scroll' | 'auto';
}

/** Context carrying the surrounding canvas stack's view and world frame. */
export const CanvasStackContext = createContext<CanvasStackContextValue | null>(null);
