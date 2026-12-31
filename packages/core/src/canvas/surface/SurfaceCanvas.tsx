import { forwardRef, useCallback, type CSSProperties } from 'react';
import { adoptCssOnce, relayRef } from '@weasel-js/react';
import { createPart } from '@weasel-js/registry';

/** The CSS size of a canvas the kit renders: its `width` and `height` props,
 *  and its parent's box on an axis given neither. Zero specificity, so a class
 *  the consumer passes resizes the element.
 *
 *  A filling canvas must give its parent no size back, or the parent could
 *  never shrink. `contain: size` drops its buffer's size, but Chrome still
 *  takes the buffer's aspect ratio for an auto height, so a near-flat ratio
 *  replaces it.
 *
 *  A canvas that takes input keeps touch from the browser, which would
 *  otherwise pan or zoom the page under a finger's drag or pinch and cancel the pointer. */
export const SURFACE_RULE =
  ':where([data-wzl-surface]) { width: var(--wzl-surface-width, 100%); height: var(--wzl-surface-height, 100%); }'
  + " :where([data-wzl-surface='fill']) { display: block; contain: size; aspect-ratio: 1000000 / 1; }"
  + ' :where([data-wzl-input]) { touch-action: none; }';

/** Hold {@link SURFACE_RULE} in the root `el`'s styles come from, once per root. */
export function adoptSurfaceRule(el: Element): void {
  adoptCssOnce(el, SURFACE_RULE);
}

/** How many canvases hold an element's input mark, and whether the first of them put it there. */
const inputMarkOf = createPart((_el: HTMLElement) => ({ holders: 0, added: false }));

/**
 * Mark `el`, an element the caller gave a canvas to take input from, as {@link SURFACE_RULE}'s
 * `data-wzl-input` does a canvas the kit renders, so touch on it is the canvas's too. Returns the
 * release. Several canvases may share one element; the last release takes the mark off, and only
 * if no one had put it there before the first hold.
 */
export function holdInputMark(el: HTMLElement): () => void {
  const mark = inputMarkOf(el);
  if (mark.holders++ === 0 && !el.hasAttribute('data-wzl-input')) {
    el.setAttribute('data-wzl-input', '');
    mark.added = true;
  }
  adoptSurfaceRule(el);
  let held = true;
  return () => {
    if (!held) return;
    held = false;
    if (--mark.holders === 0 && mark.added) {
      el.removeAttribute('data-wzl-input');
      mark.added = false;
    }
  };
}

export interface SurfaceCanvasProps {
  /** CSS pixels. The renderer sizes only the drawing buffer, so without the
   *  rule this element holds it is as large as its buffer: `dpr` times too big.
   *  Omitted, the element fills its parent on that axis. */
  width?: number;
  height?: number;
  className?: string;
  style?: CSSProperties;
  tabIndex?: number;
  'aria-label'?: string;
  /** `'worker'` for a canvas handed to a worker with `transferControlToOffscreen`: the worker
   *  sizes its buffer, and the element takes no size attributes, which it could no longer use. */
  buffer?: 'page' | 'worker';
  /** Whether the canvas takes pointer input, which keeps touch from the page's own panning and zoom. */
  input?: boolean;
}

/** The `<canvas>` a kit component paints into, `width` × `height` CSS pixels,
 *  or its parent's size on an axis given neither. */
export const SurfaceCanvas = forwardRef<HTMLCanvasElement, SurfaceCanvasProps>(
  function SurfaceCanvas({ width, height, className, style, tabIndex, 'aria-label': ariaLabel, buffer, input }, ref) {
    // Stable while `ref` is, so a commit does not detach the element.
    const setRef = useCallback((el: HTMLCanvasElement | null) => {
      if (el) adoptSurfaceRule(el);
      return relayRef(ref, el);
    }, [ref]);
    const sized = {
      ...style,
      ...(width !== undefined ? { '--wzl-surface-width': `${width}px` } : {}),
      ...(height !== undefined ? { '--wzl-surface-height': `${height}px` } : {}),
    };
    const fills = width === undefined || height === undefined;
    return (
      <canvas
        ref={setRef}
        width={buffer === 'worker' ? undefined : width}
        height={buffer === 'worker' ? undefined : height}
        tabIndex={tabIndex}
        aria-label={ariaLabel}
        className={className}
        style={sized as CSSProperties}
        data-wzl-surface={fills ? 'fill' : ''}
        data-wzl-input={input ? '' : undefined}
      />
    );
  },
);
