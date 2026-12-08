import {
  isPrefLeaf,
  isPrefScope,
  PREF_ELSE,
  type PrefAlias,
  type PrefGroup,
  type PrefLeaf,
  type PrefNumber,
  type PrefScopeSpec,
} from '@weasel-js/prefs';
import { ownAt, setOwn } from './path';

/** A path's translation, or `undefined` where it has none. */
export type PathMap = (path: string) => string | undefined;

/**
 * The rail path each config path in `group` is drawn at, as a lookup: a path is placed under the node drawn for the
 * longest of its prefixes, which for a field is its leaf. `undefined` for a path nothing drawn holds: one of `over`,
 * an admitted selector, or a node hidden.
 */
export function railPathMap(group: PrefGroup, pathAt: (railPath: string) => string): PathMap {
  // Parents first, so a section's group, which stands for its parent's config path, never claims it.
  const drawn = new Map<string, string>();
  const visit = (node: PrefGroup, at: string): void => {
    for (const [key, child] of Object.entries(node.children)) {
      const rail = at === '' ? key : `${at}.${key}`;
      const config = pathAt(rail);
      if (!drawn.has(config)) drawn.set(config, rail);
      if (!isPrefLeaf(child)) visit(child, rail);
    }
  };
  visit(group, '');
  return (path) => {
    for (let at = path; at !== ''; at = at.includes('.') ? at.slice(0, at.lastIndexOf('.')) : '') {
      const rail = drawn.get(at);
      if (rail !== undefined) return rail + path.slice(at.length);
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
    setOwn(out, PREF_ELSE, withScopesMapped(ownAt(value, PREF_ELSE), map));
  return out;
}

/** `leaf` with every config path it names, an alias's target, a split value's selectors and the paths a bound
 *  reads, named as the rail draws it. */
function railLeaf(leaf: PrefLeaf, toRail: PathMap): PrefLeaf {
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
  if (scopes)
    out.scopes = scopes.map((s) => ({ ...s, selector: toRail(s.selector) ?? s.selector }));
  if (defaultScope !== undefined) out.defaultScope = withScopesMapped(defaultScope, toRail);
  if (auto?.value !== undefined)
    out.auto = { ...auto, value: withScopesMapped(auto.value, toRail) };
  if (leaf.kind === 'number') {
    const { minAt, maxAt } = leaf as PrefNumber;
    // The form asks a bound with a reader of its own paths; the bound names config paths.
    const read = (r: (path: string) => unknown) => (path: string) => r(toRail(path) ?? path);
    if (minAt) out.minAt = (r: (path: string) => unknown) => minAt(read(r));
    if (maxAt) out.maxAt = (r: (path: string) => unknown) => maxAt(read(r));
  }
  return out as unknown as PrefLeaf;
}

/**
 * Every leaf of `group` and its value in `values`, which mirrors it, with the config paths they name named as the
 * rail draws them, in place: `group` and `values` are the rail's own. A path the rail draws nothing at, in `over`
 * or an admitted selector, is left as it is.
 */
export function addressRail(
  group: PrefGroup,
  values: Record<string, unknown>,
  toRail: PathMap,
): void {
  for (const [key, child] of Object.entries(group.children)) {
    const held = ownAt(values, key);
    if (!isPrefLeaf(child)) {
      if (held !== null && typeof held === 'object')
        addressRail(child, held as Record<string, unknown>, toRail);
      continue;
    }
    setOwn(group.children, key, railLeaf(child, toRail));
    if (held !== undefined) setOwn(values, key, withScopesMapped(held, toRail));
  }
}
