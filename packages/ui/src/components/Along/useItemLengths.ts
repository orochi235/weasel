import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { layoutWidth } from './layoutWidth';
import { compositeKey } from '@weasel-js/registry';
import { cssPx, useLatest, watchResize } from '@weasel-js/react';

const same = (a: ReadonlyMap<string, number>, b: ReadonlyMap<string, number>): boolean =>
  a.size === b.size && [...a].every(([key, length]) => b.get(key) === length);

/** The key a child of a run's root is laid under, or null for a child that is not on the run. */
export type RunKeyOf = (child: Element) => string | null;

/** The elements under a run's root that may lie on it, in run order. Default: the root's own children. */
export type RunItemsOf = (root: HTMLElement) => Iterable<Element>;

const childrenOf: RunItemsOf = (root) => root.children;

/** A resize observer and the items it watches. */
export interface Watch {
  observer: ResizeObserver;
  watched: Set<Element>;
}

/** Points `watch` at `items`: each one newly there observed, each one gone since unobserved. Each is watched by its
 *  border box, the box its measured width spans, so padding or a border changing alone still reads again. */
export function rewatch(watch: Watch, items: Iterable<Element>): void {
  const seen = new Set(items);
  for (const child of watch.watched) if (!seen.has(child)) watch.observer.unobserve(child);
  for (const child of seen) if (!watch.watched.has(child)) watch.observer.observe(child, { box: 'border-box' });
  watch.watched = seen;
}

/**
 * The lengths of `el`'s items read into `known`, which keeps those of items no longer drawn while `keys` still names
 * them and lets go of the rest, each item then watched and any that left unwatched.
 */
function read(el: HTMLElement | null, keyOf: RunKeyOf, itemsOf: RunItemsOf, keys: readonly string[], known: Map<string, number>, watch: Watch | null): ReadonlyMap<string, number> {
  const keep = new Set(keys);
  const seen = new Set<Element>();
  for (const child of el === null ? [] : itemsOf(el)) {
    const key = keyOf(child);
    if (key === null || !('offsetWidth' in child)) continue;
    known.set(key, layoutWidth(child as HTMLElement));
    keep.add(key);
    seen.add(child);
  }
  for (const key of known.keys()) if (!keep.has(key)) known.delete(key);
  if (watch !== null) rewatch(watch, seen);
  return new Map(known);
}

/**
 * Each item's untransformed width under `root`, by the key `keyOf` reads off it: an item tipped along a curve keeps
 * its layout width. Measured after every commit, before the
 * paint, and again when one resizes; an item off the line keeps the length it last had on it while `keys` names it.
 * A change to `keys` starts watching afresh, letting go of items no longer drawn. `keyOf` and `itemsOf` must keep their identity across
 * renders.
 */
export function useItemLengths(root: RefObject<HTMLElement | null>, keys: readonly string[], keyOf: RunKeyOf, itemsOf: RunItemsOf = childrenOf): ReadonlyMap<string, number> {
  const known = useRef(new Map<string, number>());
  const watch = useRef<Watch | null>(null);
  const [lengths, setLengths] = useState<ReadonlyMap<string, number>>(() => new Map());
  const signature = compositeKey(keys);
  const named = useLatest(keys);

  // A part like a bar's More button comes and goes with what fits, which no key says, so every commit looks again.
  useLayoutEffect(() => {
    const measure = (): void => {
      const next = read(root.current, keyOf, itemsOf, named.current, known.current, watch.current);
      setLengths((prev) => (same(prev, next) ? prev : next));
    };
    measure();
  });

  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return;
    const measure = (): void => {
      const next = read(root.current, keyOf, itemsOf, named.current, known.current, watch.current);
      setLengths((prev) => (same(prev, next) ? prev : next));
    };
    watch.current = { observer: new ResizeObserver(measure), watched: new Set() };
    measure();
    return () => {
      watch.current?.observer.disconnect();
      watch.current = null;
    };
  }, [root, signature, keyOf, itemsOf, named]);
  return lengths;
}

/** Calls `read` when an attribute changes on `el` or an ancestor, as a theme or density switch does: what its computed
 *  style may follow. Answers the stop. */
export function watchStyled(el: Element, read: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const styled = new MutationObserver(read);
  for (let at: Element | null = el; at !== null; at = at.parentElement) styled.observe(at, { attributes: true });
  return () => styled.disconnect();
}

/**
 * The gap `root`'s stylesheet sets between two items along its line, read after every commit, when it resizes, and when
 * an attribute changes on it or an ancestor, as a theme or density switch does.
 */
export function useRunGap(root: RefObject<HTMLElement | null>): number {
  const [gap, setGap] = useState(0);
  const measure = (): void => {
    const el = root.current;
    if (el !== null) setGap(gapPx(el));
  };
  const latest = useLatest(measure);
  useLayoutEffect(() => latest.current());
  useLayoutEffect(() => {
    const el = root.current;
    if (el === null) return;
    const read = (): void => latest.current();
    const stop = watchResize(el, read);
    const unstyled = watchStyled(el, read);
    return () => {
      stop();
      unstyled();
    };
  }, [root, latest]);
  return gap;
}

/** The px `el`'s `column-gap` comes to: a percentage is of its content box's width, as a straight row resolves it. */
function gapPx(el: HTMLElement): number {
  const style = getComputedStyle(el);
  const gap = style.columnGap;
  if (!gap.trim().endsWith('%')) return cssPx(gap);
  const content = el.clientWidth - cssPx(style.paddingLeft) - cssPx(style.paddingRight);
  return (cssPx(gap) / 100) * Math.max(0, content);
}
