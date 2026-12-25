/** What {@link watchResize} watches: one element or several. A null or undefined among them is skipped. */
export type ResizeTargets = Element | null | undefined | Iterable<Element | null | undefined>;

// Not by `Symbol.iterator`: a form or a select is an element that iterates its controls.
const isElement = (targets: object): targets is Element => typeof (targets as Element).getBoundingClientRect === 'function';

/**
 * Call `onResize` whenever any of `targets` resizes, with the observer's entries; also once soon after the watch
 * starts for each target with a nonzero observed box. Returns the function that stops watching.
 *
 * The default observes the content box. To hear about padding or border changes that resize only the border box,
 * pass `{ box: 'border-box' }`. To track both boxes, call `watchResize` separately for each.
 *
 * A `ResizeObserver` gives no first report for a target that measures zero: one not rendered (`display: none`,
 * detached) or a non-replaced inline element such as a bare `<span>`, whose observed box is always empty. Nor does
 * anything run where `ResizeObserver` is absent (jsdom, older embedders). A caller that needs a first reading in
 * those cases takes it itself.
 */
export function watchResize(
  targets: ResizeTargets,
  onResize: (entries: readonly ResizeObserverEntry[]) => void,
  options?: ResizeObserverOptions,
): () => void {
  if (typeof ResizeObserver === 'undefined' || targets == null) return () => {};
  const observer = new ResizeObserver((entries) => onResize(entries));
  for (const el of isElement(targets) ? [targets] : targets) if (el) observer.observe(el, options);
  return () => observer.disconnect();
}

/**
 * The physical width and height of `entry`'s border box. `borderBoxSize` measures in the target's logical axes,
 * so in a vertical or sideways writing mode its inline size is the height; this turns them back.
 */
export function borderBoxOf(entry: ResizeObserverEntry): { width: number; height: number } {
  const box = entry.borderBoxSize?.[0];
  if (!box) return { width: entry.contentRect.width, height: entry.contentRect.height };
  const vertical = /^(vertical|sideways)/.test(getComputedStyle(entry.target).writingMode);
  return vertical ? { width: box.blockSize, height: box.inlineSize } : { width: box.inlineSize, height: box.blockSize };
}
