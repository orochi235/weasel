import { deriveStyle, visibilityHides, type StyleContext } from './cascade';
import { booleanAttrOf } from './booleanGroup';
import { conditionsHold } from './conditional';
import { IGNORED_TAGS } from './lowerLeaf';
import { ownOf } from './own';
import { nested } from './nestingLimit';
import { isStrokeOutline } from './strokeOutlineSvg';
import { SVG_NS, tagOf } from './svgTag';

/** Whichever of these an element is: each reads `display` alike. */
const DRAWN = 'group' as 'svg' | 'group' | 'use' | 'shape' | 'image' | 'text' | 'tspan' | 'markerPart';

/** Whether `el` sets `display: none`, which leaves it, and all it holds, out of the drawing and out of the
 *  layout of a text around it. */
export const undisplayed = (el: Element): boolean => ownOf(el, DRAWN, 'display') === 'none';

/** Whether the walk passes over `el` and all it holds, hidden or not: another namespace's, which belongs to `meta.elements`
 *  (DOM gives SVG's own elements SVG's), an outline its path carries, or one whose conditions fail. */
export function isPassedOver(el: Element): boolean {
  const ns = el.namespaceURI;
  return (ns !== null && ns !== '' && ns !== SVG_NS) || isStrokeOutline(el) || !conditionsHold(el);
}

/** Whether the walk leaves out `el` where it is hidden: a boolean group's operands are read all the same. */
export const leavesOutHidden = (el: Element, keepHidden: boolean): boolean => !keepHidden && booleanAttrOf(el).boolean === undefined;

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
