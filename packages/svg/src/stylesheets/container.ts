/**
 * `@container` size queries, answered against one container of a known size.
 *
 * A parse lays nothing out, so the only box it knows the size of is the root
 * `<svg>`'s: the viewport the media environment already carries.
 */

import { getOwn } from '@weasel-js/registry';
import { ConditionSyntaxError, evaluateCondition } from './condition';
import { nameOf, splitTopLevel } from './cssScan';
import { cssTokens } from './cssTokens';
import { evaluateFeature } from './featureTest';
import type { SvgMediaEnvironment } from './media';
import { INLINE_FEATURES, SIZE_FEATURES, type Feature } from './mediaFeatures';

/** An element that declared itself a size container, and its box. */
export interface QueryContainer {
  readonly names: readonly string[];
  /** `inline-size` answers queries on the inline axis alone. */
  readonly type: 'size' | 'inline-size';
  readonly width: number;
  readonly height: number;
  /** Its computed font size in px, which an `em` or a `rem` in a query is of: the container is the root. */
  readonly fontSize: number;
}

const WIDE = /^(?:inherit|initial|unset|revert|revert-layer)$/i;
const TYPES = /^(?:normal|(?:inline-)?size|scroll-state|(?:inline-)?size\s+scroll-state|scroll-state\s+(?:inline-)?size)$/i;
/** Names a condition would read as its own words. */
const RESERVED = /^(?:none|and|or|not)$/i;

/** The `container` shorthand as the `container-name` and `container-type` it sets;
 *  a type it leaves out is `normal`, as CSS resets it. Null where it is not a name and at most one type. */
export function containerLonghands(value: string): [string, string][] | null {
  const parts = splitTopLevel(value, '/').map((part) => part.trim());
  const [name, type] = parts;
  if (parts.length === 1 && WIDE.test(name)) return [['container-name', name], ['container-type', name]];
  if (parts.length > 2 || parts.some((part) => part === '' || WIDE.test(part))) return null;
  return [['container-name', name], ['container-type', type ?? 'normal']];
}

/** Whether CSS drops `prop: value` for a container longhand. False for any other property. */
export function isContainerLonghandInvalid(prop: string, value: string): boolean {
  const v = value.trim();
  if (WIDE.test(v)) return false;
  if (prop === 'container-type') return !TYPES.test(v);
  if (prop !== 'container-name' || v.toLowerCase() === 'none') return false;
  return splitTopLevel(v.replace(/\s+/g, ' '), ' ').some((word) => {
    const name = nameOf(word);
    return !name || name.quoted || WIDE.test(word) || RESERVED.test(word);
  });
}

/** Whether `prop: value`, valid CSS, is a container longhand {@link queryContainerOf} reads as asked. */
export function isContainerLonghandRead(prop: string, value: string): boolean {
  const word = value.trim().toLowerCase();
  return word !== 'inherit' && (prop === 'container-name' || (prop === 'container-type' && !word.includes('scroll-state')));
}

/**
 * The size container the root is, sized by `media`'s viewport and with the
 * computed font size `fontSize`, or `null` when its `container-type` is not
 * `size` or `inline-size`. `declared` reads a
 * cascaded property of the root, the `container` shorthand already expanded.
 */
export function queryContainerOf(
  declared: (prop: string) => string | undefined, media: SvgMediaEnvironment, fontSize: number,
): QueryContainer | null {
  const type = (declared('container-type') ?? '').trim().toLowerCase();
  if (type !== 'size' && type !== 'inline-size') return null;
  const names = [...cssTokens(declared('container-name') ?? '')]
    .filter((t) => t.kind === 'ident' && t.value.toLowerCase() !== 'none').map((t) => t.value);
  return { names, type, width: media.width, height: media.height, fontSize };
}

/**
 * Whether an `@container` prelude, a comma-separated list of
 * `[<name>] <condition>` queries, holds for `container`: it holds when any
 * query in the list does. A named query needs the container to declare that name. The
 * condition takes the size features (`width`, `height`, `inline-size`,
 * `block-size`, `aspect-ratio`, `orientation`) in either syntax. A query
 * testing any other feature does not hold, whatever else it tests; a style
 * query is unknown, and an empty query is invalid.
 */
export function containerQueryHolds(prelude: string, container: QueryContainer | null): boolean {
  if (!container) return false;
  return splitTopLevel(prelude, ',').some((query) => oneQueryHolds(query, container));
}

function oneQueryHolds(query: string, container: QueryContainer): boolean {
  let condition = query;
  const [first, second] = [...cssTokens(query)].filter((t) => t.kind !== 'space');
  if (first?.kind === 'ident' && first.value.toLowerCase() !== 'not') {
    if (!container.names.includes(first.value)) return false;
    if (!second) return true;
    condition = query.slice(first.end);
  }
  const features = container.type === 'size' ? SIZE_FEATURES : INLINE_FEATURES;
  // CSS looks for a container that can answer every feature the query names, and the root is the only one there is.
  let answerable = true;
  const feature = (name: string): Feature<QueryContainer> | undefined => {
    const f = getOwn(features, name);
    if (!f) answerable = false;
    return f;
  };
  const ctx = { feature, env: container, fontPx: container.fontSize };
  try {
    return evaluateCondition(condition, { paren: (inner) => evaluateFeature(inner, ctx), fn: () => null }) === true && answerable;
  } catch (e) {
    if (e instanceof ConditionSyntaxError) return false;
    throw e;
  }
}
