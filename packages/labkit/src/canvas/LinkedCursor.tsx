import { type ViewApi } from '@weasel-js/core';
import { usePointerPosition } from '@weasel-js/routing/react';
import { viewWorldToScreen, type View } from '@weasel-js/geom';
import { crosshairRects } from '@weasel-js/minimap';
import { useContext, useLayoutEffect, useReducer } from 'react';
import { CameraContext, pointerElsewhere, STAGE_VIEW_ID } from './CameraInput';

function sameView(a: View, b: View): boolean {
  const same = Object.is;
  return (
    same(a.x, b.x) && same(a.y, b.y) && same(a.scale.x, b.scale.x) && same(a.scale.y, b.scale.y)
  );
}

/** Renders again when the camera's view, once the commit is in, is not the one drawn with: a controlled view reaches
 *  the camera only in the commit that brought it, after this rendered. */
function useRedrawOnLateView(view: ViewApi | undefined, drawnWith: View | null): void {
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useLayoutEffect(() => {
    if (view && drawnWith && !sameView(view.get(), drawnWith)) redraw();
  });
}

/** `crosshairRects` returns its four arms in this order. */
const ARMS = ['left', 'right', 'up', 'down'] as const;

/**
 * The other side of a linked cursor: a crosshair on the camera's own element
 * wherever the shared pointer is over some other view — an overview, say. The
 * same crosshair core paints on a weasel canvas.
 */
export function LinkedCursor() {
  const camera = useContext(CameraContext);
  const pointer = usePointerPosition();
  const drawnWith = camera?.view.get() ?? null;
  useRedrawOnLateView(camera?.view, drawnWith);
  if (!camera || !drawnWith) return null;
  const local = pointerElsewhere(pointer, camera.viewId ?? STAGE_VIEW_ID, camera.frame);
  if (!local) return null;
  // `pointerElsewhere` hands back the point frame-local, the space the camera's view works in.
  const { x, y } = viewWorldToScreen(drawnWith, local);
  const { halo, bars } = crosshairRects(x, y, { x: 1, y: 1 });
  const arms = ARMS.map((name, i) => ({ name, halo: halo[i], bar: bars[i] }));
  return (
    <svg className="lk-linked-cursor" aria-hidden="true">
      {arms.map(({ name, halo: r }) =>
        r ? (
          <rect
            key={`halo-${name}`}
            className="lk-linked-cursor__halo"
            x={r.x}
            y={r.y}
            width={r.width}
            height={r.height}
          />
        ) : null,
      )}
      {arms.map(({ name, bar: r }) =>
        r ? (
          <rect
            key={`bar-${name}`}
            className="lk-linked-cursor__bar"
            x={r.x}
            y={r.y}
            width={r.width}
            height={r.height}
          />
        ) : null,
      )}
    </svg>
  );
}
