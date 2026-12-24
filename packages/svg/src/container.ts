/**
 * `@container` size queries, answered against one container of a known size.
 *
 * A parse lays nothing out, so the only box it knows the size of is the root
 * `<svg>`'s: the viewport the media environment already carries.
 */

import { nameOf, splitTopLevel } from './cssScan';
import { DEFAULT_MEDIA_ENVIRONMENT, evaluateMediaQuery, type SvgMediaEnvironment } from './media';

/** An element that declared itself a size container, and its box. */
export interface QueryContainer {
  readonly names: readonly string[];
  /** `inline-size` answers queries on the inline axis alone. */
  readonly type: 'size' | 'inline-size';
  readonly width: number;
  readonly height: number;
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
 * The size container the root is, sized by `media`'s viewport, or `null` when
 * its `container-type` is not `size` or `inline-size`. `declared` reads a
 * cascaded property of the root, the `container` shorthand already expanded.
 */
export function queryContainerOf(
  declared: (prop: string) => string | undefined, media: SvgMediaEnvironment,
): QueryContainer | null {
  const type = (declared('container-type') ?? '').trim().toLowerCase();
  if (type !== 'size' && type !== 'inline-size') return null;
  const names = (declared('container-name') ?? '').trim().split(/\s+/)
    .filter((n) => n !== '' && n.toLowerCase() !== 'none');
  return { names, type, width: media.width, height: media.height };
}

const NAME = /^(-?[a-zA-Z_\u0080-￿][\w\u0080-￿-]*)(?![\w(-])\s*/;
/** Features of the block axis, which an `inline-size` container cannot answer. */
const BLOCK_AXIS = /\b(?:height|block-size|aspect-ratio|orientation)\b/;
/** Media features a container is never asked: evaluating them would answer for the device. */
const NOT_A_SIZE_FEATURE = /\b(?:device-|resolution|color|monochrome|prefers-|update|hover|pointer)/;

/**
 * Whether an `@container` prelude, a comma-separated list of
 * `[<name>] <condition>` queries, holds for `container`: it holds when any
 * query in the list does. A named query needs the container to declare that name. The
 * condition takes the size features (`width`, `height`, `inline-size`,
 * `block-size`, `aspect-ratio`, `orientation`) in either syntax; a style
 * query, or anything else it cannot answer, does not hold.
 */
export function containerQueryHolds(prelude: string, container: QueryContainer | null): boolean {
  if (!container) return false;
  return splitTopLevel(prelude, ',').some((query) => oneQueryHolds(query, container));
}

function oneQueryHolds(query: string, container: QueryContainer): boolean {
  let condition = query.trim();
  const named = NAME.exec(condition);
  if (named && named[1].toLowerCase() !== 'not') {
    if (!container.names.includes(named[1])) return false;
    condition = condition.slice(named[0].length);
  }
  condition = condition.toLowerCase();
  if (NOT_A_SIZE_FEATURE.test(condition)) return false;
  if (container.type === 'inline-size' && BLOCK_AXIS.test(condition)) return false;
  // SVG text runs horizontally, so the inline axis is the width.
  const physical = condition.replace(/\binline-size\b/g, 'width').replace(/\bblock-size\b/g, 'height');
  return evaluateMediaQuery(physical, {
    ...DEFAULT_MEDIA_ENVIRONMENT, width: container.width, height: container.height,
  });
}
