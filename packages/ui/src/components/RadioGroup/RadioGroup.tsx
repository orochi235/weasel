import { createContext, useContext, useId, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import {
  RadioGroup as RACRadioGroup,
  Radio as RACRadio,
  Label,
  RadioGroupStateContext,
  type RadioGroupProps as RACRadioGroupProps,
  type RadioProps as RACRadioProps,
} from 'react-aria-components';
import { useRun } from '../Run';
import { slotClass, slotStyle, useRunSlot } from '../Along/runSlots';
import { fieldClasses } from '../Field/Field';
import { FieldFoot, type FieldSlotProps, type FieldStateProps } from '../Field/fieldSlots';
import { RadioGroupAlong, radioSlotKey, RadioSlotsContext } from './RadioGroupAlong';
import { useControlAccess, type HoldProps } from '../Disabled';
import type { ControlAccess } from '@weasel-js/ui-logic';
import { useRacHeldRef, useRacHold } from '../Disabled/racHold';
import { describedBy } from '../Disabled/HoldReason';
import { useRacField } from '../Field/racField';
import { shows } from '../Field/fieldSemantics';
import s from './RadioGroup.module.css';

/** Props for {@link RadioGroup}, on top of React Aria's `RadioGroup` props. */
export type RadioGroupProps = Omit<RACRadioGroupProps, 'children' | 'className' | 'isDisabled' | 'isReadOnly' | 'isInvalid' | 'isRequired' | 'onChange'> & Omit<FieldSlotProps, 'orientation'> & FieldStateProps & HoldProps & {
  children?: ReactNode;
  className?: string;
  onChange?(value: string): void;
};

/**
 * A set of mutually exclusive choices, wrapping React Aria's RadioGroup and
 * supplying the same label / description / errorMessage slots as `Input`.
 * Holds {@link Radio} children. Inside an `Along` with a curved shape the label and radios lie along the shape, the
 * description and error one row further in, and `orientation` has nothing to choose.
 *
 * Inside a `Field`, and with no `label` or `aria-label` of its own, it takes the field's label, description and
 * error.
 *
 * Bound to a setting of how a view looks, it should outlive a reload: declare an enum pref and spread
 * `usePrefChoice(store, path)` (`@weasel-js/prefs/react`) onto it rather than holding the state yourself.
 *
 * The arrow keys choose the radio they land on, except one disabled for a reason: they land on it, so its reason is
 * read, and leave the choice as it was. One disabled with no reason is passed over.
 */
export function RadioGroup(props: RadioGroupProps) {
  const enclosing = useRun();
  const { rest: { invalid, required, ...given }, access, rac, wrap } = useRacHold(props);
  const root = useRef<HTMLDivElement>(null);
  useRacHeldRef(root, access);
  const { heldValues, ...choice } = useChoice(given);
  const own = { ...given, ...choice };
  const field = useRacField({ id: own.id, 'aria-label': own['aria-label'], 'aria-labelledby': own['aria-labelledby'], 'aria-describedby': rac['aria-describedby'], invalid, required, labeled: shows(own.label) });
  const held = (node: ReactNode) => wrap(
    <GroupHoldContext.Provider value={access.state}>
      <HeldValuesContext.Provider value={heldValues}>{node}</HeldValuesContext.Provider>
    </GroupHoldContext.Provider>,
  );
  if (enclosing.shape !== undefined && enclosing.shape.kind !== 'line') return held(<RadioGroupAlong {...own} {...rac} {...field} groupRef={root} shape={enclosing.shape} align={enclosing.align ?? 'center'} />);
  const { label, description, errorMessage, children, className, ...rest } = own;
  return held(
    <RACRadioGroup
      {...rest}
      {...rac}
      {...field}
      ref={root}
      className={[s.group, fieldClasses.root, className].filter(Boolean).join(' ')}
    >
      {shows(label) && <Label className={s.legend}>{label}</Label>}
      {children}
      <FieldFoot description={description} errorMessage={errorMessage} />
    </RACRadioGroup>,
  );
}

/** The group's value and `onChange`, held here whether or not the caller holds the value, so that a choice in
 *  `heldValues` is refused: React Aria chooses whatever radio its arrow keys focus. */
function useChoice({ value, defaultValue, onChange }: Pick<RadioGroupProps, 'value' | 'defaultValue' | 'onChange'>) {
  const heldValues = useRef<Set<string>>(new Set());
  const [inner, setInner] = useState(defaultValue ?? null);
  return {
    heldValues,
    value: value === undefined ? inner : value,
    defaultValue: undefined,
    onChange: (next: string) => {
      if (heldValues.current.has(next)) return;
      setInner(next);
      onChange?.(next);
    },
  };
}

/** The values of the choices held for a reason, which a kit group refuses to choose; undefined outside one. */
const HeldValuesContext = createContext<RefObject<Set<string>> | undefined>(undefined);

/** Marks the radio at `input` disabled and keeps its group from choosing `value`, while `on`. */
function useHeldChoice(input: RefObject<HTMLInputElement | null>, value: string, on: boolean): void {
  const held = useContext(HeldValuesContext)?.current;
  useLayoutEffect(() => {
    const el = input.current;
    if (!on || !held || !el) return;
    held.add(value);
    // React Aria passes no `aria-disabled` on to the input.
    el.setAttribute('aria-disabled', 'true');
    return () => {
      held.delete(value);
      el.removeAttribute('aria-disabled');
    };
  }, [input, value, on, held]);
}

type HoldState = ControlAccess['state'];

/** How the enclosing kit group is held, so a choice is held on its own only by a hold stronger than the group's. */
const GroupHoldContext = createContext<HoldState | undefined>(undefined);

const STRENGTH: Record<HoldState, number> = { enabled: 0, readOnly: 1, disabled: 2 };

/** Props for {@link Radio}, on top of React Aria's `Radio` props. */
export type RadioProps = Omit<RACRadioProps, 'className' | 'children' | 'isDisabled'> & {
  children?: ReactNode;
  className?: string;
  /** A note after the label, and the choice's accessible description. */
  description?: string;
  /** This choice cannot be taken. A `Disabled` or `ReadOnly` scope around the choice alone holds it the same way;
   *  hold the whole group with the group's own `disabled` or a scope around the group. */
  disabled?: boolean;
  /** Why the choice is disabled, in place of `description` while `disabled`. Given, the arrow keys still reach the
   *  choice, without choosing it. */
  disabledReason?: string;
};

/** One choice in a {@link RadioGroup}. The label is passed as children. */
export function Radio({ children, className, description, disabled: own, disabledReason, ...rest }: RadioProps) {
  const slot = useRunSlot(RadioSlotsContext, radioSlotKey(rest.value));
  const noteId = useId();
  const group = useContext(RadioGroupStateContext);
  const inKitGroup = useContext(HeldValuesContext) !== undefined;
  const groupHold = useContext(GroupHoldContext) ?? (group?.isDisabled ? 'disabled' : group?.isReadOnly ? 'readOnly' : 'enabled');
  const access = useControlAccess({ disabled: own, disabledReason });
  // A hold around the whole group already reached it through the group, which keeps a held-for-a-reason group reachable.
  const held = own === true || STRENGTH[access.state] > STRENGTH[groupHold];
  const reachable = held && access.reason !== undefined && inKitGroup;
  const input = useRef<HTMLInputElement>(null);
  useHeldChoice(input, rest.value, reachable);
  const note = (held && access.reason) || description;
  const { className: _, style: __, ...at } = slot ?? {};
  return (
    <RACRadio
      {...rest}
      inputRef={input}
      isDisabled={(held && !reachable) || undefined}
      data-held={reachable ? 'disabled' : undefined}
      aria-describedby={describedBy(rest['aria-describedby'], note ? noteId : undefined)}
      {...at}
      className={slotClass(slot, [s.radio, className].filter(Boolean).join(' '))}
      style={slotStyle(slot, rest.style)}
    >
      <span className={s.dot} />
      {children !== undefined && <span>{children}</span>}
      {note && <span id={noteId} aria-hidden="true" className={s.note}>{note}</span>}
    </RACRadio>
  );
}
