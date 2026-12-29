import { createContext, Fragment, isValidElement, useContext, useId, useLayoutEffect, type ReactElement, type ReactNode } from 'react';
import { describedBy } from '../Disabled/HoldReason';

/**
 * What a field tells the one control inside it: the id its focusable element takes, the element naming it, and
 * what describes it. Set by {@link Field} and `PropertyRow`, read through {@link useFieldControl}.
 */
export interface FieldSemantics {
  /** The id the control's focusable element takes, which the field's label points at. */
  id?: string;
  /** The id of the field's visible label. */
  labelId?: string;
  /** The field's label as drawn, for a control that writes its name out, as a shortcut tooltip does. */
  label?: ReactNode;
  /** The ids of the field's description and error, in `aria-describedby`'s form. */
  describedBy?: string;
  /** The field shows an error. */
  invalid?: boolean;
  /**
   * Told the id the control's element carries in place of `id`, or `null` when the label should point at nothing,
   * so the label can follow it. Returns the call that withdraws that claim.
   */
  claim?: (id: string | null) => () => void;
  /** Told that the control's element has mounted, so the label can read what kind of element it names. */
  arrived?: () => void;
}

const FieldContext = createContext<FieldSemantics | null>(null);

/** Props for {@link FieldScope}. */
export interface FieldScopeProps {
  /** What the control inside takes; `null` stops a field further out from reaching it. */
  value: FieldSemantics | null;
  children?: ReactNode;
}

/**
 * Hands a field's semantics to the control inside it. {@link Field} sets one; a component drawing its own label
 * around one control sets one too, and a control made of several fields sets `null` around them, so that none of
 * them takes the name meant for the whole.
 */
export function FieldScope({ value, children }: FieldScopeProps): ReactElement {
  return <FieldContext.Provider value={value}>{children}</FieldContext.Provider>;
}

/** The semantics of the field around a control, or `null` for one standing alone. */
export function useFieldSemantics(): FieldSemantics | null {
  return useContext(FieldContext);
}

/** What a control says about its own name and description, which {@link useFieldControl} merges with its field's. */
export interface OwnFieldSemantics {
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  /** The control draws a label of its own. */
  labeled?: boolean;
}

/** The attributes a control's focusable element takes from {@link useFieldControl}. */
export interface FieldControlAttrs {
  id?: string;
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: true;
}

/**
 * The name, id and description a control's focusable element takes: the field's around it, merged with the
 * control's own. A control that names itself — an `aria-label`, an `aria-labelledby`, or a label it draws — keeps
 * that name and its own id, and the field's description and error still describe it. The field's label points at
 * whatever id the control carries, and at nothing when it carries none of the field's or draws a label of its own.
 *
 * ```tsx
 * function Knob(props: { 'aria-label'?: string }) {
 *   return <div role="slider" tabIndex={0} {...useFieldControl(props)} />;
 * }
 * <Field label="Gain" description="In decibels."><Knob /></Field>
 * ```
 */
export function useFieldControl(own: OwnFieldSemantics = {}): FieldControlAttrs {
  const field = useFieldSemantics();
  const named = own.labeled || !!own['aria-label'] || !!own['aria-labelledby'];
  const naming = named ? null : field;
  const attrs: FieldControlAttrs = {};
  const id = own.id ?? naming?.id;
  if (id !== undefined) attrs.id = id;
  if (own['aria-label']) attrs['aria-label'] = own['aria-label'];
  const labelledBy = own['aria-labelledby'] || naming?.labelId;
  if (labelledBy !== undefined) attrs['aria-labelledby'] = labelledBy;
  const described = describedBy(field?.describedBy, own['aria-describedby']);
  if (described !== undefined) attrs['aria-describedby'] = described;
  if (field?.invalid) attrs['aria-invalid'] = true;
  const claim = field?.claim;
  const target = own.labeled ? null : (id ?? null);
  const claimed = target === field?.id ? undefined : target;
  useLayoutEffect(() => {
    if (claim === undefined || claimed === undefined) return undefined;
    return claim(claimed);
  }, [claim, claimed]);
  const arrived = field?.arrived;
  useLayoutEffect(() => { arrived?.(); }, [arrived, target]);
  return attrs;
}

/** The ids a field draws its parts with: the control's, and its label's, description's and error's where it has them. */
export interface FieldIds extends FieldSemantics {
  descriptionId?: string;
  errorId?: string;
}

/**
 * Ids for a field drawing its own label, description and error: the semantics to hand its control, and the id
 * each part it draws takes. `id` is the control's, generated when not given.
 */
export function useFieldIds({
  id,
  label,
  description,
  error,
}: {
  id?: string;
  label: boolean;
  description: boolean;
  error: boolean;
}): FieldIds {
  const base = useId();
  const descriptionId = description ? `${base}-description` : undefined;
  const errorId = error ? `${base}-error` : undefined;
  return {
    id: id ?? `${base}-control`,
    labelId: label ? `${base}-label` : undefined,
    descriptionId,
    errorId,
    describedBy: describedBy(descriptionId, errorId),
    invalid: error || undefined,
  };
}

/** Whether a slot (a label, an output, a description, an error) has anything to show: React draws nothing for `true`,
 *  as for `false`, nor for an array or a fragment of nothing. */
export function shows(slot: ReactNode): boolean {
  if (Array.isArray(slot)) return slot.some(shows);
  if (isValidElement<{ children?: ReactNode }>(slot) && slot.type === Fragment) return shows(slot.props.children);
  if (slot != null && typeof slot === 'object') {
    const iterable = slot as Partial<Iterable<ReactNode>>;
    const iterate = iterable[Symbol.iterator];
    if (typeof iterate === 'function') {
      const iterator = iterate.call(iterable);
      if (Object.is(iterator, slot)) return true;
      for (const child of { [Symbol.iterator]: () => iterator }) {
        if (shows(child)) return true;
      }
      return false;
    }
  }
  return slot != null && typeof slot !== 'boolean' && slot !== '';
}
