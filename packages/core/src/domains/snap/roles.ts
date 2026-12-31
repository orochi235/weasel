import { roleMods, roleReader, type ModifierRoles, type ModifierState } from '@weasel-js/routing';
import type { ModSpec } from '@weasel-js/gestures';
import type { SnapMods } from 'interactions/actions/depTypes/snapDep';

/** The modifier roles a snapping action declares. */
export const SNAP_ROLES = {
  'snap.suspend': { label: 'Suspend snapping', keys: ['ctrl'] },
  'snap.constrain': { label: 'Constrain', keys: ['shift'] },
} as const satisfies ModifierRoles;

/** The {@link SNAP_ROLES} keys a snapping action's drag binding lets be held from the press. */
export const SNAP_ROLE_MODS: ModSpec = roleMods(SNAP_ROLES);

/** The angle step `snap.constrain` (Shift) holds a direction to: a line, a
 *  measurement, a rotate, a symmetry axis. 15 degrees. */
export const SNAP_ANGLE_STEP = Math.PI / 12;

/** The step an `'axis'` lock holds a move or an anchor drag to, and Shift a
 *  pen handle: the axes and the diagonals. */
export const SNAP_AXIS_STEP = Math.PI / 4;

const held = roleReader(SNAP_ROLES);

/** The snap roles `ctx` holds. */
export function snapMods(ctx: { roles?: Readonly<Record<string, boolean>>; modifiers: ModifierState }): SnapMods {
  return { suspend: held(ctx, 'snap.suspend'), constrain: held(ctx, 'snap.constrain') };
}
