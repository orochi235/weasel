import { useId, useMemo, type ReactElement, type ReactNode } from 'react';
import { describedBy as joined } from '../../Disabled/HoldReason';
import { FieldScope, useFieldSemantics } from '../../Field/fieldSemantics';
import { drawn } from '../../MotifFrame/root';
import s from '../Properties.module.css';

/** A row's error as it is drawn, and the semantics its control takes from it. */
export interface RowErrorParts {
  invalid: boolean;
  /** The id of `message`, which describes the control; absent while there is none. */
  describedBy: string | undefined;
  message: ReactNode;
}

/** What is wrong with a row's value, drawn as an alert under its control. */
export function useRowError(error: ReactNode): RowErrorParts {
  const id = useId();
  const invalid = drawn(error);
  return {
    invalid,
    describedBy: invalid ? id : undefined,
    message: invalid ? <span id={id} className={s.rowError} role="alert">{error}</span> : null,
  };
}

/** Props for {@link BareRow}. */
export interface BareRowProps {
  /** What is wrong with the control's value; nothing drawn, and the control not invalid, while it is empty. */
  error: ReactNode;
  inline?: boolean;
  children: ReactNode;
}

/**
 * A control drawn with no `<PropertyRow>` around it, as a grid cell's is, with the error a row would draw under it. The error adds to
 * the field around it: the control keeps that field's name, id and description, and is described by the error too.
 */
export function BareRow({ error, inline, children }: BareRowProps): ReactElement {
  const { invalid, describedBy, message } = useRowError(error);
  const outer = useFieldSemantics();
  const scope = useMemo(
    () => (invalid ? { ...outer, invalid: true, describedBy: joined(outer?.describedBy, describedBy) } : outer),
    [invalid, outer, describedBy],
  );
  return (
    <>
      <FieldScope value={scope}>{children}</FieldScope>
      {inline ? message : message && <div>{message}</div>}
    </>
  );
}
