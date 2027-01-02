import { lengthInRoot, toRoot, type Unit, type UnitScope } from '@weasel-js/quantity';
import { isPrefLeaf, prefLeafLacks, type PrefSection, isBuiltinPref, type PrefLeaf, prefUnit, type PrefLinearUnit } from '@weasel-js/prefs-schema';

/**
 * The display unit of a length, or with `measure: 'position'` a position, stored in world units and shown where `scopes`
 * (starting with the root, as `sceneUnitScopes` answers) enclose it: shown in
 * `display` of the innermost scope's system, its base by default, with every
 * unit of that system accepted as typed text. A scope's `scale` converts what
 * is shown and typed; what is stored stays in world units. Only a position takes
 * a scope's or a display unit's offset: a length is as long wherever zero sits.
 */
export function unitScopedPrefUnit(
  scopes: readonly UnitScope[],
  opts?: { measure?: 'length' | 'position'; display?: Unit; places?: number; suffix?: string; compact?: boolean },
): PrefLinearUnit {
  const inner = scopes.at(-1);
  if (!inner) throw new Error('unitScopedPrefUnit: scopes is empty; pass at least the root scope');
  const { system } = inner;
  const own = prefUnit(system, opts?.display ?? system.base, {
    ...(opts?.places === undefined ? {} : { places: opts.places }),
    ...(opts?.suffix === undefined ? {} : { suffix: opts.suffix }),
    ...(opts?.compact ? { compact: true } : {}),
  });
  // `toRoot` is affine: world = inner * k + toRoot(0). `k` is composed rather than differenced, which a large offset would swamp.
  const k = lengthInRoot(scopes);
  const offset = opts?.measure === 'position' ? (own.offset ?? 0) * k + toRoot(0, scopes) : 0;
  const { offset: _, ...rest } = own;
  return { ...rest, scale: own.scale * k, ...(offset === 0 ? {} : { offset }) };
}

/**
 * `leaf` as a surface showing it where `scopes` enclose the value draws it:
 * a number leaf that has a `measure` and names no `unit` of its
 * own takes {@link unitScopedPrefUnit}'s, and so does each one an object leaf's
 * children, or a list's, a map's or a union's entries, hold. Every surface
 * showing a scene node's fields reads its leaves through this. The same leaf
 * comes back where nothing changes, and with no scopes.
 */
export function prefLeafInUnitScopes<L extends PrefLeaf>(leaf: L, scopes: readonly UnitScope[] | undefined): L {
  if (!scopes || scopes.length === 0) return leaf;
  const l = leaf as PrefLeaf;
  if (isBuiltinPref(l) && l.kind === 'number' && l.measure !== undefined && !l.unit) {
    return { ...leaf, unit: unitScopedPrefUnit(scopes, { measure: l.measure }) };
  }
  if (!isBuiltinPref(l) || prefLeafLacks(l) !== undefined) return leaf;
  if (l.kind === 'object') {
    const children = membersInScopes(l.children, scopes);
    return children === l.children ? leaf : { ...leaf, children };
  }
  if (l.kind === 'list' || l.kind === 'map') {
    // An app-defined renderer's list or map may declare no item.
    if ((l as { item?: PrefLeaf }).item === undefined) return leaf;
    const item = prefLeafInUnitScopes(l.item, scopes);
    return item === l.item ? leaf : { ...leaf, item };
  }
  if (l.kind === 'union') {
    let changed = false;
    const variants = Object.fromEntries(Object.entries(l.variants).map(([key, v]) => {
      const next = prefLeafInUnitScopes(v, scopes);
      if (next !== v) changed = true;
      return [key, next];
    }));
    return changed ? { ...leaf, variants } : leaf;
  }
  return leaf;
}

function membersInScopes(
  members: Record<string, PrefLeaf | PrefSection>, scopes: readonly UnitScope[],
): Record<string, PrefLeaf | PrefSection> {
  let changed = false;
  const out = Object.fromEntries(Object.entries(members).map(([key, m]) => {
    const next = isPrefLeaf(m) ? prefLeafInUnitScopes(m, scopes) : sectionInScopes(m, scopes);
    if (next !== m) changed = true;
    return [key, next];
  }));
  return changed ? out : members;
}

function sectionInScopes(section: PrefSection, scopes: readonly UnitScope[]): PrefSection {
  const members = membersInScopes(section.members as Record<string, PrefLeaf | PrefSection>, scopes);
  return members === section.members ? section : { ...section, members };
}
