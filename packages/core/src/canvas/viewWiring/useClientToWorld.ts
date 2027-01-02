import { useCallback } from 'react';
import { useLatest } from '@weasel-js/react';
import type { View } from 'core/viewport/view';
import { drawnRectOf } from '@weasel-js/routing';
import { surfaceClientBox } from 'core/viewport/surfaceClientBox';
import type { CanvasSize } from 'core/viewport/clampView';
import { clientToWorld as clientToWorldHelper } from 'core/viewport/clientToWorld';
import type { CanvasProps } from '../surface/canvasProps';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { FALLBACK_MAPPING, OVERRIDE_MAPPING } from '../SceneCanvas/coordTrace';

const NO_PAINTED_SIZE = { current: undefined };

/**
 * The canvas's one client→world conversion: hover, the view registry and both handles answer
 * with it, so a `clientToWorld` override reaches all of them or none. Null while a transform flattens the canvas,
 * or where the override answers it.
 */
export function useClientToWorld(
  elementRef: { readonly current: HTMLElement | null },
  clientToWorld: CanvasProps<unknown>['clientToWorld'],
  viewRef: { readonly current: View },
  paintedSize: { readonly current: CanvasSize | undefined } = NO_PAINTED_SIZE,
): CanvasExtensionApi['clientToWorld'] {
  const clientToWorldRef = useLatest(clientToWorld);
  return useCallback((clientX: number, clientY: number, record?: Parameters<CanvasExtensionApi['clientToWorld']>[2]) => {
    const el = elementRef.current;
    if (!el) {
      record?.(FALLBACK_MAPPING);
      return [clientX, clientY];
    }
    const override = clientToWorldRef.current;
    if (override) {
      record?.(OVERRIDE_MAPPING);
      return override(el, clientX, clientY);
    }
    const box = surfaceClientBox(el, paintedSize.current);
    const view = viewRef.current;
    const result = clientToWorldHelper(clientX, clientY, box, view);
    record?.({
      via: 'canvas', fallback: false, rect: drawnRectOf(box),
      view: { x: view.x, y: view.y, scaleX: view.scale.x, scaleY: view.scale.y },
    });
    return result;
  }, [elementRef, clientToWorldRef, viewRef, paintedSize]);
}
