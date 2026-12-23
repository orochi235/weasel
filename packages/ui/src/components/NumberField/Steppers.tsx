import { useId, useMemo, type RefObject } from 'react';
import s from './NumberField.module.css';
import { useStepRepeat, type StepKey } from './useStepRepeat';
import { isPrimaryPress } from '@weasel-js/gestures';
import { startsWithField, stepperLabelsFor, type StepperLabel } from './stepperLabels';

/** Whom a `UnitField`'s steppers name, in which locale: the elements naming its input, else the text that does. */
export type StepperNaming = { locale: string } & (
  | { labelledBy: string; fieldLabel?: undefined }
  | { labelledBy?: undefined; fieldLabel: string }
);

/** A `UnitField`'s up and down buttons: each steps once on a tap and repeats while held. `spin` steps by an
 *  arrow key's name, and `spent` says whether that key has nowhere left to step to. Each is named as React Aria's
 *  `NumberField` names its own, in the field's locale and with the field's name. */
export function Steppers({ spin, spent, disabled, atMax, atMin, naming }: {
  spin: RefObject<(key: string) => boolean>;
  spent: RefObject<(key: string) => boolean>;
  disabled: boolean;
  atMax: boolean;
  atMin: boolean;
  naming: StepperNaming;
}) {
  const labels = useMemo(() => stepperLabelsFor(naming.locale), [naming.locale]);
  const ids = { up: useId(), down: useId() };
  const named = (id: string, label: StepperLabel) => ({
    id,
    'aria-label': label({ fieldLabel: naming.fieldLabel ?? '' }).trim(),
    'aria-labelledby': naming.labelledBy && (startsWithField(label) ? `${naming.labelledBy} ${id}` : `${id} ${naming.labelledBy}`),
  });
  const off = { ArrowUp: disabled || atMax, ArrowDown: disabled || atMin };
  const hold = useStepRepeat(spin, spent, off);
  const stepper = (key: StepKey, name: StepperName, glyph: string) => (
    <Stepper
      name={name}
      glyph={glyph}
      disabled={off[key]}
      onHold={(down) => hold.start(key, down)}
      onLeave={hold.leave}
      onTap={() => spin.current(key)}
    />
  );
  return (
    <div className={s.steppers}>
      {stepper('ArrowUp', named(ids.up, labels.increase), '▲')}
      {stepper('ArrowDown', named(ids.down, labels.decrease), '▼')}
    </div>
  );
}

interface StepperName {
  id: string;
  'aria-label': string;
  'aria-labelledby': string | undefined;
}

interface StepperProps {
  name: StepperName;
  glyph: string;
  disabled: boolean;
  onHold: (down: PointerEvent) => void;
  onLeave: (pointerId: number) => void;
  onTap: () => void;
}

function Stepper({ name, glyph, disabled, onHold, onLeave, onTap }: StepperProps) {
  return (
    <button
      type="button"
      className={s.stepper}
      data-wzl-subordinate=""
      {...name}
      tabIndex={-1}
      disabled={disabled}
      // Keeps focus in the input, where a press on the button would take it.
      onPointerDown={(e) => {
        if (!isPrimaryPress(e)) return;
        e.preventDefault();
        onHold(e.nativeEvent);
      }}
      onPointerLeave={(e) => onLeave(e.pointerId)}
      // A click with no pointer down before it — assistive tech, or a test.
      onClick={(e) => {
        if (e.detail === 0) onTap();
      }}
    >
      {glyph}
    </button>
  );
}
