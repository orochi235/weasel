/** Where a client point lands in a `<CanvasView>`: its world, and its own screen space; and where a world point of
 *  its sits on the canvas. */
import { useCallback } from 'react';
import type { View } from 'core/viewport/view';
import { viewScreenToWorld } from '@weasel-js/geom';
import { viewToTransform } from 'core/viewport/view';
import { worldToScreen } from 'core/viewport/viewTransform';
import type { DepRegistry } from '@weasel-js/routing';
import type { ViewRect } from '../subviews/canvasViewProps';
import { surfaceLocal, type ViewRegistry } from '../subviews/viewRegistry';

type Point = { x: number; y: number };

/** The view's client maps, `toCanvas`, a world point in the canvas's CSS px, and `toClient`, one in client px. Its rect moves with the outer
 *  camera, so each reads it per call. The client maps answer null where the canvas maps no point. */
export function useViewClientMaps(
  registry: ViewRegistry | null,
  rectNow: () => ViewRect,
  camera: () => View,
  depRegistryRef: { readonly current: DepRegistry | null },
): {
  toWorld: (cx: number, cy: number) => Point | null;
  toLocal: (cx: number, cy: number) => Point | null;
  toCanvas: (wx: number, wy: number) => Point;
  toClient: (wx: number, wy: number) => Point | null;
} {
  const toWorld = useCallback((cx: number, cy: number): Point | null => {
    const local = surfaceLocal(registry?.surface() ?? null, cx, cy);
    if (!local) return null;
    const rect = rectNow();
    return viewScreenToWorld(camera(), { x: local.x - rect.x, y: local.y - rect.y });
  }, [registry, rectNow, camera]);
  // CSS px from the view's top-left: where its camera anchors, and a multitouch centroid is reported.
  const toLocal = useCallback((cx: number, cy: number): Point | null => {
    const local = surfaceLocal(registry?.surface() ?? null, cx, cy);
    if (!local) return null;
    const rect = rectNow();
    return { x: local.x - rect.x, y: local.y - rect.y };
  }, [registry, rectNow]);
  const toCanvas = useCallback((wx: number, wy: number): Point => {
    const rect = rectNow();
    const [sx, sy] = worldToScreen(wx, wy, viewToTransform(camera()));
    return { x: rect.x + sx, y: rect.y + sy };
  }, [rectNow, camera]);
  // The inverse of `toWorld`: this view's world to the canvas, the canvas to the surface's world, and that to the
  // client through the surface's own `worldToClient`.
  const toClient = useCallback((wx: number, wy: number): Point | null => {
    const at = toCanvas(wx, wy);
    const surface = registry?.surface() ?? null;
    if (!surface) return at;
    const world = viewScreenToWorld(surface.view(), at);
    return depRegistryRef.current?.get('worldToClient')?.(world.x, world.y) ?? null;
  }, [registry, toCanvas, depRegistryRef]);
  return { toWorld, toLocal, toCanvas, toClient };
}
