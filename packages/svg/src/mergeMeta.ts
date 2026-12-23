/** Merging two namespace bags, as an export adds a consumer's own to the scene's. */

import { getOwn, setOwn } from '@weasel-js/registry';

import type { NamespaceMeta, NamespacedElement, NamespacedRef } from './types';

type Bucket = NamespaceMeta[string];

/** A reference to each of `elements`, grouped by name: the order a bucket with no `content` is written in. */
const refsOf = (elements: Record<string, NamespacedElement[]> | undefined): NamespacedRef[] =>
  Object.entries(elements ?? {}).flatMap(([child, list]) => list.map((_, index) => ({ child, index })));

/**
 * `a` and `b` together, each prefix's attributes and elements merged, `b`'s winning by name. Each bucket's
 * order is kept: `a`'s, less what it lists of a name `b` replaced, then `b`'s.
 */
export function mergeMeta(a: NamespaceMeta, b: NamespaceMeta | undefined): NamespaceMeta {
  if (!b) return a;
  const replaced = (prefix: string, ref: NamespacedRef): boolean => {
    const colon = ref.child.indexOf(':');
    const [target, name] = colon < 0 ? [prefix, ref.child] : [ref.child.slice(0, colon), ref.child.slice(colon + 1)];
    const elements = getOwn(b, target)?.elements;
    return elements !== undefined && getOwn(elements, name) !== undefined;
  };
  const out: NamespaceMeta = {};
  for (const prefix of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const have = getOwn(a, prefix);
    const add = getOwn(b, prefix);
    const ordered = have?.content !== undefined || add?.content !== undefined;
    const kept = (have?.content ?? (ordered ? refsOf(have?.elements) : [])).filter((ref) => !replaced(prefix, ref));
    const content = [...kept, ...(add?.content ?? (ordered ? refsOf(add?.elements) : []))];
    const bucket: Bucket = {
      ...(have?.attrs || add?.attrs ? { attrs: { ...have?.attrs, ...add?.attrs } } : {}),
      ...(have?.elements || add?.elements ? { elements: { ...have?.elements, ...add?.elements } } : {}),
      ...(content.length > 0 ? { content } : {}),
    };
    setOwn(out, prefix, bucket);
  }
  return out;
}
