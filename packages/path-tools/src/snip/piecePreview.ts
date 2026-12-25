import { createEmitter } from '@weasel-js/registry';
import { transformPath, type PolygonPath } from '@weasel-js/geom';
import { overlayRoleStroke, type RenderLayer, viewToTransform, type AnyScene } from '@weasel-js/core';

/** A piece of a stroke shown before it is cut away, and the scene it was
 *  measured on. */
export interface PiecePreviewState {
  path: PolygonPath;
  scene: Pick<AnyScene, 'getVersion'>;
}

/**
 * The highlight a tool draws over the piece of a stroke a click would cut:
 * `show` sets it, and the screen-space `layer` paints it in the `cut` role's
 * stroke. A piece measured before the scene last changed is not drawn, so a
 * commit retires its own preview without being told.
 */
export function createPiecePreview(): {
  show(next: PiecePreviewState | null): void;
  current(): PiecePreviewState | null;
  layer: RenderLayer<unknown>;
} {
  const changed = createEmitter();
  let state: { piece: PiecePreviewState; version: number } | null = null;
  const current = () => (state && state.piece.scene.getVersion() === state.version ? state.piece : null);
  return {
    show(next) {
      if (!next && !state) return;
      const version = next?.scene.getVersion();
      if (next && state && next.path === state.piece.path && next.scene === state.piece.scene && version === state.version) return;
      state = next ? { piece: next, version: version! } : null;
      changed.emit();
    },
    current,
    layer: {
      id: 'stroke-piece-preview',
      label: 'Piece a click would cut',
      space: 'screen',
      subscribe: (repaint) => changed.subscribe(repaint),
      draw: (data, view) => {
        const piece = current();
        if (!piece) return [];
        const t = viewToTransform(view);
        const stroke = { ...overlayRoleStroke('cut', data)!, width: 3 };
        return [{ kind: 'path', path: transformPath(piece.path, [t.zoom.x, 0, 0, t.zoom.y, t.panX, t.panY]), stroke }];
      },
    },
  };
}
