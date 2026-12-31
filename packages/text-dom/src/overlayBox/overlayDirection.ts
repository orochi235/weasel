/**
 * The edit overlay's reading direction, alignment, and tab stops, set so the
 * browser resolves them the way `layoutRuns` does for the canvas.
 */
import { paragraphDirection, resolveAlign, type ResolvedTextStyle } from '@weasel-js/text';
import { sourceText } from '../domText/domRuns';

/**
 * A stated direction goes on the overlay as CSS `direction`. `auto` becomes
 * `unicode-bidi: plaintext`, CSS's spelling of "each paragraph reads the way
 * its first strong character does", under which `start` and `end` follow each
 * paragraph too, so those are left for the browser to resolve. A paragraph
 * with no strong character reads LTR, as `paragraphDirection` has it, rather
 * than in the page's direction.
 */
export function applyOverlayDirection(el: HTMLElement, style: ResolvedTextStyle): void {
  const auto = style.direction === 'auto';
  el.style.direction = auto ? 'ltr' : style.direction;
  el.style.setProperty('unicode-bidi', auto ? 'plaintext' : '');
  el.style.setProperty('tab-size', String(style.tabSize));
  const justify = style.align === 'justify';
  const edge = style.direction === 'auto'
    ? (justify ? 'start' : style.align)
    : resolveAlign(style.align, style.direction);
  // css-text-4 makes `text-align` a shorthand that resets `text-align-last`, so the last line is cleared first.
  el.style.removeProperty('text-align-last');
  el.style.textAlign = justify ? 'justify' : edge;
  // Pinned, so a justified paragraph's last line sits where the canvas puts it.
  if (justify) el.style.setProperty('text-align-last', edge);
}

/** The absolute edge the overlay's text is set from, by the first paragraph of the text it stands for. */
export function overlayAlignEdge(el: HTMLElement, style: ResolvedTextStyle): 'left' | 'center' | 'right' {
  return resolveAlign(style.align, paragraphDirection(sourceText(el), style.direction));
}
