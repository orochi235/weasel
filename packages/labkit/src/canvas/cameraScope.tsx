import type { ViewApi } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import {
  InputScope,
  PointerContextProvider,
  usePointerContext,
  type Yoke,
} from '@weasel-js/routing/react';
import { createContext, type ReactNode, useContext } from 'react';
import type { WorldFrame } from './worldSpec';

/**
 * A camera, as the things that sit beside it read it: an overview, a loupe, a
 * linked cursor. Points are *frame-local* — the world with `y` multiplied by
 * `frame.yDir` — which is the space `view` works in.
 */
export interface CameraContextValue {
  /** The camera as a weasel `ViewApi`, clamped to its zoom range. */
  view: ViewApi;
  frame: WorldFrame;
  /** The element the camera's dispatcher listens on. */
  element: () => HTMLElement | null;
  /** The content's own rect, frame-local, when it has one — a `<Stage>`'s. */
  content?: Rect;
  /** The view id the camera publishes the pointer over it under, its own among every camera's. Omitted,
   *  `STAGE_VIEW_ID`. */
  viewId?: string;
}

/** The camera around the caller, or `null` outside one. */
export const CameraContext = createContext<CameraContextValue | null>(null);

/**
 * The input scope a camera routes through. Inside another camera — a loupe or
 * an overlay laid over a canvas stack — it joins that camera's scope, so its
 * actions reach the dispatcher already listening there. Anywhere else it
 * mounts a scope of its own, which keeps its own tool unless it joins `yoke`:
 * a camera beside another never takes that one's gestures. The pointer store is the exception — one
 * already in scope is kept, since sharing it is the point.
 */
export function CameraScope({ yoke, children }: { yoke?: Yoke; children: ReactNode }) {
  const around = useContext(CameraContext);
  const pointer = usePointerContext();
  if (around) return <>{children}</>;
  const scoped = <InputScope yoke={yoke}>{children}</InputScope>;
  return pointer ? scoped : <PointerContextProvider>{scoped}</PointerContextProvider>;
}
