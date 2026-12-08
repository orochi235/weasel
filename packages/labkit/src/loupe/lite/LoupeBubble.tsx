import { type LoupePoint, type LoupeSize, loupeExtent } from '@weasel-js/loupe';
import type { CSSProperties, ReactNode, Ref } from 'react';
import { createPortal } from 'react-dom';
import type { LoupeShape } from './types';

/** The corner radius a square lens is drawn with (`.lk-loupe--square` in `Loupe.less`), as `el` resolves it, in px;
 *  0 where it resolves none. */
export function squareRadiusOf(el: Element | null): number {
  const view = el?.ownerDocument.defaultView;
  if (!el || !view) return 0;
  return Number.parseFloat(view.getComputedStyle(el).getPropertyValue('--wzl-radius-sm')) || 0;
}

/** Props for `<LoupeBubble>`. */
export interface LoupeBubbleProps {
  /** Where the lens is centered, in its container's own pixels: `into`'s when given. */
  aim: LoupePoint;
  /** One number for a round or square lens, or a width and a height. */
  diameter: LoupeSize;
  /** Default `'circle'`; on a box that is not square, `'circle'` is an ellipse. */
  shape?: LoupeShape;
  /** Only the ring and shadow: the inside is left clear for what is under it. */
  hollow?: boolean;
  hostRef?: Ref<HTMLDivElement>;
  /** Renders the lens into this element instead of in place, so no ancestor clips it. */
  into?: HTMLElement | null;
  /** Whether the lens is fixed to the viewport rather than placed in `into`'s box; `aim` is then in the px of
   *  `into`'s fixed containing block (`fixedSeat`'s). */
  fixed?: boolean;
  children?: ReactNode;
}

/**
 * The lens itself: a circle or a rectangle centered on `aim`, clipping whatever
 * a source draws into it.
 *
 * It takes no pointer events, so the pan, the wheel and anything underneath
 * keep working while it is up — and it is `aria-hidden` and `inert`, since it
 * magnifies content already on the page rather than adding any: a control copied
 * into it takes neither focus nor a click.
 */
export function LoupeBubble({
  aim,
  diameter,
  shape = 'circle',
  hollow,
  hostRef,
  into,
  fixed = false,
  children,
}: LoupeBubbleProps) {
  const { width, height } = loupeExtent(diameter);
  const square = shape === 'square';
  const style = {
    '--lk-loupe-width': `${width}px`,
    '--lk-loupe-height': `${height}px`,
    '--lk-loupe-x': `${aim.x - width / 2}px`,
    '--lk-loupe-y': `${aim.y - height / 2}px`,
  } as CSSProperties;
  const className = [
    'lk-loupe',
    square && 'lk-loupe--square',
    hollow && 'lk-loupe--hollow',
    into && 'lk-loupe--portaled',
    fixed && 'lk-loupe--fixed',
  ]
    .filter(Boolean)
    .join(' ');
  const lens = (
    <div ref={hostRef} className={className} style={style} aria-hidden="true" inert>
      {children}
    </div>
  );
  return into ? createPortal(lens, into) : lens;
}
