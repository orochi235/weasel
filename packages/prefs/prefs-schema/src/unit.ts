// Pref units written by weasel's unit catalog.

import {
  isPrefLinearUnit, prefUnit as kernelPrefUnit, resolvePrefUnit as kernelResolvePrefUnit, type PrefLinearUnit, type PrefNumberUnit,
  type ResolvedPrefUnit as KernelResolvedPrefUnit,
} from '@weasel-js/prefs-kernel';
import { decimal, unitScale, unitSymbol, type Display, type Unit, type UnitSystem } from '@weasel-js/quantity';

/** A unit of either form as the functions that convert and format with it. Its `suffix` is the text a field
 *  shows, the catalog's form of the one written: `'deg'` and `'°'` both show `°`, and text the catalog does not know
 *  shows as given. */
export interface ResolvedPrefUnit extends KernelResolvedPrefUnit {
  /** How a field shows the display number, where the unit fixes its places. */
  display?: Display;
}

/** How to convert and format with `unit`, whichever form it was written in. */
export function resolvePrefUnit(unit: PrefNumberUnit): ResolvedPrefUnit {
  const resolved = kernelResolvePrefUnit(unit, (suffix, compact) => unitSymbol(suffix, { compact }).text);
  if (!isPrefLinearUnit(unit) || resolved.places === undefined) return resolved;
  return { ...resolved, display: decimal({ places: resolved.places, grouping: false }) };
}

/**
 * A display unit built from a `UnitSystem`: values are stored in the
 * system's base and shown in `display`, rounded to `places` decimal places when
 * given, and every unit in the system is accepted as typed text. `display` may be any spelling the catalog knows of a
 * unit the system carries. `suffix` defaults to the unit's name and is accepted too, as the display unit even where a
 * unit of the system has that name. Every unit of a system is linear, so what comes back is data.
 */
export function prefUnit(
  system: UnitSystem,
  display: Unit,
  opts?: { places?: number; suffix?: string; compact?: boolean },
): PrefLinearUnit {
  return kernelPrefUnit(system, display, opts, unitScale);
}
