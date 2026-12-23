import { useId, type ReactElement, type ReactNode } from 'react';
import { FieldScope, useFieldSemantics } from '../Field/fieldSemantics';
import { drawn } from '../MotifFrame/root';
import s from './Properties.module.css';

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

/** A control drawn with no `<PropertyRow>` around it, with the error a row would draw under it. */
export function BareRow({ error, children }: { error: ReactNode; children: ReactNode }): ReactElement {
  const { invalid, describedBy, message } = useRowError(error);
  const outer = useFieldSemantics();
  return (
    <>
      <FieldScope value={invalid ? { describedBy, invalid } : outer}>{children}</FieldScope>
      {message && <div>{message}</div>}
    </>
  );
}
