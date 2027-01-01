import { useCallback, useMemo, useRef } from 'react';
import { holdOverlayFrame, overlayFrameFor } from './overlayFrame';

/**
 * The overlay frame for an overlay portaled into `container` (`overlayFrame.ts`), and the ref that holds it in the
 * DOM: set `hold` on the overlay's own element, and the frame is in `container` while that element is mounted.
 * A ref rather than an effect, so the frame is in place before the placement's layout effects, above the element,
 * measure it.
 */
export function useOverlayFrame(container: Element | null | undefined, boundary?: Element): {
  frame: HTMLElement | null;
  hold: (el: Element | null) => void;
} {
  const frame = useMemo(() => overlayFrameFor(container, true), [container]);
  const release = useRef<(() => void) | null>(null);
  const hold = useCallback(
    (el: Element | null) => {
      release.current?.();
      release.current = el && container && frame ? holdOverlayFrame(container, frame, boundary) : null;
    },
    [container, frame, boundary],
  );
  return { frame, hold };
}
