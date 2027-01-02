import { createPart } from '@weasel-js/registry';
import { HIDES, releaseChildSelection, restoreChildSelection } from './runTextSelection';

/**
 * How `useRunText` hides the straight glyphs its curved copies stand in for, without changing any element's inherited
 * style: each bent text node is a range of one custom highlight, whose `::highlight` rule (runText.module.css) paints
 * those glyphs transparent. The source keeps its computed fill, so the copy can take it. A highlight cannot take away
 * the text's shadow, which the copy draws too, so a shadowed source is unshadowed inline and its children and
 * generated content are handed the shadow back (`--weasel-run-text-shadow`). Where the browser has no custom
 * highlights the element is marked {@link FILL_HIDES} instead, the old inherited-fill mask.
 */

/** The custom highlight every bent text node's glyphs are hidden under. */
export const MASK = 'weasel-run-text';
/** Marks such an element hidden by a transparent text fill, where the browser has no custom highlights. */
export const FILL_HIDES = 'data-run-text-fill-hides';
/** The shadow a source's children and generated content take back from it while its own is taken away. */
const SHADOW = { property: 'text-shadow', hidden: 'none', inherited: '--weasel-run-text-shadow' };
const FILL = { property: '-webkit-text-fill-color', hidden: 'transparent', inherited: '--weasel-run-text-fill' };

interface HighlightSet { add(range: AbstractRange): unknown; delete(range: AbstractRange): boolean }
interface HighlightRegistry { get(name: string): unknown; set(name: string, highlight: unknown): unknown }
type HighlightWindow = Window & { Highlight?: new () => HighlightSet; CSS?: { highlights?: HighlightRegistry } };

/** The document's mask highlight, or null where its window has no custom highlights. */
const maskOf = createPart((doc: Document): { highlight: HighlightSet; registry: HighlightRegistry } | null => {
  const win = doc.defaultView as HighlightWindow | null;
  const registry = win?.CSS?.highlights;
  if (win?.Highlight === undefined || registry === undefined) return null;
  return { highlight: new win.Highlight(), registry };
});

/** One bent text node's share of the mask: its range in the highlight, or none under the fill mask. */
export interface NodeMask { range: Range | null }

/** Hides `node`'s glyphs, keeping `was`'s range when given; call again after a change to the text, which a range can lose. */
export function maskNode(node: Text, was?: NodeMask): NodeMask {
  const parent = node.parentElement!;
  parent.setAttribute(HIDES, '');
  const mask = maskOf(node.ownerDocument);
  if (mask === null) {
    parent.setAttribute(FILL_HIDES, '');
    return { range: null };
  }
  // Re-registered every time, so a page that cleared the registry gets the mask back.
  if (mask.registry.get(MASK) !== mask.highlight) mask.registry.set(MASK, mask.highlight);
  const range = was?.range ?? node.ownerDocument.createRange();
  range.selectNodeContents(node);
  mask.highlight.add(range);
  return { range };
}

/** Shows `node`'s glyphs again; `last` says no other bent node is left in `parent`, which then loses every mark. */
export function unmaskNode(mask: NodeMask, parent: Element, last: boolean, doc: Document): void {
  if (mask.range !== null) maskOf(doc)?.highlight.delete(mask.range);
  if (!last) return;
  parent.removeAttribute(HIDES);
  parent.removeAttribute(FILL_HIDES);
  release(parent as HTMLElement, SHADOW);
  release(parent as HTMLElement, FILL);
  releaseChildSelection(parent as HTMLElement);
}

interface MaskProperty { property: string; hidden: string; inherited: string }
interface Saved { value: string; priority: string }

// Not parts: each holds the inline value a source had when it was masked, overwritten when the consumer writes over the
// mask and deleted when the value is given back.
const shadowStyles = new WeakMap<Element, Saved>();
const fillStyles = new WeakMap<Element, Saved>();

function write(style: CSSStyleDeclaration, property: string, value: string, priority = ''): void {
  if (style.getPropertyValue(property) === value && style.getPropertyPriority(property) === priority) return;
  if (value === '') style.removeProperty(property);
  else style.setProperty(property, value, priority);
}

function ownsMask(style: CSSStyleDeclaration, mask: MaskProperty): boolean {
  return style.getPropertyValue(mask.property) === mask.hidden && style.getPropertyPriority(mask.property) === 'important';
}

function release(parent: HTMLElement | SVGElement, mask: MaskProperty): void {
  const saved = mask === SHADOW ? shadowStyles : fillStyles;
  const was = saved.get(parent);
  if (was === undefined) return;
  saved.delete(parent);
  const { style } = parent;
  if (ownsMask(style, mask)) write(style, mask.property, was.value, was.priority);
  style.removeProperty(mask.inherited);
}

/** Flushes a mask write without leaving a transition between the hidden and author values. */
function readStyle(parent: Element, mask: MaskProperty): CSSStyleDeclaration {
  const cs = getComputedStyle(parent);
  if (/[1-9]/.test(cs.transitionDuration)) {
    for (const animation of parent.getAnimations?.() ?? []) {
      if ('transitionProperty' in animation && animation.transitionProperty === mask.property) animation.cancel();
    }
  }
  return cs;
}

function maskProperty(parent: HTMLElement | SVGElement, mask: MaskProperty): string {
  const saved = mask === SHADOW ? shadowStyles : fillStyles;
  const { style } = parent;
  let was = saved.get(parent);
  if (was !== undefined && ownsMask(style, mask)) {
    write(style, mask.property, was.value, was.priority);
  } else {
    was = { value: style.getPropertyValue(mask.property), priority: style.getPropertyPriority(mask.property) };
    saved.set(parent, was);
  }
  const cs = readStyle(parent, mask);
  const actual = cs.getPropertyValue(mask.property);
  const inherited = mask === SHADOW ? actual || 'none' : !actual || actual === cs.color ? 'currentColor' : actual;
  write(style, mask.inherited, inherited);
  if (mask !== SHADOW || inherited !== 'none') {
    write(style, mask.property, mask.hidden, 'important');
    readStyle(parent, mask);
  }
  return inherited;
}

/** Masks the source's own ink and returns the authored fill for the SVG copy. */
export function maskInk(parent: HTMLElement | SVGElement): string {
  restoreChildSelection(parent);
  maskProperty(parent, SHADOW);
  if (parent.hasAttribute(FILL_HIDES)) return maskProperty(parent, FILL);
  const cs = getComputedStyle(parent);
  const fill = cs.webkitTextFillColor;
  return !fill || fill === cs.color ? 'currentColor' : fill;
}
