import type { Contribution } from '../../../contributions/types';
import type { Conflict } from './conflictTies';
import { argKeysOf, chordArgsOf, modifierTieKeys, phasesTie, PLATFORMS, targetKey, typesMeet, type Platform } from './conflictKeys';
import { buildRouteRegistry, getGestureDescriptor, type RegistryEntry } from './registry';

/**
 * How `action`, a hotkey-tier entry, shadows `lower`, an entry of a lower tier: one conflict for each of the action's
 * bindings that takes a press one of `lower`'s also matches, which then fires only when the action declines. Tier
 * ranks before specificity, so any press both match counts, whatever either binding's target, modifiers or rank.
 * `skip(i, j)` leaves out the action's `i`th route-registry row against `lower`'s `j`th, a pair already reported.
 */
export function shadowsOf(
  action: Contribution<unknown>,
  lower: Contribution<unknown>,
  skip: (i: number, j: number) => boolean = () => false,
): Conflict[] {
  const below = buildRouteRegistry([lower]);
  const out: Conflict[] = [];
  buildRouteRegistry([action]).forEach((a, i) => {
    // A binding that yields is ordered ahead of the one it yields to on purpose.
    if (a.gesture === 'hover' || a.yields) return;
    if (!below.some((b, j) => b.gesture !== 'hover' && !skip(i, j) && bothMatch(a, b))) return;
    const { phase, gesture, arg, target, modifiers } = a;
    out.push({ phase, gesture, arg, target, modifiers, ownerIds: [action.id, lower.id], shadows: true });
  });
  return out;
}

function bothMatch(a: RegistryEntry, b: RegistryEntry): boolean {
  return a.gesture === b.gesture && targetsMeet(a, b) && actionLeadsIn(a.views, b.views)
    && typesMeet(a, b) && phasesTie(a, b) && PLATFORMS.some((p) => pressesMeet(a, b, p));
}

const WILD = '*';

/** An untargeted binding matches on every target; two named ones only on the same one. */
function targetsMeet(a: RegistryEntry, b: RegistryEntry): boolean {
  const ta = targetKey(a);
  const tb = targetKey(b);
  return ta === '' || tb === '' || ta === WILD || tb === WILD || ta === tb;
}

/** Whether some view has both bindings live and `a`'s ahead: a binding naming the routed view outranks every tier
 *  (`preferViewScoped`), so one that names it beats the action's that does not. */
function actionLeadsIn(a: readonly (string | null)[] | undefined, b: readonly (string | null)[] | undefined): boolean {
  if (b === undefined) return a === undefined || a.length > 0;
  return a !== undefined && a.some((v) => b.includes(v));
}

/** Each arg and modifier state a binding takes a press in on `platform`, with no regard to rank. */
function pressesOf(e: RegistryEntry, platform: Platform): { arg: string; held: string }[] {
  const held = (chord: boolean): string[] => modifierTieKeys(e, platform, chord).map((k) => k.slice(0, k.lastIndexOf(':')));
  return [
    ...argKeysOf(e).flatMap((arg) => held(false).map((h) => ({ arg, held: h }))),
    ...chordArgsOf(e).flatMap((arg) => held(true).map((h) => ({ arg, held: h }))),
  ];
}

function pressesMeet(a: RegistryEntry, b: RegistryEntry, platform: Platform): boolean {
  const theirs = pressesOf(b, platform);
  const any = (e: RegistryEntry, arg: string): boolean => arg === WILD && wildArg(e);
  return pressesOf(a, platform).some((x) => theirs.some((y) =>
    x.held === y.held && (x.arg === y.arg || any(a, x.arg) || any(b, y.arg))));
}

/** Whether `*` in an entry's arg means every value, as for a drag's button or a wheel's direction, rather than the
 *  literal `*` a key names. */
function wildArg(e: RegistryEntry): boolean {
  const values = getGestureDescriptor(e.gesture).arg?.values;
  return Array.isArray(values) && values.includes(WILD);
}
