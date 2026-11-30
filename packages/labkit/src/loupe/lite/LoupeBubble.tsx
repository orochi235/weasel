import { type LoupePoint, type LoupeSize, loupeExtent } from '@weasel-js/loupe';
import type { CSSProperties, ReactNode, Ref } from 'react';
import { createPortal } from 'react-dom';
import type { LoupeShape } from './types';

/** The theme scope attributes a lens carries out of its host. */
const THEME_ATTRS = ['data-wzl-theme', 'data-wzl-mode', 'data-wzl-density'] as const;

/** A theme scope: each of {@link THEME_ATTRS} the element around a host sets. */
export type ThemeScope = Partial<Record<(typeof THEME_ATTRS)[number], string>>;

/** The theme scope `el` sits in: each attribute from the nearest ancestor that sets it. */
export function themeOf(el: Element | null | undefined): ThemeScope {
  const scope: ThemeScope = {};
  for (const name of THEME_ATTRS) {
    const value = el?.closest(`[${name}]`)?.getAttribute(name);
    if (value != null) scope[name] = value;
  }
  return scope;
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
  /** Renders the lens into this element instead of in place, so no ancestor clips it. On the document's body it
   *  is fixed to the viewport, and `aim` is in client px. */
  into?: HTMLElement | null;
  /** The host's theme scope, carried onto a lens rendered into the document's body so a scoped theme survives. */
  theme?: ThemeScope;
  children?: ReactNode;
}

/**
 * The lens itself: a circle or a rectangle centered on `aim`, clipping whatever
 * a painter draws into it.
 *
 * It takes no pointer events, so the pan, the wheel and anything underneath
 * keep working while it is up — and it is `aria-hidden`, since it magnifies
 * content already on the page rather than adding any.
 */
export function LoupeBubble({
  aim,
  diameter,
  shape = 'circle',
  hollow,
  hostRef,
  into,
  theme,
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
  const fixed = !!into && into === into.ownerDocument.body;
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
    <div
      ref={hostRef}
      className={className}
      style={style}
      aria-hidden="true"
      {...(fixed ? theme : undefined)}
    >
      {children}
    </div>
  );
  return into ? createPortal(lens, into) : lens;
}
