import { isConfigSegment } from '../configSegment';
import { codecOf, decodeKnob, encodeClearedLeaf, encodeLeafValue, encodeLinkValue, isListedOption, knobDefault, type KnobLeaf } from './knobCodec';
import { type ConfigSchema, type ConfigShape, isConfigBranch, configValueAt, hasConfigPath } from '@weasel-js/labkit/config';
import { isPlainObject } from '@weasel-js/core';
import { isCloneBuiltin, type StoryGlobals, taggedClone } from '../protocol/messages';
import { setOwn, getOwn } from '@weasel-js/registry';
import { GLOBALS_KEY, isForgePath } from '../shell/globals';

/**
 * Forge's URL, as pure functions: `#/<story id>?<params>`. The story and its params share the hash, so the page's
 * own query string stays the host's. A param is a knob — a story arg, addressed by its dotted config path
 * (`look.px`) — unless its name is reserved for the workshop itself.
 */

/** The param a paused playhead is held in, in seconds. */
export const PLAYHEAD_PARAM = 't';

/** Param names that are never knobs. */
export const RESERVED_PARAMS: ReadonlySet<string> = new Set([PLAYHEAD_PARAM]);

/** What a forge hash holds: the story it names, and every param after it, knobs and reserved alike, in order. */
export interface ForgeRoute {
  story: string | null;
  params: Readonly<Record<string, string>>;
}

/** Reads a hash (`location.hash`, with or without its `#`). Anything not in the `#/<id>` form names no story. */
export function parseRoute(hash: string): ForgeRoute {
  const body = hash.startsWith('#') ? hash.slice(1) : hash;
  if (!body.startsWith('/')) return { story: null, params: {} };
  const at = body.indexOf('?');
  const path = at === -1 ? body.slice(1) : body.slice(1, at);
  let story: string | null;
  try {
    story = decodeURIComponent(path) || null;
  } catch {
    story = null;
  }
  const params: Record<string, string> = at === -1 ? {} : Object.fromEntries(new URLSearchParams(body.slice(at + 1)));
  return { story, params };
}

/** The hash for `route`, with its leading `#`. The inverse of `parseRoute`. A lone surrogate, which no URL can
 *  carry, is written as U+FFFD, as `URLSearchParams` writes one in a param. A colon, which a fragment may hold as
 *  it is, is left readable: `#/ui-button:index`. */
export function formatRoute(route: ForgeRoute): string {
  const query = new URLSearchParams(Object.entries(route.params)).toString();
  const story = encodeURIComponent((route.story ?? '').replace(/\p{Cs}/gu, '\uFFFD')).replaceAll('%3A', ':');
  return `#/${story}${query ? `?${query}` : ''}`;
}

/** Whether a param name can be a knob: not reserved and not under one of forge's own config keys (`$globals`). */
export function isKnobParam(name: string): boolean {
  return name !== '' && !RESERVED_PARAMS.has(name) && !isForgePath(name);
}

/** The params that are knobs, with the reserved ones left out. */
export function knobParams(params: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(Object.entries(params).filter(([name]) => isKnobParam(name)));
}

/** The params that are not knobs. Kept as they are when the knobs are rewritten. */
export function reservedParams(params: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(Object.entries(params).filter(([name]) => !isKnobParam(name)));
}

/** One leaf a URL can address: its dotted path, and what its value decodes against. */
export interface KnobPath {
  path: string;
  leaf: KnobLeaf;
}

/** Every leaf of `schema` a param can carry, in schema order, reserved names and keys a dotted path cannot address
 *  (empty, or holding a dot) left out, with branches flattened into dotted paths. */
export function knobPaths(schema: Pick<ConfigSchema<unknown>, 'nodes'>): KnobPath[] {
  const out: KnobPath[] = [];
  const walk = (shape: ConfigShape, at: string): void => {
    for (const [key, entry] of Object.entries(shape)) {
      // An empty key's path would read as its parent's, so like a dotted one it has no param.
      if (!isConfigSegment(key)) continue;
      const path = at === '' ? key : `${at}.${key}`;
      if (isConfigBranch(entry)) walk(entry.children, path);
      else if (codecOf(entry) !== null && isKnobParam(path)) out.push({ path, leaf: entry });
    }
  };
  const own = Object.fromEntries(Object.entries(schema.nodes as ConfigShape).filter(([key]) => !isForgePath(key)));
  walk(own, '');
  return out;
}

/** Whether two knob values are the same value, compared as data: `NaN` is itself, and `0` is `-0`, which no param tells
 *  apart. An object's `undefined` field is absent, but a list's `undefined` member is held. */
export function sameKnob(a: unknown, b: unknown, keepUndefinedFields = false): boolean {
  // Pairs already being compared hold unless something else differs, so a cycle compares as the tree it unrolls to.
  const open = new Map<object, Set<object>>();
  const same = (x: unknown, y: unknown): boolean => {
    if (x === y || (Number.isNaN(x) && Number.isNaN(y))) return true;
    const array = Array.isArray(x);
    if (array ? !Array.isArray(y) : !isPlainObject(x) || !isPlainObject(y) || Array.isArray(y)) {
      return x !== null && y !== null && typeof x === 'object' && typeof y === 'object' &&
        isCloneBuiltin(x) && isCloneBuiltin(y) && same(taggedClone(x, 'contents'), taggedClone(y, 'contents'));
    }
    const xo = x as Record<string, unknown>;
    const yo = y as Record<string, unknown>;
    const against = open.get(xo) ?? new Set<object>();
    if (against.has(yo)) return true;
    open.set(xo, against.add(yo));
    if (array) {
      const xs = x as unknown[];
      const ys = y as unknown[];
      return xs.length === ys.length && Array.from(xs).every((member, i) => same(member, ys[i]));
    }
    const keys = Object.keys(xo).filter((key) => keepUndefinedFields || getOwn(xo, key) !== undefined);
    const others = Object.keys(yo).filter((key) => keepUndefinedFields || getOwn(yo, key) !== undefined);
    return keys.length === others.length && keys.every((key) => Object.hasOwn(yo, key) && same(getOwn(xo, key), getOwn(yo, key)));
  };
  return same(a, b);
}

/** Whether `config` holds `leaf` at `path` cleared: a clearable leaf set to `undefined`, which its default is not. */
export function isClearedKnob(config: unknown, path: string, leaf: KnobLeaf): boolean {
  return leaf.annotations?.clearable === true && knobDefault(leaf) !== undefined && hasConfigPath(config, path) && configValueAt(config, path) === undefined;
}

/** Whether `a` and `b` are the same value of `leaf` as its param carries it: a JSON leaf tells an own `undefined` field
 *  from an absent one, which its param keeps apart, and every other leaf compares as {@link sameKnob} does. */
export const sameLeafValue = (leaf: KnobLeaf, a: unknown, b: unknown): boolean => sameKnob(a, b, codecOf(leaf) === 'json');

/**
 * The knob params for `config`: one per leaf whose value differs from its default, keyed by dotted path, in schema
 * order. A leaf absent from `config` is at its default. A clear uses an empty param unless an enum offers it as a choice.
 */
export function knobsToParams(schema: Pick<ConfigSchema<unknown>, 'nodes'>, config: unknown): Record<string, string> {
  const params: Record<string, string> = {};
  for (const { path, leaf } of knobPaths(schema)) {
    if (isClearedKnob(config, path, leaf)) {
      const encoded = encodeClearedLeaf(leaf);
      if (encoded !== undefined) setOwn(params, path, encoded);
      continue;
    }
    const value = configValueAt(config, path);
    if (value === undefined || sameLeafValue(leaf, value, knobDefault(leaf))) continue;
    const encoded = encodeLeafValue(leaf, value);
    if (encoded !== undefined) setOwn(params, path, encoded);
  }
  return params;
}

/**
 * The knob values `params` sets, by dotted path, each coerced to its leaf's type. A param naming no leaf, a reserved
 * param, and one that does not parse as its leaf's type are left out rather than failing the rest.
 */
export function paramsToKnobs(
  schema: Pick<ConfigSchema<unknown>, 'nodes'>,
  params: Readonly<Record<string, string>>,
): Record<string, unknown> {
  const knobs: Record<string, unknown> = {};
  for (const { path, leaf } of knobPaths(schema)) {
    const raw = getOwn(params, path);
    if (raw === undefined) continue;
    const decoded = decodeKnob(raw, leaf);
    if (decoded) setOwn(knobs, path, decoded.value);
  }
  return knobs;
}

/**
 * A link to a story at a given state, for a host that has no schema to hand: each knob is a dotted path and a value,
 * encoded by its own type. Strings ambiguous with JSON are marked so either kind of reader gets the literal string.
 * `params` adds workshop params, such as `t`.
 */
export function storyHref(
  story: string,
  knobs: Readonly<Record<string, unknown>> = {},
  params: Readonly<Record<string, string>> = {},
): string {
  const encoded: Record<string, string> = {};
  for (const [path, value] of Object.entries(knobs)) {
    const raw = encodeLinkValue(value);
    if (raw !== undefined && isKnobParam(path)) setOwn(encoded, path, raw);
  }
  return formatRoute({ story, params: { ...encoded, ...reservedParams(params) } });
}

/** A param pinning one of the trial's globals is named by the pin's config path, `$globals.<key>`. */
const PIN_PREFIX = `${GLOBALS_KEY}.`;

/** The params pinning a trial's globals to `globals`. Not knobs: they are read once, as the story opens, and dropped. */
export function pinParams(globals: StoryGlobals): Record<string, string> {
  const params: Record<string, string> = {};
  for (const [key, value] of Object.entries(globals)) if (typeof value === 'string') params[`${PIN_PREFIX}${key}`] = value;
  return params;
}

/** `params` without the ones pinning globals. */
export function withoutPins(params: Readonly<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(Object.entries(params).filter(([name]) => !name.startsWith(PIN_PREFIX)));
}

/** The pins `params` sets, by config path: each a value its global's leaf in `schema` offers; any other is left out. */
export function paramsToPins(
  schema: Pick<ConfigSchema<unknown>, 'nodes'>,
  params: Readonly<Record<string, string>>,
): Record<string, string> {
  const group = (schema.nodes as ConfigShape)[GLOBALS_KEY];
  if (!group || !isConfigBranch(group)) return {};
  const pins: Record<string, string> = {};
  for (const [key, leaf] of Object.entries(group.children)) {
    const raw = params[`${PIN_PREFIX}${key}`];
    if (raw === undefined || isConfigBranch(leaf) || !isListedOption(leaf, raw)) continue;
    const decoded = decodeKnob(raw, leaf);
    if (typeof decoded?.value === 'string') pins[`${PIN_PREFIX}${key}`] = decoded.value;
  }
  return pins;
}

export { encodeKnob } from './encodeKnob';
export { decodeKnob, knobDefault, type KnobLeaf } from './knobCodec';
