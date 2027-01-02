/**
 * `useIngestionDepSource` — wires the `ingestion` dep consumed by
 * `ingestAction`, for the canvas's own view. Computes the visible world rect
 * from the canvas's client rect + current view, and forwards the consumer's
 * optional `resolveSrc`, `svg`, the clipboard seam and the canvas's content handlers. A `<CanvasView>` overlays this dep with its own rect.
 */
import { useMemo, type RefObject } from 'react';
import { useDepSource } from '@weasel-js/routing/react';
import { contentBoxOf } from '@weasel-js/routing';
import type { CanvasExtensionApi } from '../extension/canvasExtension';
import { surfacePaintSize } from './surface';
import { useLatest } from '@weasel-js/react';
import type { ClipboardIngestCtx, IngestionDep, SvgIngestOptions } from 'interactions/actions/depTypes/depSchema';
import type { ContentHandlerEntry } from 'domains/ingestion/contentHandlers';
import { viewportWorldRect, worldPerPxOf } from 'core/viewport/viewportWorldRect';
import type { View } from 'core/viewport/view';

export function useIngestionDepSource(
  canvasRef: RefObject<HTMLElement | null>,
  getView: () => View,
  resolveSrc?: (file: File) => Promise<string>,
  svg?: SvgIngestOptions,
  clipboard?: ClipboardIngestCtx,
  handlers?: readonly ContentHandlerEntry[],
  apiRef?: RefObject<CanvasExtensionApi | null>,
): void {
  const getViewRef = useLatest(getView);
  const resolveSrcRef = useLatest(resolveSrc);
  const svgRef = useLatest(svg);
  const clipboardRef = useLatest(clipboard);
  const handlersRef = useLatest(handlers);

  // One object for the canvas's life, so a reader can tell it from a source put in its place.
  const dep = useMemo((): IngestionDep => ({
    viewportWorldRect() {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0, width: 0, height: 0 };
      return viewportWorldRect(getViewRef.current(), surfacePaintSize(canvas, apiRef?.current) ?? contentBoxOf(canvas));
    },
    worldPerPx: () => worldPerPxOf(getViewRef.current()),
    get resolveSrc() {
      return resolveSrcRef.current;
    },
    get svg() {
      return svgRef.current;
    },
    get clipboard() {
      return clipboardRef.current;
    },
    get handlers() {
      return handlersRef.current;
    },
  }), [canvasRef, apiRef, getViewRef, resolveSrcRef, svgRef, clipboardRef, handlersRef]);
  useDepSource('ingestion', () => dep);
}
