import type { ViewApi } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import type { ActionsRegistry } from '@weasel-js/routing';
import {
  InputScope,
  PointerContextProvider,
  useActionsRegistry,
  usePointerContext,
  type Yoke,
} from '@weasel-js/routing/react';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import type { WorldFrame } from './worldSpec';

/**
 * A camera, as the things that sit beside it read it: an overview, a loupe, a
 * linked cursor. Points are *frame-local* — the world with `y` multiplied by
 * `frame.yDir` — which is the space `view` works in.
 */
export interface CameraContextValue {
  /** The camera as a weasel `ViewApi`, clamped to its zoom range. `subscribe`, where the camera has it (every camera
   *  `useCameraView` makes does), calls back after each commit that moved the view, so a reader that nothing
   *  re-renders on a pan or zoom can redraw. */
  view: ViewApi & { subscribe?(fn: () => void): () => void };
  /** The registry used by the dispatcher on this camera. */
  registry?: ActionsRegistry;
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

export function CameraProvider({
  value,
  children,
}: {
  value: CameraContextValue;
  children: ReactNode;
}) {
  const registry = useActionsRegistry();
  const camera = useMemo(() => (registry ? { ...value, registry } : value), [value, registry]);
  return <CameraContext.Provider value={camera}>{children}</CameraContext.Provider>;
}

/** Props for `<CameraScope>`. */
export interface CameraScopeProps {
  yoke?: Yoke;
  /** Whether what it holds mounts a dispatcher of its own, as `<Stage>`, `<CanvasStack>`, and `<Orbit>` do: such a
   *  camera always gets a scope of its own, even inside another, since two dispatchers in one scope publish the same
   *  deps and action ids. Default false. */
  own?: boolean;
  children: ReactNode;
}

/**
 * The input scope a camera routes through. Inside another camera, something with no dispatcher of its own — a
 * loupe's gestures — joins that camera's scope, so its actions reach the dispatcher already listening there. A camera
 * that dispatches for itself (`own`), or anything outside a camera, mounts a scope of its own, which keeps its own
 * tool unless it joins `yoke`: a camera beside another never takes that one's gestures. The pointer store is the
 * exception — one already in scope is kept, since sharing it is the point.
 */
export function CameraScope({ yoke, own = false, children }: CameraScopeProps) {
  const around = useContext(CameraContext);
  const pointer = usePointerContext();
  if (around && !own) return <>{children}</>;
  const scoped = <InputScope yoke={yoke}>{children}</InputScope>;
  return pointer ? scoped : <PointerContextProvider>{scoped}</PointerContextProvider>;
}
