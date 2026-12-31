import type { WorldPoint } from '@weasel-js/routing';
import { invert, transformPoint } from '@weasel-js/geom';
import { type RefObject, useEffect } from 'react';
import { editableAt, type SplineEditorInput } from './splineActions';

/** A client point in the editor's view box, which is the world its actions read. */
export function toViewBox(svg: SVGSVGElement | null, clientX: number, clientY: number): WorldPoint {
  const ctm = svg?.getScreenCTM();
  const inverse = ctm && invert([ctm.a, ctm.b, ctm.c, ctm.d, ctm.e, ctm.f]);
  if (!inverse) return { x: Number.NaN, y: Number.NaN };
  const [x, y] = transformPoint(inverse, clientX, clientY);
  return { x, y };
}

/**
 * Keeps a finger that lands on a dot an edit may take from scrolling the page, so it drags the dot; anywhere else in
 * the editor, and over the whole of a disabled one, a swipe scrolls. `touch-action` could only refuse the pan for the
 * whole editor.
 */
export function useAnchorTouchClaim(
  hostRef: RefObject<HTMLElement | null>,
  svgRef: RefObject<SVGSVGElement | null>,
  input: { readonly current: SplineEditorInput },
): void {
  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    const onTouch = (e: TouchEvent) => {
      if (!e.cancelable || e.touches.length !== 1) return;
      const at = e.changedTouches[0];
      if (at && editableAt(input.current, toViewBox(svgRef.current, at.clientX, at.clientY)) >= 0) e.preventDefault();
    };
    el.addEventListener('touchstart', onTouch, { passive: false });
    return () => el.removeEventListener('touchstart', onTouch);
  }, [hostRef, svgRef, input]);
}
