import { cssPx } from './cssPx';

/** What {@link watchResize} watches: one element or several. A null or undefined among them is skipped. */
export type ResizeTargets = Element | null | undefined | Iterable<Element | null | undefined>;

// Not by `Symbol.iterator`: a form or a select is an element that iterates its controls.
const isElement = (targets: object): targets is Element => typeof (targets as Element).getBoundingClientRect === 'function';

/**
 * `observer.observe(el, options)`, unless `el` is in a document with no window, which never lays anything out: a
 * `<template>`'s content, where React Aria renders a second, hidden copy of a collection's children (a Tabs', a
 * ListBox's), or a parsed document. Chrome still reports such an element, as 0×0, at a depth counted from its
 * fragment. One observed while another delivery is under way, as when windease lays out a pane's contents from its
 * zone's callback, is no deeper than the target being delivered, so it is skipped and raised as a ResizeObserver loop.
 */
export function observeLaidOut(observer: ResizeObserver, el: Element, options?: ResizeObserverOptions): void {
  if (el.ownerDocument.defaultView === null) return;
  if (options) observer.observe(el, options);
  else observer.observe(el);
}

/**
 * Call `onResize` whenever any of `targets` resizes, with the observer's entries; also once soon after the watch
 * starts for each target with a nonzero observed box. Returns the function that stops watching.
 *
 * The default observes the content box. To hear about padding or border changes that resize only the border box,
 * pass `{ box: 'border-box' }`. To track both boxes, call `watchResize` separately for each.
 *
 * A `ResizeObserver` gives no first report for a target that measures zero: one not rendered (`display: none`,
 * detached) or a non-replaced inline element such as a bare `<span>`, whose observed box is always empty. A target in
 * a document with no window, such as a `<template>`'s content, is not watched at all, since it can never be laid out
 * there. Nor does anything run where `ResizeObserver` is absent (jsdom, older embedders). A caller that needs a first
 * reading in those cases takes it itself.
 */
export function watchResize(
  targets: ResizeTargets,
  onResize: (entries: readonly ResizeObserverEntry[]) => void,
  options?: ResizeObserverOptions,
): () => void {
  if (typeof ResizeObserver === 'undefined' || targets == null) return () => {};
  const observer = new ResizeObserver((entries) => onResize(entries));
  for (const el of isElement(targets) ? [targets] : targets) if (el) observeLaidOut(observer, el, options);
  return () => observer.disconnect();
}

function borderBoxWithoutSize({ target, contentRect }: ResizeObserverEntry): { width: number; height: number } {
  // Counts a scrollbar, which the content box and the edges below leave out. An SVG element has none of its own.
  const { offsetWidth, offsetHeight } = target as HTMLElement;
  if (offsetWidth > 0 || offsetHeight > 0) return { width: offsetWidth, height: offsetHeight };
  const css = getComputedStyle(target);
  const edges = (...sides: string[]): number => sides.reduce((sum, side) => sum + cssPx(side), 0);
  return {
    width: contentRect.width + edges(css.paddingLeft, css.paddingRight, css.borderLeftWidth, css.borderRightWidth),
    height: contentRect.height + edges(css.paddingTop, css.paddingBottom, css.borderTopWidth, css.borderBottomWidth),
  };
}

/**
 * The physical width and height of `entry`'s border box. `borderBoxSize` measures in the target's logical axes,
 * so in a vertical or sideways writing mode its inline size is the height; this turns them back. An entry without it,
 * as an older browser gives, is answered from the target, to the whole pixel where it is an HTML element.
 */
export function borderBoxOf(entry: ResizeObserverEntry): { width: number; height: number } {
  const box = entry.borderBoxSize?.[0];
  if (!box) return borderBoxWithoutSize(entry);
  const vertical = /^(vertical|sideways)/.test(getComputedStyle(entry.target).writingMode);
  return vertical ? { width: box.blockSize, height: box.inlineSize } : { width: box.inlineSize, height: box.blockSize };
}
