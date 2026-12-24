import type { Contribution } from '../../../contributions/types';
import type { Conflict } from './conflictTies';
import {
  conflictRowsOf, phasesTie, PLATFORMS, rowModifiers, targetsMeet, typesMeet,
  type ConflictRow, type Platform, type RolesByAction,
} from './conflictKeys';
import { pressesOf, pressOn } from './presses';
import { getGestureDescriptor, phaseAtomsOf } from './registry';

/**
 * How `action`, a hotkey-tier entry, shadows `lower`, an entry of a lower tier: one conflict for each of the action's
 * bindings that takes a press one of `lower`'s also matches, which then fires only when the action declines. Tier
 * ranks before specificity, so any press both match counts, whatever either binding's target, modifiers or rank.
 * `skip(i, j, a, b, shared)` leaves out the action's `i`th route-registry row, `a`, against `lower`'s `j`th, `b`, which
 * both take every press in `shared` (`pressOn`): a pair already reported as tying on each of them, or one whose rules
 * never hold together. `roles` are the modifier roles of each action declaring some, read per platform
 * (`conflictRowsOf`); a shadow names the action's modifiers on the first platform it is found on.
 */
export function shadowsOf(
  action: Contribution<unknown>,
  lower: Contribution<unknown>,
  skip: (i: number, j: number, a: ConflictRow, b: ConflictRow, shared: readonly string[]) => boolean = () => false,
  roles?: RolesByAction,
): Conflict[] {
  const below = conflictRowsOf(lower, roles);
  const out: Conflict[] = [];
  conflictRowsOf(action, roles).forEach((a, i) => {
    // A binding that yields is ordered ahead of the one it yields to on purpose.
    if (a.gesture === 'hover' || a.yields) return;
    const platform = shadowedOn(a, i, below, skip);
    if (platform === undefined) return;
    const { phase, gesture, arg, target } = a;
    const modifiers = rowModifiers(a, platform);
    out.push({ phase, phaseAtoms: phaseAtomsOf(a), gesture, arg, target, modifiers, ownerIds: [action.id, lower.id], shadows: true });
  });
  return out;
}

/** The first platform a press reaches `a`, the action's `i`th row, and one of `below` on, that `skip` leaves in. */
function shadowedOn(
  a: ConflictRow, i: number, below: readonly ConflictRow[],
  skip: (i: number, j: number, a: ConflictRow, b: ConflictRow, shared: readonly string[]) => boolean,
): Platform | undefined {
  for (const [j, b] of below.entries()) {
    if (b.gesture === 'hover' || !bothMatch(a, b)) continue;
    const shared = sharedPresses(a, b);
    if (shared.length === 0 || skip(i, j, a, b, shared)) continue;
    return PLATFORMS.find((p) => shared.some((id) => id.startsWith(pressOn(p, { id: '', arg: '', mods: [] }))));
  }
  return undefined;
}

function bothMatch(a: ConflictRow, b: ConflictRow): boolean {
  return a.gesture === b.gesture && targetsMeet(a, b) && typesMeet(a, b) && actionLeadsIn(a.views, b.views) && phasesTie(a, b);
}

const WILD = '*';

/** Whether some view has both bindings live and `a`'s ahead: a binding naming the routed view outranks every tier
 *  (`preferViewScoped`), so one that names it beats the action's that does not. */
function actionLeadsIn(a: readonly (string | null)[] | undefined, b: readonly (string | null)[] | undefined): boolean {
  if (b === undefined) return a === undefined || a.length > 0;
  return a !== undefined && a.some((v) => b.includes(v));
}

/** Every press, on either platform (`pressOn`), that reaches both, with no regard to rank (`pressesOf`). A `*` arg of
 *  a gesture that reads it as every value meets any arg in the same modifier state, on the other's press. */
function sharedPresses(a: ConflictRow, b: ConflictRow): string[] {
  const out = new Set<string>();
  const any = (e: ConflictRow, arg: string): boolean => arg === WILD && wildArg(e);
  for (const platform of PLATFORMS) {
    const theirs = pressesOf(b, platform);
    for (const x of pressesOf(a, platform)) {
      for (const y of theirs) {
        if (x.id === y.id || (x.mods.join() === y.mods.join() && any(b, y.arg))) out.add(pressOn(platform, x));
        else if (x.mods.join() === y.mods.join() && any(a, x.arg)) out.add(pressOn(platform, y));
      }
    }
  }
  return [...out];
}

/** Whether `*` in an entry's arg means every value, as for a drag's button or a wheel's direction, rather than the
 *  literal `*` a key names. */
function wildArg(e: ConflictRow): boolean {
  const values = getGestureDescriptor(e.gesture).arg?.values;
  return Array.isArray(values) && values.includes(WILD);
}
