/** The pickers above {@link ResolutionView}'s table: the input to resolve, a field at a time. */
import { ComboBox } from '@weasel-js/ui/components/ComboBox';
import { Select } from '@weasel-js/ui/components/Select';
import { SegmentedBar } from '@weasel-js/ui/components/Segmented';
import type { PointerButton } from '@weasel-js/gestures';
import type { ReactElement } from 'react';
import {
  gestureCarriesTarget,
  typedTarget,
  type KeyOption,
  RESOLUTION_BUTTONS,
  RESOLUTION_GESTURES,
  RESOLUTION_HOVER_MOTIONS,
  RESOLUTION_PINCH_DIRECTIONS,
  RESOLUTION_WHEEL_DIRECTIONS,
  type ResolutionGesture,
  type ResolutionHoverMotion,
  type ResolutionInput,
  type ResolutionPinchDirection,
  type ResolutionWheelDirection,
} from './resolutionInput';
import s from './ResolutionView.module.css';

const MOD_KEYS = ['shift', 'alt', 'meta', 'ctrl'] as const;
type ModKey = (typeof MOD_KEYS)[number];

/** Fields whose choices come from the bindings, and so may have none to offer. */
type OfferedField = 'key' | 'fingers' | 'type';

/** Every field of the input picked, `key` naming the picked {@link KeyOption} by its `value` (its press carries the
 *  event's key and code); a field whose choices come from the bindings is absent when none offers one. */
export type ResolutionPicks = Required<Omit<ResolutionInput, OfferedField | 'code'>> & Pick<ResolutionInput, OfferedField>;


/** The choices the bindings offer for the current gesture. */
export interface ResolutionOffers {
  /** The presses a `key` or `keyHeld` binding names. */
  keys: readonly KeyOption[];
  /** The finger counts a touch binding names. */
  fingers: readonly number[];
  /** The MIME or carry types a drop, paste or carry binding names. */
  types: readonly string[];
}

export interface ResolutionControlsProps {
  picks: ResolutionPicks;
  offers: ResolutionOffers;
  targetOptions: readonly { value: string; label: string }[];
  onChange(next: Partial<ResolutionPicks>): void;
}

const HELD_OPTIONS = [{ value: 'no', label: 'no' }, { value: 'yes', label: 'yes' }];

export function ResolutionControls({ picks, offers, targetOptions, onChange }: ResolutionControlsProps): ReactElement {
  const { gesture } = picks;
  // An event that carries no target gives the matcher nothing to read, so the picker would be a control with no effect.
  const targetApplies = gestureCarriesTarget(gesture);
  const isKey = gesture === 'key' || gesture === 'keyHeld';
  const isTouch = gesture === 'multiTouch' || gesture === 'multiTouchTap';
  const isIngest = gesture === 'drop' || gesture === 'paste' || gesture === 'carry';
  return (
    <div className={s.controls}>
      <Select<ResolutionGesture>
        label="gesture"
        orientation="row"
        width="fit"
        options={RESOLUTION_GESTURES.map((g) => ({ value: g, label: g }))}
        selectedKey={gesture}
        onSelectionChange={(next) => next !== null && onChange({ gesture: next })}
      />
      {isKey && offers.keys.length > 0 && (
        <Select
          label="key"
          orientation="row"
          width="fit"
          options={offers.keys.map(({ value, label }) => ({ value, label }))}
          selectedKey={picks.key}
          onSelectionChange={(next) => next !== null && onChange({ key: next })}
        />
      )}
      {gesture === 'wheel' && (
        <Select<ResolutionWheelDirection>
          label="direction"
          orientation="row"
          width="fit"
          options={RESOLUTION_WHEEL_DIRECTIONS.map((d) => ({ value: d, label: d }))}
          selectedKey={picks.direction}
          onSelectionChange={(next) => next !== null && onChange({ direction: next })}
        />
      )}
      {gesture === 'pinch' && (
        <Select<ResolutionPinchDirection>
          label="direction"
          orientation="row"
          width="fit"
          options={RESOLUTION_PINCH_DIRECTIONS.map((d) => ({ value: d, label: d }))}
          selectedKey={picks.pinch}
          onSelectionChange={(next) => next !== null && onChange({ pinch: next })}
        />
      )}
      {gesture === 'hover' && (
        <>
          <Select<ResolutionHoverMotion>
            label="motion"
            orientation="row"
            width="fit"
            options={RESOLUTION_HOVER_MOTIONS.map((m) => ({ value: m, label: m }))}
            selectedKey={picks.motion}
            onSelectionChange={(next) => next !== null && onChange({ motion: next })}
          />
          <Select
            label="button held"
            orientation="row"
            width="fit"
            options={HELD_OPTIONS}
            selectedKey={picks.held ? 'yes' : 'no'}
            onSelectionChange={(next) => next !== null && onChange({ held: next === 'yes' })}
          />
        </>
      )}
      {isTouch && offers.fingers.length > 0 && (
        <Select
          label="fingers"
          orientation="row"
          width="fit"
          options={offers.fingers.map((n) => ({ value: String(n), label: String(n) }))}
          selectedKey={picks.fingers === undefined ? undefined : String(picks.fingers)}
          onSelectionChange={(next) => next !== null && onChange({ fingers: Number(next) })}
        />
      )}
      {isIngest && offers.types.length > 0 && (
        <Select
          label="type"
          orientation="row"
          width="fit"
          options={offers.types.map((t) => ({ value: t, label: t }))}
          selectedKey={picks.type}
          onSelectionChange={(next) => next !== null && onChange({ type: next })}
        />
      )}
      {gesture === 'drag' && (
        <Select<PointerButton>
          label="button"
          orientation="row"
          width="fit"
          options={RESOLUTION_BUTTONS.map((b) => ({ value: b, label: b }))}
          selectedKey={picks.button}
          onSelectionChange={(next) => next !== null && onChange({ button: next })}
        />
      )}
      <span
        title={targetApplies
          ? undefined
          : `target matching doesn't apply to a ${gesture} event — it carries no target for the matcher to read`}
      >
        <ComboBox
          label="target"
          orientation="row"
          width="fit"
          disabled={!targetApplies}
          allowsCustomValue
          options={targetOptions}
          selectedKey={picks.target}
          onSelectionChange={(next) => { if (next !== null) onChange({ target: next }); }}
          onCommit={(commit) => {
            // Typed text names an option or a chrome kind, which no listed option may cover: a `kindOf` predicate's
            // kinds can't be read from it.
            const target = commit.source === 'option' ? commit.key : typedTarget(commit.text, targetOptions);
            if (target !== undefined) onChange({ target });
          }}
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
