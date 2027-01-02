import { useEffect, useMemo, useRef, type RefObject } from 'react';
import { useLatest } from '@weasel-js/react';
import type { CanvasSize } from 'core/viewport/clampView';
import { useElementSize } from '@weasel-js/routing/react';

/** The size props every canvas host takes. */
export interface SurfaceSizeProps {
  /** CSS-pixel width. Omit it, or `height`, and the element fills its parent
   *  on that axis and is measured: the parent's box decides the size, and the
   *  canvas adds nothing to it, so the parent needs a size of its own. Nothing
   *  paints until the measurement lands. */
  width?: number;
  /** CSS-pixel height. Omit it to fill, as `width`. */
  height?: number;
  /** Every size the surface takes, once at mount and again on each change —
   *  the measured one for an axis left to fill. */
  onResize?: (size: CanvasSize) => void;
}

const NO_ELEMENT: RefObject<HTMLElement | null> = { current: null };

/**
 * The CSS-pixel size a canvas host paints at: its `width` and `height`, with
 * an axis left out measured off `element`, which fills its parent on it.
 */
export function useSurfaceSize(props: SurfaceSizeProps, element: RefObject<HTMLElement | null>): CanvasSize {
  const fills = props.width === undefined || props.height === undefined;
  // The canvas element is all a filling host lays out, so it can take its size inside the resize callback.
  const layout = useMemo(() => ({
    beforePaint: true,
    layoutKey: fills ? { width: props.width, height: props.height } : undefined,
  }), [fills, props.width, props.height]);
  const measured = useElementSize(fills ? element : NO_ELEMENT, layout);
  const width = props.width ?? measured.width;
  const height = props.height ?? measured.height;

  const onResize = useLatest(props.onResize);
  const reported = useRef<CanvasSize | null>(null);
  // Passive, so a consumer's state set from it renders after the resize callback rather than inside it.
  const unmeasured = fills && !measured.measured;
  useEffect(() => {
    // A filling axis reads 0 until measured, and that is no size to report; a measured 0, or one given as a prop, is.
    if (unmeasured) return;
    const was = reported.current;
    if (was && was.width === width && was.height === height) return;
    reported.current = { width, height };
    onResize.current?.({ width, height });
  }, [width, height, unmeasured, onResize]);

  return { width, height };
}
