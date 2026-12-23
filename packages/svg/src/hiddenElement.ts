import { deriveStyle, visibilityHides, type StyleContext } from './cascade';
import { IGNORED_TAGS } from './lowerLeaf';
import { ownOf } from './own';
import { tagOf } from './svgTag';
import { nested } from './nestingLimit';

/** Whichever of these an element is: each reads `display` alike. */
const DRAWN = 'group' as 'svg' | 'group' | 'use' | 'shape' | 'image' | 'text' | 'tspan' | 'markerPart';

/** Whether `el` sets `display: none`, which leaves it, and all it holds, out of the drawing and out of the
 *  layout of a text around it. */
export const undisplayed = (el: Element): boolean => ownOf(el, DRAWN, 'display') === 'none';

export const SUPPORTED_GROUP_TAGS: ReadonlySet<string> = new Set(['g', 'svg']);

/** Whether SVG leaves `el` undrawn: `display="none"` on it, or a leaf whose
 *  `visibility` resolves hidden. That one is inherited and a descendant may
 *  turn itself back on, so a `<g>` or a `<use>` cannot answer it and is still walked. */
export function isHiddenElement(el: Element, style: StyleContext): boolean {
  const tag = tagOf(el);
  if (IGNORED_TAGS.has(tag)) return false;
  if (undisplayed(el)) return true;
  if (SUPPORTED_GROUP_TAGS.has(tag) || tag === 'a' || tag === 'switch' || tag === 'use') return false;
  const own = deriveStyle(style, el);
  if (!visibilityHides(own)) return false;
  // A hidden text draws a run, at any depth, that turns itself back on; its other runs paint nothing.
  return tag !== 'text' || !runsUnder(el, own);
}

/** Elements inside a `<text>` that hold runs. */
const RUN_TAGS: ReadonlySet<string> = new Set(['tspan', 'textpath', 'a']);

/** Whether `el`, inside a text, draws a run of its own or in a run element under it, under `style`, the style in effect around it. */
export function drawsRun(el: Element, style: StyleContext): boolean {
  if (!RUN_TAGS.has(tagOf(el)) || undisplayed(el)) return false;
  const own = deriveStyle(style, el);
  return !visibilityHides(own) || runsUnder(el, own);
}

/** Whether a run element in `el`, within the nesting limit, draws a run under `style`. */
const runsUnder = (el: Element, style: StyleContext): boolean =>
  nested(undefined, () => Array.from(el.children).some((c) => drawsRun(c, style))) ?? false;
