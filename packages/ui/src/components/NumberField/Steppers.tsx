import { useId, type RefObject } from 'react';
import s from './NumberField.module.css';
import { useStepRepeat } from './useStepRepeat';
import { isPrimaryPress } from '@weasel-js/gestures';
import { stepperLabelsFor } from './stepperLabels';

/** Whom a `UnitField`'s steppers name, in which locale: the field's `aria-label`, else the element `labelledBy` names. */
export interface StepperNaming {
  locale: string;
  fieldLabel: string;
  labelledBy?: string;
}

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
  const labels = stepperLabelsFor(naming.locale);
  const ids = { up: useId(), down: useId() };
  const named = (id: string, label: string) => ({
    id,
    'aria-label': label.trim(),
    'aria-labelledby': naming.labelledBy === undefined ? undefined : `${id} ${naming.labelledBy}`,
  });
  const repeat = useStepRepeat(spin, spent);
  const stepper = (key: 'ArrowUp' | 'ArrowDown', name: StepperName, glyph: string, atBound: boolean) => (
    <Stepper
      name={name}
      glyph={glyph}
      disabled={atBound || disabled}
      onHold={() => repeat.start(key)}
      onRelease={repeat.stop}
      onTap={() => spin.current(key)}
    />
  );
  return (
    <div className={s.steppers}>
      {stepper('ArrowUp', named(ids.up, labels.increase(naming)), '▲', atMax)}
      {stepper('ArrowDown', named(ids.down, labels.decrease(naming)), '▼', atMin)}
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
  onHold: () => void;
  onRelease: () => void;
  onTap: () => void;
}

function Stepper({ name, glyph, disabled, onHold, onRelease, onTap }: StepperProps) {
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
        onHold();
      }}
      onPointerUp={onRelease}
      onPointerLeave={onRelease}
      onPointerCancel={onRelease}
      // A click with no pointer down before it — assistive tech, or a test.
      onClick={(e) => {
        if (e.detail === 0) onTap();
      }}
    >
      {glyph}
    </button>
  );
}
