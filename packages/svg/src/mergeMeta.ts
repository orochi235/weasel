/** Merging two namespace bags, as an export adds a consumer's own to the scene's. */

import { getOwn, setOwn } from '@weasel-js/registry';

import type { NamespaceMeta, NamespacedElement, NamespacedRef } from './types';

type Bucket = NamespaceMeta[string];

/** A reference to an element by the prefix of the bucket holding it. */
type Qualified = { readonly prefix: string; readonly name: string; readonly index: number };

/** A reference to each of `elements`, grouped by name: the order a bucket with no `content` is written in. */
const refsOf = (elements: Record<string, NamespacedElement[]> | undefined): NamespacedRef[] =>
  Object.entries(elements ?? {}).flatMap(([child, list]) => list.map((_, index) => ({ child, index })));

const qualify = (prefix: string, ref: NamespacedRef): Qualified => {
  const colon = ref.child.indexOf(':');
  return colon < 0
    ? { prefix, name: ref.child, index: ref.index }
    : { prefix: ref.child.slice(0, colon), name: ref.child.slice(colon + 1), index: ref.index };
};

const spansPrefixes = (content: readonly NamespacedRef[] | undefined): boolean =>
  content?.some((ref) => ref.child.includes(':')) ?? false;

/** Every element of `meta` once, in the order export writes them: each list spanning prefixes, then each bucket's
 *  own order. */
function sequenceOf(meta: NamespaceMeta): Qualified[] {
  const out: Qualified[] = [];
  const seen = new Set<string>();
  const add = (q: Qualified): void => {
    const key = `${q.prefix}\u0000${q.name}\u0000${q.index}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(q);
  };
  for (const [prefix, bucket] of Object.entries(meta)) {
    if (spansPrefixes(bucket.content)) for (const ref of bucket.content!) add(qualify(prefix, ref));
  }
  for (const [prefix, bucket] of Object.entries(meta)) {
    if (spansPrefixes(bucket.content)) continue;
    for (const ref of bucket.content ?? refsOf(bucket.elements)) add(qualify(prefix, ref));
  }
  return out;
}

/**
 * `a` and `b` together, each prefix's attributes and elements merged, `b`'s winning by name. The order is kept:
 * `a`'s, less what it lists of a name `b` replaced, then `b`'s. Where either side orders elements across
 * prefixes, the result holds one list across prefixes, on the bucket of its first element, so `b`'s elements
 * follow all of `a`'s whichever buckets they sit in.
 */
export function mergeMeta(a: NamespaceMeta, b: NamespaceMeta | undefined): NamespaceMeta {
  if (!b) return a;
  const replaced = (q: Qualified): boolean => {
    const elements = getOwn(b, q.prefix)?.elements;
    return elements !== undefined && getOwn(elements, q.name) !== undefined;
  };
  const prefixes = new Set([...Object.keys(a), ...Object.keys(b)]);
  const across = Object.values(a).some((x) => spansPrefixes(x.content)) || Object.values(b).some((x) => spansPrefixes(x.content));
  const sequence = across ? [...sequenceOf(a).filter((q) => !replaced(q)), ...sequenceOf(b)] : [];
  const out: NamespaceMeta = {};
  for (const prefix of prefixes) {
    const have = getOwn(a, prefix);
    const add = getOwn(b, prefix);
    let content: NamespacedRef[];
    if (across) {
      content = sequence[0]?.prefix === prefix
        ? sequence.map((q) => ({ child: q.prefix === prefix ? q.name : `${q.prefix}:${q.name}`, index: q.index }))
        : [];
    } else {
      const ordered = have?.content !== undefined || add?.content !== undefined;
      const kept = (have?.content ?? (ordered ? refsOf(have?.elements) : [])).filter((ref) => !replaced(qualify(prefix, ref)));
      content = [...kept, ...(add?.content ?? (ordered ? refsOf(add?.elements) : []))];
    }
    const bucket: Bucket = {
      ...(have?.attrs || add?.attrs ? { attrs: { ...have?.attrs, ...add?.attrs } } : {}),
      ...(have?.elements || add?.elements ? { elements: { ...have?.elements, ...add?.elements } } : {}),
      ...(content.length > 0 ? { content } : {}),
    };
    setOwn(out, prefix, bucket);
  }
  return out;
}
