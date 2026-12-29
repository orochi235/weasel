/** Merging two namespace bags, as an export adds a consumer's own to the scene's. */

import { getOwn, setOwn } from '@weasel-js/registry';

import type { NamespaceMeta, NamespacedRef } from '../types';

import { qualify, refsOf, sequenceOf, spansPrefixes, type Qualified } from './metaOrder';

type Bucket = NamespaceMeta[string];

/**
 * `a` and `b` together, each prefix's attributes and elements merged, `b`'s winning by name. The order is kept:
 * `a`'s, less what it lists of a name `b` replaced, then `b`'s. Where either side orders elements across
 * prefixes, the result holds one list across prefixes, on the bucket of its first element, so `b`'s elements
 * follow all of `a`'s whichever buckets they sit in.
 */
export function mergeMeta(a: NamespaceMeta, b: NamespaceMeta | undefined, namespaces?: Record<string, string>): NamespaceMeta {
  if (!b) return a;
  const replaced = (q: Qualified): boolean => {
    const elements = getOwn(b, q.prefix)?.elements;
    return elements !== undefined && getOwn(elements, q.name) !== undefined;
  };
  const prefixes = new Set([...Object.keys(a), ...Object.keys(b)]);
  const across = Object.values(a).some((x) => spansPrefixes(x.content)) || Object.values(b).some((x) => spansPrefixes(x.content));
  const declared = Object.keys(namespaces ?? {});
  const ordered = new Set([...declared, ...prefixes]);
  const sequence = across ? [...sequenceOf(a, ordered).filter((q) => !replaced(q)), ...sequenceOf(b, ordered)] : [];
  if (namespaces) sequence.sort((x, y) => Number(getOwn(namespaces, y.prefix) !== undefined) - Number(getOwn(namespaces, x.prefix) !== undefined));
  const out: NamespaceMeta = {};
  for (const prefix of prefixes) {
    const have = getOwn(a, prefix);
    const add = getOwn(b, prefix);
    // An empty list stated is an order too, one that writes none of the bucket's elements (`metaElementsXml`).
    let content: NamespacedRef[] | undefined;
    const elements = have?.elements || add?.elements ? { ...have?.elements, ...add?.elements } : undefined;
    if (across) {
      content = sequence[0]?.prefix === prefix
        ? sequence.map((q) => ({ child: q.prefix === prefix ? q.name : `${q.prefix}:${q.name}`, index: q.index }))
        // A later bucket's elements are all in the first's list, so its own lists none of them.
        : elements ? [] : undefined;
    } else if (have?.content !== undefined || add?.content !== undefined) {
      const kept = (have?.content ?? refsOf(have?.elements)).filter((ref) => !replaced(qualify(prefix, ref)));
      content = [...kept, ...(add?.content ?? refsOf(add?.elements))];
    }
    const bucket: Bucket = {
      ...(have?.attrs || add?.attrs ? { attrs: { ...have?.attrs, ...add?.attrs } } : {}),
      ...(elements ? { elements } : {}),
      ...(content !== undefined ? { content } : {}),
    };
    setOwn(out, prefix, bucket);
  }
  return out;
}
