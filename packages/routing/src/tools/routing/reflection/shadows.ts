import type { Contribution } from '../../../contributions/types';
import type { Conflict } from './conflictTies';
import { phasesTie, PLATFORMS, targetsMeet, typesMeet, type Platform } from './conflictKeys';
import { pressesOf } from './presses';
import { buildRouteRegistry, getGestureDescriptor, phaseAtomsOf, type RegistryEntry } from './registry';

/**
 * How `action`, a hotkey-tier entry, shadows `lower`, an entry of a lower tier: one conflict for each of the action's
 * bindings that takes a press one of `lower`'s also matches, which then fires only when the action declines. Tier
 * ranks before specificity, so any press both match counts, whatever either binding's target, modifiers or rank.
 * `skip(i, j, a, b)` leaves out the action's `i`th route-registry row, `a`, against `lower`'s `j`th, `b`: a pair already
 * reported, or one whose rules never hold together.
 */
export function shadowsOf(
  action: Contribution<unknown>,
  lower: Contribution<unknown>,
  skip: (i: number, j: number, a: RegistryEntry, b: RegistryEntry) => boolean = () => false,
): Conflict[] {
  const below = buildRouteRegistry([lower]);
  const out: Conflict[] = [];
  buildRouteRegistry([action]).forEach((a, i) => {
    // A binding that yields is ordered ahead of the one it yields to on purpose.
    if (a.gesture === 'hover' || a.yields) return;
    if (!below.some((b, j) => b.gesture !== 'hover' && !skip(i, j, a, b) && bothMatch(a, b))) return;
    const { phase, gesture, arg, target, modifiers } = a;
    out.push({ phase, phaseAtoms: phaseAtomsOf(a), gesture, arg, target, modifiers, ownerIds: [action.id, lower.id], shadows: true });
  });
  return out;
}

function bothMatch(a: RegistryEntry, b: RegistryEntry): boolean {
  return a.gesture === b.gesture && targetsMeet(a, b) && typesMeet(a, b) && actionLeadsIn(a.views, b.views)
    && phasesTie(a, b) && PLATFORMS.some((p) => pressesMeet(a, b, p));
}

const WILD = '*';

/** Whether some view has both bindings live and `a`'s ahead: a binding naming the routed view outranks every tier
 *  (`preferViewScoped`), so one that names it beats the action's that does not. */
function actionLeadsIn(a: readonly (string | null)[] | undefined, b: readonly (string | null)[] | undefined): boolean {
  if (b === undefined) return a === undefined || a.length > 0;
  return a !== undefined && a.some((v) => b.includes(v));
}

/** Whether some press on `platform` reaches both, with no regard to rank (`pressesOf`). A `*` arg of a gesture
 *  that reads it as every value meets any arg in the same modifier state. */
function pressesMeet(a: RegistryEntry, b: RegistryEntry, platform: Platform): boolean {
  const theirs = pressesOf(b, platform);
  const ids = new Set(theirs.map((y) => y.id));
  const any = (e: RegistryEntry, arg: string): boolean => arg === WILD && wildArg(e);
  return pressesOf(a, platform).some((x) => ids.has(x.id) || theirs.some((y) =>
    x.mods.join() === y.mods.join() && (any(a, x.arg) || any(b, y.arg))));
}

/** Whether `*` in an entry's arg means every value, as for a drag's button or a wheel's direction, rather than the
 *  literal `*` a key names. */
function wildArg(e: RegistryEntry): boolean {
  const values = getGestureDescriptor(e.gesture).arg?.values;
  return Array.isArray(values) && values.includes(WILD);
}
