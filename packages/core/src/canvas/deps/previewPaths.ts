/**
 * `usePreviewPathsDepSource` — wires the `previewPaths` dep: where an
 * action's `preview` draws what it would make, over this canvas.
 */
import { useMemo } from 'react';
import { createLatest } from '@weasel-js/registry';
import { useDepSource } from '@weasel-js/routing/react';
import { createPathOverlay, type TransientPath } from 'canvas/layers/pathOverlay';
import type { CanvasExtensionApi } from '../extension/canvasExtension';

/** Paths drawn over the canvas until the function `show` returns is called.
 *  A later `show` replaces what an earlier one drew, and the earlier one's
 *  function then takes nothing down. */
export interface PreviewPathsDep {
  show(paths: readonly TransientPath[]): () => void;
}

/** The layer id the previewed paths are drawn on. */
export const PREVIEW_PATHS_LAYER_ID = 'weasel-action-preview';

/** A {@link PreviewPathsDep} drawing on the canvas `api` answers, its layer
 *  attached only while something is shown. */
export function createPreviewPaths(api: () => CanvasExtensionApi | null): PreviewPathsDep {
  const overlay = createPathOverlay({ id: PREVIEW_PATHS_LAYER_ID, label: 'Action preview' });
  let attached: { canvas: CanvasExtensionApi; detach: () => void } | null = null;
  const shows = createLatest();
  const takeDown = () => {
    if (!attached) return;
    const { canvas, detach } = attached;
    attached = null;
    detach();
    canvas.requestRedraw();
  };
  return {
    show(paths) {
      const mine = shows.take();
      const canvas = api();
      if (attached && attached.canvas !== canvas) takeDown();
      if (!canvas) {
        overlay.clear();
        return () => {};
      }
      overlay.set(paths);
      attached ??= { canvas, detach: canvas.registerLayer(overlay.layer) };
      canvas.requestRedraw();
      return () => {
        if (!mine()) return;
        overlay.clear();
        takeDown();
      };
    },
  };
}

export function usePreviewPathsDepSource(canvasApiRef: React.RefObject<CanvasExtensionApi | null>): void {
  const dep = useMemo(() => createPreviewPaths(() => canvasApiRef.current), [canvasApiRef]);
  useDepSource('previewPaths', () => dep);
}
