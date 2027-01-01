import { cloneElement, Fragment, isValidElement, type ReactElement, type ReactNode } from 'react';
import { createPart } from '@weasel-js/registry';
import type { FontWeightStep, LabelRun } from '@weasel-js/ui-logic';

/** The text a React node renders: its strings, numbers and bigints, through elements' children and any iterable, in
 *  order. A host element its props hide (`hidden`, or an inline `display: 'none'`) renders none; `aria-hidden` text
 *  is still drawn and counts. A label measured for layout is read this way. */
export function nodeText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') return String(node);
  if (isValidElement<{ children?: ReactNode }>(node)) return hiddenHost(node) ? '' : nodeText(node.props.children);
  if (isIterable(node)) return Array.from(node, nodeText).join('');
  return '';
}

/** The font a stretch of text is set in, as the elements around it change the label's. */
interface RunFont {
  readonly weight: readonly FontWeightStep[];
  readonly italic: boolean;
}

/** The text of `node` as {@link nodeText} reads it, split into the runs a change of font marks: `b` and `strong` set
 *  theirs `bolder`, `i` and `em` italic, and an inline `fontWeight` or `fontStyle` its own. `undefined` where all of
 *  it is in the label's own font. A font a class sets cannot be seen from props. */
export function nodeRuns(node: ReactNode): LabelRun[] | undefined {
  const runs: LabelRun[] = [];
  walkRuns(node, { weight: [], italic: false }, runs);
  return runs.some((r) => r.weight || r.italic) ? runs : undefined;
}

function walkRuns(node: ReactNode, font: RunFont, out: LabelRun[]): void {
  if (typeof node === 'string' || typeof node === 'number' || typeof node === 'bigint') {
    const text = String(node);
    const last = out.at(-1);
    if (last && sameFont(last, font)) out[out.length - 1] = { ...last, text: last.text + text };
    else out.push({ text, ...(font.weight.length > 0 ? { weight: font.weight } : {}), ...(font.italic ? { italic: true } : {}) });
    return;
  }
  if (isValidElement<{ children?: ReactNode }>(node)) {
    if (!hiddenHost(node)) walkRuns(node.props.children, fontIn(node, font), out);
    return;
  }
  if (isIterable(node)) for (const child of node) walkRuns(child, font, out);
}

const sameFont = (run: LabelRun, font: RunFont): boolean =>
  (run.italic ?? false) === font.italic && (run.weight ?? []).join() === font.weight.join();

/** The font inside `node`, a host element, given the font around it: its tag's default style, then its inline one. */
function fontIn(node: ReactElement, around: RunFont): RunFont {
  if (typeof node.type !== 'string') return around;
  let weight: readonly FontWeightStep[] = node.type === 'b' || node.type === 'strong' ? [...around.weight, 'bolder'] : around.weight;
  let italic = node.type === 'i' || node.type === 'em' ? true : around.italic;
  const style = (node.props as { style?: { fontWeight?: unknown; fontStyle?: unknown } | null }).style;
  const italicStyle = fontKeyword(style?.fontStyle);
  const set = fontKeyword(style?.fontWeight);
  // An inline weight replaces the tag's own, so `bolder` and `lighter` step from the weight around the element.
  if (set === 'inherit') weight = around.weight;
  else if (set === 'bolder' || set === 'lighter') weight = [...around.weight, set];
  else if (set === 'bold') weight = [700];
  else if (set === 'normal') weight = [400];
  else if (typeof set === 'number' || (typeof set === 'string' && set.trim() !== '' && Number.isFinite(Number(set)))) {
    weight = [Number(set)];
  }
  if (italicStyle === 'inherit') italic = around.italic;
  else if (italicStyle === 'italic' || italicStyle === 'oblique') italic = true;
  else if (italicStyle === 'normal') italic = false;
  return { weight, italic };
}

function fontKeyword(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  const keyword = value.trim().toLowerCase();
  if (keyword === 'initial') return 'normal';
  if (keyword === 'unset') return 'inherit';
  return keyword;
}

/** The name of the first component element in `node` (any type but a host tag or a fragment), whose rendered text
 *  {@link nodeText} cannot see, or `undefined` where it sees all of it. Normalize single-use children with reusableNode first. */
export function opaqueElementIn(node: ReactNode): string | undefined {
  if (isIterable(node)) {
    for (const child of node) {
      const found = opaqueElementIn(child);
      if (found !== undefined) return found;
    }
    return undefined;
  }
  if (!isValidElement<{ children?: ReactNode }>(node) || hiddenHost(node)) return undefined;
  const { type } = node;
  if (typeof type === 'string' || type === Fragment) return opaqueElementIn(node.props.children);
  const named = type as { displayName?: string; name?: string };
  return named.displayName || named.name || 'component';
}

/** What a single-use iterable read as, kept for the iterable so every later read (a measure, a draw, a repeated
 *  render of the same state) gets the same array rather than a spent iterator. */
const readOnce = createPart((iterable: Iterable<ReactNode>): ReactNode[] => Array.from(iterable, reusableNode));

/** An iterable whose iterator is itself, as a generator's is: reading it spends it. */
const isSingleUse = (iterable: Iterable<ReactNode>): boolean => (iterable[Symbol.iterator]() as unknown) === iterable;

/** `node` with any single-use iterable in it (a generator) read into an array, so it can be read more than once: for
 *  its text, and again to render it. A single-use iterable reads as the same array every time it is given, wherever
 *  it is read first; a collection that can be iterated again, such as a `Set`, is read afresh each time. */
export function reusableNode(node: ReactNode): ReactNode {
  if (isValidElement<{ children?: ReactNode }>(node) && (typeof node.type === 'string' || node.type === Fragment)) {
    const children = reusableNode(node.props.children);
    return children === node.props.children ? node : cloneElement(node, { children });
  }
  if (Array.isArray(node)) {
    const children = node.map(reusableNode);
    return children.some((child, index) => child !== node.at(index)) ? children : node;
  }
  if (!isIterable(node)) return node;
  return isSingleUse(node) ? readOnce(node) : Array.from(node, reusableNode);
}

/** Whether `node` is a host element its own props keep from rendering: `hidden` set, or an inline
 *  `display: 'none'`. Hiding by class is not visible from props. */
function hiddenHost(node: ReactElement): boolean {
  if (typeof node.type !== 'string') return false;
  const { hidden, style } = node.props as { hidden?: unknown; style?: { display?: unknown } | null };
  return hidden === true || style?.display === 'none';
}

const isIterable = (node: unknown): node is Iterable<ReactNode> =>
  typeof node === 'object' && node !== null && typeof (node as { [Symbol.iterator]?: unknown })[Symbol.iterator] === 'function';
