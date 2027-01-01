import type { Quantity } from './quantity';
import { convertUnitValue, entryScale, formatUnit, resolveUnit, resolveUnitLength, type FormatUnitOptions, type Unit, type UnitEntry, type UnitSystem, type UnitValue } from './units';

/**
 * A unit system nested in another: a sub-assembly drawn in millimeters inside
 * a scene measured in inches. Values inside are read against `system`, and
 * `scale` converts at the boundary.
 */
export interface UnitScope {
  system: UnitSystem;
  /** What one of this scope's base units is worth in the enclosing scope's
   *  base units. Absent is 1. The outermost scope's scale is ignored. */
  scale?: UnitEntry;
  /** How large the scope's frame is drawn in the enclosing one: a drawer's
   *  plan inset at 0.4 says 0.4. It declares a magnification that something
   *  else draws (a scale `transform` on the node), so a length measured on
   *  screen can be divided back to its true size. Absent is 1. */
  drawnAt?: number;
}

/** How large the innermost scope's frame is drawn in the outermost's: every
 *  `drawnAt` of `scopes`, multiplied. */
export function magnificationOf(scopes: readonly UnitScope[]): number {
  let m = 1;
  for (const scope of scopes) m *= scope.drawnAt ?? 1;
  return m;
}

/** A boundary converts as a unit entry does, decimal rounding of its offset included. */
const BASE = { factor: 1, offset: 0 };

const boundariesOf = (scopes: readonly UnitScope[]): readonly UnitScope[] => scopes.slice(1);

/** A measure in the innermost scope's base units, in the outermost's. `scopes` runs outermost first. */
export function toRoot(base: number, scopes: readonly UnitScope[]): number {
  let n = base;
  const boundaries = boundariesOf(scopes);
  for (let i = boundaries.length - 1; i >= 0; i--) {
    n = convertUnitValue(n, entryScale(boundaries[i]!.scale ?? 1), BASE);
  }
  return n;
}

/** What one innermost base unit of length is worth in the outermost scope's base units: every nested scope's factor,
 *  multiplied. A length or a size has no offset, which {@link toRoot} adds for a position; and taking
 *  `toRoot(1) - toRoot(0)` loses it to rounding beside a large offset. `scopes` runs outermost first. */
export function lengthInRoot(scopes: readonly UnitScope[]): number {
  let n = 1;
  for (const scope of boundariesOf(scopes)) n *= entryScale(scope.scale ?? 1).factor;
  return n;
}

/** The inverse of {@link toRoot}: an outermost-scope measure in the innermost scope's base units. */
export function fromRoot(rootBase: number, scopes: readonly UnitScope[]): number {
  let n = rootBase;
  for (const scope of boundariesOf(scopes)) n = convertUnitValue(n, BASE, entryScale(scope.scale ?? 1));
  return n;
}

/**
 * Resolve `v` where it was written — against the innermost scope's unit
 * system, so `ft` inside a metric sub-assembly is an error rather than a
 * silent inch measure — and return it in the outermost scope's base units.
 * For a position: every offset on the way out is added. A width, a spacing,
 * or any other size goes through {@link resolveScopedLength}.
 */
export function resolveScoped(v: UnitValue | Quantity, scopes: readonly UnitScope[]): number {
  return toRoot(resolveUnit(v, scopes[scopes.length - 1]?.system), scopes);
}

/** {@link resolveScoped} for a length: `v` scaled by its unit and by every scope, with no offset added, so 10 long
 *  stays 10 long wherever the scope's zero sits. */
export function resolveScopedLength(v: UnitValue | Quantity, scopes: readonly UnitScope[]): number {
  return resolveUnitLength(v, scopes[scopes.length - 1]?.system) * lengthInRoot(scopes);
}

/** A position in the outermost scope's base units, as text in a unit of the innermost scope. */
export function formatScoped(
  rootBase: number,
  displayUnit: Unit,
  scopes: readonly UnitScope[],
  opts?: FormatUnitOptions,
): string {
  const inner = scopes[scopes.length - 1];
  if (inner === undefined) throw new Error('formatScoped: scopes is empty; pass at least the root scope');
  return formatUnit(fromRoot(rootBase, scopes), displayUnit, inner.system, opts);
}

/** How {@link scopesOf} reads a tree it knows nothing else about. */
export interface ScopeTree<Id> {
  parentOf(id: Id): Id | null | undefined;
  /** The scope `id` declares for what it holds, when it declares one. */
  scopeOf(id: Id): UnitScope | undefined;
  /** Count `id`'s own scope too — for a value written inside it rather than
   *  one that places it in its parent. Default false. */
  inclusive?: boolean;
}

/**
 * The scopes enclosing `id`, outermost first, under `root`: what
 * {@link resolveScoped} takes for a value that positions `id`, and
 * {@link resolveScopedLength} for one that sizes it. A
 * node's own scope covers its children, not itself, unless `inclusive`.
 */
export function scopesOf<Id>(id: Id, root: UnitScope, tree: ScopeTree<Id>): UnitScope[] {
  const inner: UnitScope[] = [];
  const seen = new Set<Id>();
  let at: Id | null | undefined = tree.inclusive ? id : tree.parentOf(id);
  while (at !== null && at !== undefined) {
    if (seen.has(at)) throw new Error(`scopesOf: the parent chain from '${String(id)}' loops back to '${String(at)}'`);
    seen.add(at);
    const scope = tree.scopeOf(at);
    if (scope) inner.push(scope);
    at = tree.parentOf(at);
  }
  return [root, ...inner.reverse()];
}
