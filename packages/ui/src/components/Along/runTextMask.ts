import { createPart } from '@weasel-js/registry';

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
/** Marks an element whose own text has a copy along the run. */
export const HIDES = 'data-run-text-hides';
/** Marks such an element hidden by a transparent text fill, where the browser has no custom highlights. */
export const FILL_HIDES = 'data-run-text-fill-hides';
/** The shadow a source's children and generated content take back from it while its own is taken away. */
const SHADOW_VAR = '--weasel-run-text-shadow';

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
  unshadow(parent);
}

/** What a source's own inline `text-shadow` was before it was taken away, to give back. */
interface Saved { value: string; priority: string }
const saved = new WeakMap<Element, Saved>();

/**
 * Takes `parent`'s text shadow off its own glyphs, which the copy draws instead, and hands it to its children and
 * generated content. A `text-shadow` written to its inline style since is taken in: kept to give back, and handed on.
 */
export function maskShadow(parent: HTMLElement | SVGElement): void {
  const style = parent.style;
  const mine = saved.has(parent) && style.getPropertyValue('text-shadow') === 'none' && style.getPropertyPriority('text-shadow') === 'important';
  if (mine) return;
  // Not masked yet, or the consumer wrote over the mask: what shows now is the consumer's.
  const shadow = getComputedStyle(parent).textShadow;
  if (!shadow || shadow === 'none') {
    if (saved.has(parent)) unshadow(parent);
    return;
  }
  saved.set(parent, { value: style.getPropertyValue('text-shadow'), priority: style.getPropertyPriority('text-shadow') });
  style.setProperty(SHADOW_VAR, shadow);
  style.setProperty('text-shadow', 'none', 'important');
}

function unshadow(parent: Element): void {
  const was = saved.get(parent);
  if (was === undefined) return;
  saved.delete(parent);
  const { style } = parent as HTMLElement;
  style.removeProperty(SHADOW_VAR);
  if (was.value === '') style.removeProperty('text-shadow');
  else style.setProperty('text-shadow', was.value, was.priority);
}

/**
 * The fill a source's glyphs show in, for its copy: `currentColor` where the source fills with its own color (so the
 * copy follows a color change live) or is hidden by the fill mask, else the fill it set.
 */
export function sourceFill(parent: Element): string {
  if (parent.hasAttribute(FILL_HIDES)) return 'currentColor';
  const cs = getComputedStyle(parent);
  const fill = cs.webkitTextFillColor;
  return !fill || fill === cs.color ? 'currentColor' : fill;
}
