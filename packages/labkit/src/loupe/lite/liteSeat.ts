import {
  composedParentOf,
  type FixedSeat,
  fixedSeat,
  nearestPortalHost,
} from '@weasel-js/gestures';
import { isContainingBlock } from '@weasel-js/react';

/** The theme and mode a lens seated outside its themed host carries, so it keeps that theme. */
export interface LiteTheme {
  theme: string | null;
  mode: string | null;
}

/** Paint containment, given outright or by `content-visibility`. */
const paintContained = (style: CSSStyleDeclaration): boolean =>
  /paint|strict|content/.test(style.getPropertyValue('contain')) ||
  /auto|hidden/.test(style.getPropertyValue('content-visibility'));

/** Whether `el` has overflow that clips what it contains: the root's and the body's clip the viewport instead. */
function overflowClips(el: Element, style: CSSStyleDeclaration): boolean {
  const { documentElement, body } = el.ownerDocument;
  if (el === documentElement || el === body) return false;
  return ['overflow-x', 'overflow-y'].some(
    (axis) => !['', 'visible'].includes(style.getPropertyValue(axis)),
  );
}

/** Whether anything clips a fixed box in `seat`. An ancestor clips one only from its containing block outward: overflow
 *  below that leaves it alone. */
function isClipped(seat: Element): boolean {
  let contained = false;
  for (let el: Element | null = seat; el; el = composedParentOf(el)) {
    const style = (el.ownerDocument.defaultView ?? window).getComputedStyle(el);
    contained ||= isContainingBlock(el, 'fixed', style);
    if (contained && (paintContained(style) || overflowClips(el, style))) return true;
  }
  return false;
}

/** The innermost portal host around `host` in which nothing clips a fixed box, or null when only the body is left. The
 *  walk goes as the page is drawn, out of shadow roots too. */
function unclippedHostOf(host: Element): HTMLElement | null {
  let seat = nearestPortalHost(host);
  while (seat) {
    if (!isClipped(seat)) return seat;
    seat = nearestPortalHost(composedParentOf(seat));
  }
  return null;
}

/** The nearest value of `attribute` around `el`, out of shadow roots too. */
function attributeOver(el: Element, attribute: string): string | null {
  for (let at: Element | null = el; at; at = composedParentOf(at))
    if (at.hasAttribute(attribute)) return at.getAttribute(attribute);
  return null;
}

/**
 * Where a lite lens over `host` outside a lab is seated: `fixedSeat`'s, on the nearest portal host where nothing clips
 * it, walking out to the body, so a lens placed past a clipping ancestor's edge is not cut off. Seated past the host's
 * own themed ancestor, it carries that ancestor's theme and mode.
 */
export function liteSeatOf(host: HTMLElement): FixedSeat & { theme: LiteTheme | null } {
  const inner = nearestPortalHost(host);
  const outer = unclippedHostOf(host);
  if (outer === inner) return { ...fixedSeat(host), theme: null };
  const seat = fixedSeat(outer ?? host.ownerDocument.body);
  const theme = attributeOver(host, 'data-wzl-theme');
  const mode = attributeOver(host, 'data-wzl-mode');
  return { ...seat, theme: theme || mode ? { theme, mode } : null };
}
