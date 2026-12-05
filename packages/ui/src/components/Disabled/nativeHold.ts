import type { ReactElement, ReactNode } from 'react';
import type { ControlAccess } from '@weasel-js/ui-logic';
import { useControlAccess, useDisabledAccess, type HoldProps } from './Disabled';
import { describedBy, useHoldReason } from './HoldReason';

/** The attributes a held native control takes. */
export interface NativeHoldAttrs {
  disabled?: boolean;
  'aria-disabled'?: true;
  'aria-readonly'?: true;
  'data-disabled'?: '';
  'aria-describedby'?: string;
}

/** What {@link useNativeHold} gives a control drawn as a native element. */
export interface NativeHold {
  /** How the control responds. */
  access: ControlAccess;
  /** Spread onto the native element. Disabled with no reason is native `disabled`; held for a reason it stays
   *  focusable, `aria-disabled` and `data-disabled`; read-only is `aria-readonly`. */
  attrs: NativeHoldAttrs;
  /** Whether the control must drop every change: it is disabled or read-only. */
  refuses: boolean;
  /** Wraps the control so it shows its reason in a tooltip. */
  wrap(node: ReactNode): ReactElement;
}

/** A native control's hold, from its own props and the scopes around it. `aria-readonly` is left off for a role
 *  that does not take it; pass `readonlyRole: false` there. A button whose press makes a change passes
 *  `changes: true`, and read-only marks it as disabled. A control read-only does not hold at all, one that only
 *  looks, passes `readOnly: false`, and neither read-only's marks nor its reason reach it. */
export function useNativeHold(
  own: HoldProps & { 'aria-describedby'?: string },
  { readonlyRole = true, changes = false, readOnly = true }: { readonlyRole?: boolean; changes?: boolean; readOnly?: boolean } = {},
): NativeHold {
  const any = useControlAccess(own);
  const disabledOnly = useDisabledAccess(own);
  const access = readOnly ? any : disabledOnly;
  const reason = useHoldReason(access.reason);
  const attrs: NativeHoldAttrs = { 'aria-describedby': describedBy(own['aria-describedby'], reason.describedBy) };
  if (access.state === 'disabled' || (changes && access.state === 'readOnly')) {
    if (access.reachable) Object.assign(attrs, { 'aria-disabled': true, 'data-disabled': '' });
    else attrs.disabled = true;
  } else if (access.state === 'readOnly' && readonlyRole) attrs['aria-readonly'] = true;
  return { access, attrs, refuses: access.state !== 'enabled', wrap: reason.wrap };
}
