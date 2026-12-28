import { getOwn } from '@weasel-js/registry';
import type { NamespaceMeta, NamespacedElement, NamespacedRef } from '../types';

/** A reference to an element by the prefix of the bucket holding it. */
export type Qualified = { readonly prefix: string; readonly name: string; readonly index: number };

/** A reference to each of `elements`, grouped by name: the order a bucket with no `content` is written in. */
export const refsOf = (elements: Record<string, NamespacedElement[]> | undefined): NamespacedRef[] =>
  Object.entries(elements ?? {}).flatMap(([child, list]) => list.map((_, index) => ({ child, index })));

export const qualify = (prefix: string, ref: NamespacedRef): Qualified => {
  const colon = ref.child.indexOf(':');
  return colon < 0
    ? { prefix, name: ref.child, index: ref.index }
    : { prefix: ref.child.slice(0, colon), name: ref.child.slice(colon + 1), index: ref.index };
};

export const spansPrefixes = (content: readonly NamespacedRef[] | undefined): boolean =>
  content?.some((ref) => ref.child.includes(':')) ?? false;

type Occurrence = Qualified & { element: NamespacedElement };

/** Every element of `meta` once, in the order export writes them: each list spanning prefixes, then each bucket's
 *  own order. */
export function sequenceOf(meta: NamespaceMeta, prefixes: Iterable<string>): Occurrence[] {
  const out: Occurrence[] = [];
  const seen = new Set<string>();
  const add = (q: Qualified): void => {
    const key = `${q.prefix}\u0000${q.name}\u0000${q.index}`;
    const element = getOwn(getOwn(meta, q.prefix)?.elements, q.name)?.[q.index];
    if (!element || seen.has(key)) return;
    seen.add(key);
    out.push({ ...q, element });
  };
  for (const [prefix, bucket] of Object.entries(meta)) {
    if (spansPrefixes(bucket.content)) for (const ref of bucket.content!) add(qualify(prefix, ref));
  }
  for (const prefix of prefixes) {
    const bucket = getOwn(meta, prefix);
    if (!bucket || spansPrefixes(bucket.content)) continue;
    for (const ref of bucket.content ?? refsOf(bucket.elements)) add(qualify(prefix, ref));
  }
  return out;
}
