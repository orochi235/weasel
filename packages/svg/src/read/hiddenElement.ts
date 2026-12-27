import { deriveStyle, visibilityHides, type StyleContext } from '../cascade/cascade';
import { booleanAttrOf } from '../meta/booleanGroup';
import { conditionsHold } from '../cascade/conditional';
import { IGNORED_TAGS } from './lowerLeaf';
import { ownOf } from '../cascade/own';
import { nested } from './nestingLimit';
import { SMIL_TAGS } from '../smil/smilElement';
import { isAnimated } from '../smil/smilShapes';
import { isStrokeOutline } from '../stroke/strokeOutlineSvg';
import { SVG_NS, tagOf } from './svgTag';
import { idOf } from './elementId';
import type { SvgNode } from '../types';
import { insideUse } from '../cascade/useInstances';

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

/** Whether a text lays out none of `el`'s letters: it draws none, being passed over, a description, or an
 *  animation, or it is not displayed. */
export const leftOutOfText = (el: Element): boolean =>
  undisplayed(el) || isPassedOver(el) || IGNORED_TAGS.has(tagOf(el)) || SMIL_TAGS.includes(tagOf(el));

/** Whether the walk leaves out `el` where it is hidden: a boolean group's operands are read all the same, and what an
 *  animation of its `display` can show is kept for it. */
export const leavesOutHidden = (el: Element, keepHidden: boolean): boolean =>
  !keepHidden && booleanAttrOf(el).boolean === undefined && !(undisplayed(el) && isAnimated(el, 'display'));

/** What `el`, animated or not, draws as `nodes`, marked for its animated `display`: where that is what hides it, or a `<use>`
 *  draws a copy of it, one group the animation shows and hides, under its `id`; otherwise as they are. */
export function shownByDisplay(el: Element, style: StyleContext, nodes: SvgNode[]): SvgNode[] {
  if (nodes.length === 0 || !idOf(el) || !isAnimated(el, 'display') || booleanAttrOf(el).boolean !== undefined || isInvisible(el, style)) return nodes;
  const hidden = undisplayed(el);
  if (!hidden && !insideUse()) return nodes;
  return [{ kind: 'group', children: nodes, ...(hidden ? { hidden: true } : {}), shownBy: idOf(el) }];
}

export const SUPPORTED_GROUP_TAGS: ReadonlySet<string> = new Set(['g', 'svg']);

/** Whether SVG leaves `el` undrawn: `display="none"` on it, or a leaf whose
 *  `visibility` resolves hidden. That one is inherited and a descendant may
 *  turn itself back on, so a `<g>` or a `<use>` cannot answer it and is still walked. */
export function isHiddenElement(el: Element, style: StyleContext): boolean {
  if (IGNORED_TAGS.has(tagOf(el))) return false;
  return undisplayed(el) || isInvisible(el, style);
}

/** Whether `visibility` leaves `el` with nothing to draw, its `display` not asked. */
function isInvisible(el: Element, style: StyleContext): boolean {
  const tag = tagOf(el);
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
  if (!RUN_TAGS.has(tagOf(el)) || leftOutOfText(el)) return false;
  const own = deriveStyle(style, el);
  return !visibilityHides(own) || runsUnder(el, own);
}

/** Whether a run element in `el`, within the nesting limit, draws a run under `style`. */
const runsUnder = (el: Element, style: StyleContext): boolean =>
  nested(undefined, () => Array.from(el.children).some((c) => drawsRun(c, style))) ?? false;
