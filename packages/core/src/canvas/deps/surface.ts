/**
 * `useSurfaceDepSources` — the deps that describe where this canvas sits:
 * the `pointer` context, the surface's `menuHost`, and `worldToClient`, which
 * places DOM (a menu) at a world point.
 */
import { useLatest } from '@weasel-js/react';
import type { CanvasProps } from '../surface/canvasProps';
import { canvasToClient } from '@weasel-js/routing';
import { useDepSource, useMenuHost, usePointerContext } from '@weasel-js/routing/react';
import { viewToTransform } from 'core/viewport/view';
import type { View } from '@weasel-js/geom';
import { worldToScreen } from 'core/viewport/viewTransform';

type ClientOverride = CanvasProps['worldToClient'];

export function surfaceWorldToClient(
  el: HTMLElement, view: View, x: number, y: number, override?: ClientOverride,
): [number, number] | null {
  if (override) return override(el, x, y);
  const [sx, sy] = worldToScreen(x, y, viewToTransform(view));
  return canvasToClient(el, sx, sy);
}

export function useSurfaceDepSources(
  canvasRef: React.RefObject<HTMLElement | null>,
  currentViewRef: React.RefObject<View>,
  worldToClient?: ClientOverride,
): void {
  const inverse = useLatest(worldToClient);
  const pointer = usePointerContext();
  useDepSource('pointer', () => pointer ?? undefined);
  const menuHost = useMenuHost();
  useDepSource('menuHost', () => menuHost ?? undefined);
  useDepSource('worldToClient', () => (x: number, y: number) => {
    const el = canvasRef.current;
    if (!el) return null;
    const at = surfaceWorldToClient(el, currentViewRef.current, x, y, inverse.current);
    return at && { x: at[0], y: at[1] };
  });
}
