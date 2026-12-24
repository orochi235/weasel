import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';
import { controlAccess, nestHold, NO_HOLD, type ControlAccess, type Hold } from '@weasel-js/ui-logic';
import './held.css';

const DisabledContext = createContext<Hold>(NO_HOLD);
const ReadOnlyContext = createContext<Hold>(NO_HOLD);

/**
 * What every kit component that is or holds a control takes. On a container it disables everything inside it, the
 * way `<fieldset disabled>` does: it is sugar for wrapping the content in {@link Disabled}.
 */
export interface DisableableProps {
  /** Disables it, and everything inside it. `false` adds nothing: it cannot re-enable a control inside a disabled
   *  scope. */
  disabled?: boolean;
  /** Why it is disabled. Given, a disabled control stays focusable and hoverable, ignores presses, and its tooltip
   *  and description say why; without one anywhere it is natively disabled. Beats a scope's reason. */
  disabledReason?: string;
}

/**
 * What every kit component that is or holds a value control takes. Read-only keeps a value visible, focusable,
 * selectable, and copyable, and refuses changes. On a container it is sugar for wrapping the content in
 * {@link ReadOnly}.
 */
export interface ReadOnlyProps {
  /** Makes it, and everything inside it, read-only. `false` adds nothing. Disabled wins over it. */
  readOnly?: boolean;
  /** Why it is read-only, read in its tooltip and description. Beats a scope's reason. */
  readOnlyReason?: string;
}

/** {@link DisableableProps} and {@link ReadOnlyProps} together. */
export type HoldProps = DisableableProps & ReadOnlyProps;

/** Props for {@link Disabled}. */
export interface DisabledScopeProps {
  /** Whether the scope disables what is inside it. Default `true`. */
  when?: boolean;
  /** Why, for every control inside that gives no nearer reason. */
  reason?: string;
  children?: ReactNode;
}

/**
 * Disables every kit control inside it. Any enclosing scope that is on disables everything within, and an inner
 * `disabled={false}` adds nothing. The nearest reason wins, and a control's own `disabledReason` beats the scope's.
 */
export function Disabled({ when = true, reason, children }: DisabledScopeProps): ReactElement {
  const outer = useContext(DisabledContext);
  const hold = useMemo(() => nestHold(outer, when, reason), [outer, when, reason]);
  return <DisabledContext.Provider value={hold}>{children}</DisabledContext.Provider>;
}

/** Props for {@link ReadOnly}. */
export type ReadOnlyScopeProps = DisabledScopeProps;

/** Makes every kit value control inside it read-only, by the same rule as {@link Disabled}. */
export function ReadOnly({ when = true, reason, children }: ReadOnlyScopeProps): ReactElement {
  const outer = useContext(ReadOnlyContext);
  const hold = useMemo(() => nestHold(outer, when, reason), [outer, when, reason]);
  return <ReadOnlyContext.Provider value={hold}>{children}</ReadOnlyContext.Provider>;
}

/** Lifts every scope around it, for a control a held container keeps live, as a held `TokenPanel` keeps its sections
 *  folding. The package does not export it. */
export function Unheld({ children }: { children?: ReactNode }): ReactElement {
  return (
    <DisabledContext.Provider value={NO_HOLD}>
      <ReadOnlyContext.Provider value={NO_HOLD}>{children}</ReadOnlyContext.Provider>
    </DisabledContext.Provider>
  );
}

/** Whether a control is disabled, by its own props or a {@link Disabled} scope around it, and why. */
export function useDisabled(own?: DisableableProps): { disabled: boolean; reason: string | undefined } {
  const hold = nestHold(useContext(DisabledContext), own?.disabled, own?.disabledReason);
  return { disabled: hold.on, reason: hold.reason };
}

/** Whether a control is read-only, by its own props or a {@link ReadOnly} scope around it, and why. */
export function useReadOnly(own?: ReadOnlyProps): { readOnly: boolean; reason: string | undefined } {
  const hold = nestHold(useContext(ReadOnlyContext), own?.readOnly, own?.readOnlyReason);
  return { readOnly: hold.on, reason: hold.reason };
}

/** How a control responds, from its own props and the scopes around it: disabled beats read-only. */
export function useControlAccess(own?: HoldProps): ControlAccess {
  const disabled = nestHold(useContext(DisabledContext), own?.disabled, own?.disabledReason);
  const readOnly = nestHold(useContext(ReadOnlyContext), own?.readOnly, own?.readOnlyReason);
  return controlAccess(disabled, readOnly);
}

/** {@link useControlAccess} for a control that read-only does not hold, such as one that only looks: only a
 *  {@link Disabled} scope or its own `disabled` holds it. */
export function useDisabledAccess(own?: DisableableProps): ControlAccess {
  return controlAccess(nestHold(useContext(DisabledContext), own?.disabled, own?.disabledReason));
}

/** Wraps a container's content in the {@link Disabled} and {@link ReadOnly} scopes its own props ask for. */
export function holdScope(props: HoldProps, children: ReactNode): ReactElement {
  // Both scopes always, so turning one on or off does not remount what is inside.
  return (
    <Disabled when={props.disabled === true} reason={props.disabledReason}>
      <ReadOnly when={props.readOnly === true} reason={props.readOnlyReason}>{children}</ReadOnly>
    </Disabled>
  );
}

/** The reasons told around a control, each with the id of the element whose text says it. */
const ToldContext = createContext<ReadonlyMap<string, string>>(new Map());

/** Marks `reason` as told by the element with the id `by`, such as a property row's help, to the controls inside, beside
 *  every reason told further out. One held for a told reason describes itself by that element in place of telling it
 *  again. */
export function ReasonTold({ reason, by, children }: {
  reason: string | undefined;
  by: string | undefined;
  children?: ReactNode;
}): ReactElement {
  const outer = useContext(ToldContext);
  const told = useMemo(
    () => (!reason || !by ? outer : new Map([...outer, [reason, by]])),
    [outer, reason, by],
  );
  return <ToldContext.Provider value={told}>{children}</ToldContext.Provider>;
}

/** The id of the element around the control that tells `reason` already; undefined where none does. */
export function useReasonTeller(reason: string | undefined): string | undefined {
  const told = useContext(ToldContext);
  return reason === undefined ? undefined : told.get(reason);
}
