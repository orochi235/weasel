/** The pickers above {@link ResolutionView}'s table: the input to resolve, a field at a time. */
import { Select } from '@weasel-js/ui/components/Select';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import type { PointerButton } from '@weasel-js/gestures';
import type { ReactElement } from 'react';
import {
  RESOLUTION_BUTTONS,
  RESOLUTION_GESTURES,
  RESOLUTION_WHEEL_DIRECTIONS,
  type ResolutionGesture,
  type ResolutionInput,
  type ResolutionWheelDirection,
} from './resolutionInput';
import s from './ResolutionView.module.css';

const MOD_KEYS = ['shift', 'alt', 'meta', 'ctrl'] as const;
type ModKey = (typeof MOD_KEYS)[number];

/** Every field of the input picked, `key` absent when no binding names one. */
export type ResolutionPicks = Required<Omit<ResolutionInput, 'key'>> & Pick<ResolutionInput, 'key'>;

export interface ResolutionControlsProps {
  picks: ResolutionPicks;
  /** The keys the bindings name, which the `key` picker offers. */
  keyNames: readonly string[];
  targetOptions: readonly { value: string; label: string }[];
  onChange(next: Partial<ResolutionPicks>): void;
}

export function ResolutionControls({ picks, keyNames, targetOptions, onChange }: ResolutionControlsProps): ReactElement {
  const { gesture } = picks;
  // A `key` event carries no target for the matcher to read, so the picker would be a control with no effect.
  const targetApplies = gesture !== 'key';
  return (
    <div className={s.controls}>
      <Select<ResolutionGesture>
        label="gesture"
        orientation="row"
        width="fit"
        options={RESOLUTION_GESTURES.map((g) => ({ value: g, label: g }))}
        selectedKey={gesture}
        onSelectionChange={(next) => onChange({ gesture: next })}
      />
      {gesture === 'key' && keyNames.length > 0 && (
        <Select
          label="key"
          orientation="row"
          width="fit"
          options={keyNames.map((k) => ({ value: k, label: k }))}
          selectedKey={picks.key}
          onSelectionChange={(next) => onChange({ key: next })}
        />
      )}
      {gesture === 'wheel' && (
        <Select<ResolutionWheelDirection>
          label="direction"
          orientation="row"
          width="fit"
          options={RESOLUTION_WHEEL_DIRECTIONS.map((d) => ({ value: d, label: d }))}
          selectedKey={picks.direction}
          onSelectionChange={(next) => onChange({ direction: next })}
        />
      )}
      {gesture === 'drag' && (
        <Select<PointerButton>
          label="button"
          orientation="row"
          width="fit"
          options={RESOLUTION_BUTTONS.map((b) => ({ value: b, label: b }))}
          selectedKey={picks.button}
          onSelectionChange={(next) => onChange({ button: next })}
        />
      )}
      <span
        title={targetApplies
          ? undefined
          : `target matching doesn't apply to a ${gesture} event — it carries no target for the matcher to read`}
      >
        <Select
          label="target"
          orientation="row"
          width="fit"
          disabled={!targetApplies}
          options={[...targetOptions]}
          selectedKey={picks.target}
          onSelectionChange={(next) => onChange({ target: next })}
        />
      </span>
      <SegmentedBar<ModKey>
        mode="multiple"
        size="sm"
        aria-label="modifiers"
        sweep
        items={MOD_KEYS.map((m) => ({ value: m, label: m }))}
        value={MOD_KEYS.filter((m) => picks.mods[m])}
        onChange={(next) => onChange({ mods: Object.fromEntries(next.map((m) => [m, true])) })}
      />
    </div>
  );
}
