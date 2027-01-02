/**
 * `useSurfaceDepSources` — the deps that describe where this canvas sits:
 * the `pointer` context, the surface's `menuHost`, and `worldToClient`, which
 * places DOM (a menu) at a world point.
 */
import { useLatest } from '@weasel-js/react';
import type { CanvasProps } from '../surface/canvasProps';
import { pointFromBox } from '@weasel-js/routing/internal';
import { surfaceClientBox } from 'core/viewport/surfaceClientBox';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { useDepSource, useMenuHost, usePointerContext } from '@weasel-js/routing/react';
import { viewToTransform, type View } from 'core/viewport/view';
import { worldToScreen } from 'core/viewport/viewTransform';

type ClientOverride = CanvasProps['worldToClient'];

type PaintFrame = Partial<Pick<CanvasExtensionApi, 'surface' | 'getSurfaceRect'>>;

export function surfacePaintSize(el: HTMLElement, api: PaintFrame | null | undefined) {
  return api?.surface === el ? api.getSurfaceRect?.() : undefined;
}

export function surfaceCanvasToClient(el: HTMLElement, x: number, y: number, api?: PaintFrame | null): [number, number] {
  return pointFromBox(surfaceClientBox(el, surfacePaintSize(el, api)), x, y);
}

export function surfaceWorldToClient(
  el: HTMLElement, view: View, x: number, y: number, override?: ClientOverride, api?: PaintFrame | null,
): [number, number] | null {
  if (override) return override(el, x, y);
  const [sx, sy] = worldToScreen(x, y, viewToTransform(view));
  return surfaceCanvasToClient(el, sx, sy, api);
}

export function useSurfaceDepSources(
  canvasRef: React.RefObject<HTMLElement | null>,
  currentViewRef: React.RefObject<View>,
  worldToClient?: ClientOverride,
  apiRef?: React.RefObject<CanvasExtensionApi | null>,
): void {
  const inverse = useLatest(worldToClient);
  const pointer = usePointerContext();
  useDepSource('pointer', () => pointer ?? undefined);
  const menuHost = useMenuHost();
  useDepSource('menuHost', () => menuHost ?? undefined);
  useDepSource('worldToClient', () => (x: number, y: number) => {
    const el = canvasRef.current;
    if (!el) return null;
    const at = surfaceWorldToClient(el, currentViewRef.current, x, y, inverse.current, apiRef?.current);
    return at && { x: at[0], y: at[1] };
  });
}
