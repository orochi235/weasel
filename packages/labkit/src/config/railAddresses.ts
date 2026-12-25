import {
  isPrefLeaf,
  isPrefScope,
  PREF_ELSE,
  type PrefAlias,
  type PrefGroup,
  type PrefLeaf,
  type PrefNumber,
  type PrefObject,
  type PrefScopeSpec,
  type PrefSection,
  type PrefUnion,
  prefChildrenOf,
  prefLeafLacks,
} from '@weasel-js/prefs';
import { configValueAt, ownAt, setOwn } from './path';

/** A path's translation, or `undefined` where it has none. */
export type PathMap = (path: string) => string | undefined;

/**
 * The rail path each config path in `group` is drawn at, as a lookup: a path is placed under the node drawn for the
 * longest of its prefixes, which for a field is its leaf. `undefined` for a path nothing drawn holds: one of `over`,
 * an admitted selector, a node hidden, or one under a group none of whose drawn children holds it.
 */
export function railPathMap(group: PrefGroup, pathAt: (railPath: string) => string): PathMap {
  // Parents first, so a section's group, which stands for its parent's config path, never claims it.
  const drawn = new Map<string, { rail: string; leaf: boolean }>();
  const visit = (node: PrefGroup, at: string): void => {
    for (const [key, child] of Object.entries(node.children)) {
      const rail = at === '' ? key : `${at}.${key}`;
      const config = pathAt(rail);
      if (!drawn.has(config)) drawn.set(config, { rail, leaf: isPrefLeaf(child) });
      if (!isPrefLeaf(child)) visit(child, rail);
    }
  };
  visit(group, '');
  return (path) => {
    for (let at = path; at !== ''; at = at.includes('.') ? at.slice(0, at.lastIndexOf('.')) : '') {
      const found = drawn.get(at);
      // A group holds only the children drawn in it: a path under one that none of them holds is drawn nowhere.
      if (found !== undefined && (at === path || found.leaf))
        return found.rail + path.slice(at.length);
    }
    return undefined;
  };
}

/** `paths`, config paths, as paths within the rail, leaving out any nothing drawn holds. */
export function railPathsOf(paths: ReadonlySet<string>, toRail: PathMap): ReadonlySet<string> {
  const out = new Set<string>();
  for (const path of paths) {
    const rail = toRail(path);
    if (rail !== undefined) out.add(rail);
  }
  return out;
}

/** `value` with every split value in it keyed by its selector's path as `map` gives it, or as it was where `map`
 *  gives none. */
export function withScopesMapped(value: unknown, map: PathMap): unknown {
  if (!isPrefScope(value)) return value;
  const $in: Record<string, unknown> = {};
  for (const [option, held] of Object.entries(value.$in))
    setOwn($in, option, withScopesMapped(held, map));
  const out: Record<string, unknown> = { $by: map(value.$by) ?? value.$by, $in };
  if (Object.hasOwn(value, PREF_ELSE))
    setOwn(out, PREF_ELSE, withScopesMapped(value[PREF_ELSE], map));
  return out;
}

/** `leaf` with each leaf inside it, its fields at any depth, a union's variants' fields and a list's or a map's item,
 *  replaced by `each` of it. */
export function withInnerLeaves(leaf: PrefLeaf, each: (inner: PrefLeaf) => PrefLeaf): PrefLeaf {
  if (prefLeafLacks(leaf) !== undefined) return leaf;
  const members = (held: PrefSection['members']): PrefSection['members'] => {
    const out: PrefSection['members'] = {};
    for (const [key, child] of Object.entries(held))
      setOwn(
        out,
        key,
        isPrefLeaf(child) ? each(child) : { ...child, members: members(child.members) },
      );
    return out;
  };
  if (leaf.kind === 'object')
    return { ...leaf, children: members(prefChildrenOf(leaf as PrefObject)) } as PrefLeaf;
  if (leaf.kind === 'union') {
    const variants: PrefUnion['variants'] = {};
    for (const [key, variant] of Object.entries((leaf as PrefUnion).variants))
      setOwn(variants, key, { ...variant, children: members(prefChildrenOf(variant)) });
    return { ...leaf, variants } as PrefLeaf;
  }
  const { item } = leaf as { item?: PrefLeaf };
  if ((leaf.kind === 'list' || leaf.kind === 'map') && item !== undefined)
    return { ...leaf, item: each(item) } as PrefLeaf;
  return leaf;
}

/** The selectors of every split in `value`, at any depth, into `out`. */
export function selectorsIn(value: unknown, out: Set<string>): void {
  if (!isPrefScope(value)) return;
  out.add(value.$by);
  for (const held of Object.values(value.$in)) selectorsIn(held, out);
  if (Object.hasOwn(value, PREF_ELSE)) selectorsIn(value[PREF_ELSE], out);
}

/** The config paths `leaf` names, in it and in every leaf inside it: an alias's target and a split's selectors,
 *  declared or in a value the schema gives. A bound's are a function's to say, and not among them. */
export function namedPaths(leaf: PrefLeaf, out = new Set<string>()): Set<string> {
  if (leaf.kind === 'alias') out.add((leaf as PrefAlias).of);
  const { scopes, defaultScope, auto } = leaf as {
    scopes?: readonly PrefScopeSpec[];
    defaultScope?: unknown;
    auto?: { value?: unknown };
  };
  for (const { selector, overrides } of scopes ?? []) {
    out.add(selector);
    if (overrides !== undefined && !Array.isArray(overrides))
      for (const value of Object.values(overrides)) selectorsIn(value, out);
  }
  selectorsIn(defaultScope, out);
  selectorsIn(auto?.value, out);
  withInnerLeaves(leaf, (inner) => {
    namedPaths(inner, out);
    return inner;
  });
  return out;
}

/** `leaf` with every config path it names, an alias's target, a split value's selectors and the paths a bound
 *  reads, named as the rail draws it, in it and in every leaf inside it. A bound reads a path the rail draws
 *  nothing at from `config`. */
function railLeaf(leaf: PrefLeaf, toRail: PathMap, config: Record<string, unknown>): PrefLeaf {
  const out: Record<string, unknown> = { ...leaf };
  if (leaf.kind === 'alias') {
    const { of } = leaf as PrefAlias;
    out.of = toRail(of) ?? of;
  }
  const { scopes, defaultScope, auto } = leaf as {
    scopes?: readonly PrefScopeSpec[];
    defaultScope?: unknown;
    auto?: { value?: unknown };
  };
  if (scopes) out.scopes = scopes.map((s) => railScope(s, toRail));
  if (defaultScope !== undefined) out.defaultScope = withScopesMapped(defaultScope, toRail);
  if (auto?.value !== undefined)
    out.auto = { ...auto, value: withScopesMapped(auto.value, toRail) };
  if (leaf.kind === 'number') {
    const { minAt, maxAt } = leaf as PrefNumber;
    // The form asks a bound with a reader of its own paths; the bound names config paths.
    const read = (r: (path: string) => unknown) => (path: string) => {
      const rail = toRail(path);
      return rail === undefined ? configValueAt(config, path) : r(rail);
    };
    if (minAt) out.minAt = (r: (path: string) => unknown) => minAt(read(r));
    if (maxAt) out.maxAt = (r: (path: string) => unknown) => maxAt(read(r));
  }
  return withInnerLeaves(out as unknown as PrefLeaf, (inner) => railLeaf(inner, toRail, config));
}

/** A scope declaration with its selector, and the selectors of each value its overrides give, as the rail draws them. */
function railScope(scope: PrefScopeSpec, toRail: PathMap): PrefScopeSpec {
  const { selector, overrides } = scope;
  const out: PrefScopeSpec = { ...scope, selector: toRail(selector) ?? selector };
  if (overrides !== undefined && !Array.isArray(overrides)) {
    const mapped: Record<string, unknown> = {};
    for (const [option, value] of Object.entries(overrides))
      setOwn(mapped, option, withScopesMapped(value, toRail));
    out.overrides = mapped;
  }
  return out;
}

/**
 * Every leaf of `group` and its value in `values`, which mirrors it, with the config paths they name named as the
 * rail draws them, in place: `group` and `values` are the rail's own. A path the rail draws nothing at, in `over`
 * or an admitted selector, is left as it is, and a bound reads it from `config`.
 */
export function addressRail(
  group: PrefGroup,
  values: Record<string, unknown>,
  toRail: PathMap,
  config: Record<string, unknown>,
): void {
  for (const [key, child] of Object.entries(group.children)) {
    const held = ownAt(values, key);
    if (!isPrefLeaf(child)) {
      if (held !== null && typeof held === 'object')
        addressRail(child, held as Record<string, unknown>, toRail, config);
      continue;
    }
    setOwn(group.children, key, railLeaf(child, toRail, config));
    if (held !== undefined) setOwn(values, key, withScopesMapped(held, toRail));
  }
}
