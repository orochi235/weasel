import { useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import { isLayerPainted } from 'core/layers/layerVisibility';
import { createCursorSink, createPaintedCursorState } from '@weasel-js/cursor';
import type { CursorSink, PaintedCursorState } from '@weasel-js/cursor';
import type { RenderLayer } from 'core/layers/render';
import { createPaintedCursorLayer } from './paintedCursorLayer';

export interface CanvasCursor {
  paintedCursor: PaintedCursorState;
  paintedCursorLayer: RenderLayer<unknown>;
  /** The one writer of the input element's `cursor` style: the tool's cursor
   *  from the canvas, a hover cursor from the pump, which reaches it through the handle. */
  cursorSink: CursorSink;
  cursorLayerPainted: boolean;
}

/**
 * The painted cursor tier's channel. The canvas owns it because it owns both ends: the tool
 * cursor that feeds it and the frame loop that has to repaint when it changes.
 */
export function usePaintedCursor(
  canvasRef: { readonly current: HTMLElement | null },
  layerVisibility: Record<string, boolean> | undefined,
  layerOrder: readonly string[] | undefined,
): CanvasCursor {
  const paintedCursor = useMemo<PaintedCursorState>(() => createPaintedCursorState(), []);
  const paintedCursorLayer = useMemo(
    () => createPaintedCursorLayer(paintedCursor),
    [paintedCursor],
  );
  const cursorLayerPainted = useMemo(
    () => isLayerPainted(paintedCursorLayer, layerVisibility ?? {}, layerOrder),
    [paintedCursorLayer, layerVisibility, layerOrder],
  );
  const paintedRef = useLatest(cursorLayerPainted ? paintedCursor : undefined);
  const cursorSink = useMemo(
    () => createCursorSink({ element: () => canvasRef.current, painted: () => paintedRef.current }),
    [canvasRef, paintedRef],
  );
  return { paintedCursor, paintedCursorLayer, cursorSink, cursorLayerPainted };
}
