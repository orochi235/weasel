import type { Constraints } from '@weasel-js/theme/engine';
import { PropertyField, PropertyGroup, PropertyRow, type PropertyNumberFieldProps } from '@weasel-js/ui/components/Properties';
import type { ReactNode } from 'react';
import { COUNT_RANGE, countOf } from '../presets';
import { TYPED_DISPLAY } from '../typedDisplay';

export type SetConstraint = <K extends keyof Constraints>(key: K, value: Constraints[K]) => void;

export interface ConstraintsPanelProps {
  readonly c: Constraints;
  readonly onSet: SetConstraint;
  /** A slider's drag in flight: drawn but not a step, until `onSet` commits it or `onCancel` takes it back. */
  readonly onInput: SetConstraint;
  readonly onCancel?: () => void;
  /** A categorical ramp's count is its step list, so the ramp editor hides the slider. */
  readonly fixedCount?: boolean;
  /** Rows appended to the Set group. */
  readonly setRows?: ReactNode;
  /** Constraints written as something no control here edits (a variation by axis, a reference), shown as written. */
  readonly held?: Readonly<Partial<Record<keyof Constraints, unknown>>>;
}

type NumberKey = { [K in keyof Constraints]: Constraints[K] extends number ? K : never }[keyof Constraints];

type SliderField = Pick<PropertyNumberFieldProps, 'min' | 'max' | 'step' | 'valueRange' | 'unit'> & {
  readonly description?: string;
  /** The value shown, where that is not the constraint as held. */
  readonly value?: number;
  /** The constraint to hold for a value the field gives; the same number when absent. */
  readonly store?: (shown: number) => number;
};

/** The palette generator's constraints as property groups, for a `PropertyPanel`. */
export function ConstraintsPanel({ c, onSet, onInput, onCancel, fixedCount = false, setRows, held = {} }: ConstraintsPanelProps) {
  // The hue gap is held as a share of the even spacing and edited in degrees. Multiplying before dividing keeps the
  // conversion free of float noise: a share of 0.6 at ten colors is 21.6°, not 21.599999999999998°.
  const colors = Math.max(1, c.count);
  const even = 360 / colors;
  const degrees = (share: number) => (share * 360) / colors;
  const share = (deg: number) => (deg * colors) / 360;
  const field = (key: keyof Constraints, label: string, control: ReactNode) =>
    Object.hasOwn(held, key) ? (
      <PropertyRow key={key} label={label}>
        <code>{JSON.stringify(held[key])}</code>
      </PropertyRow>
    ) : (
      control
    );
  const slider = (key: NumberKey, label: string, { value = c[key], store = (v) => v, ...track }: SliderField) =>
    field(
      key,
      label,
      <PropertyField
        kind="number"
        control="slider"
        label={label}
        value={value}
        onChange={(v) => onSet(key, store(v))}
        onInput={(v) => onInput(key, store(v))}
        onCancel={onCancel}
        display={TYPED_DISPLAY}
        {...track}
      />,
    );
  return (
    <>
      <PropertyGroup title="Set">
        {!fixedCount && slider('count', 'Colors', { min: COUNT_RANGE.min, max: COUNT_RANGE.max, step: 1, store: countOf })}
        {field(
          'order',
          'Order',
          <PropertyField
            kind="enum"
            control="toggle"
            label="Order"
            value={c.order}
            options={[
              { value: 'farthest', label: 'Farthest' },
              { value: 'hue', label: 'By hue' },
            ]}
            onChange={(v) => onSet('order', v)}
            description="Farthest keeps any prefix separated — the first three of ten stay far apart."
          />,
        )}
        {setRows}
      </PropertyGroup>

      <PropertyGroup title="Gates">
        {slider('hueFloor', 'Min hue gap', {
          value: degrees(c.hueFloor), store: share, min: 0, max: even, step: 1, valueRange: { min: 0 }, unit: '°',
          description: `Out of the even ${even.toFixed(1)}° this many colors would get, and held as a share of it, so the floor means the same thing at any count. 0 turns it off.`,
        })}
        {slider('minContrast', 'Min contrast', {
          min: 0, max: 7, step: 0.1, valueRange: { min: 0, max: 21 },
          description: 'WCAG, which reads lightness only. 3:1 is its floor for graphical objects. 0 turns it off.',
        })}
        {slider('minSurfaceDistance', 'From surface', {
          min: 0, max: 0.6, step: 0.01, valueRange: { min: 0 },
          description: 'Perceptual distance from the surface — the gate contrast cannot express, because it counts chroma. This is what lets a yellow stay yellow on paper. 0 turns it off.',
        })}
        {slider('minDistance', 'Between colors', {
          min: 0, max: 0.4, step: 0.01, valueRange: { min: 0 },
          description: 'Perceptual distance between any two swatches. Catches the pair that shares a hue gap but still reads alike. 0 turns it off.',
        })}
      </PropertyGroup>

      <PropertyGroup title="Lightness law">
        {slider('lightnessTarget', 'Target', { min: 0.4, max: 0.92, step: 0.01 })}
        {slider('lightnessPull', 'Pull', {
          min: 0, max: 1, step: 0.05,
          description: '0 leaves every hue at its own chroma peak; 1 flattens them all onto the target.',
        })}
      </PropertyGroup>

      <PropertyGroup title="Chroma">
        {slider('chromaFraction', 'Fraction of cap', { min: 0.4, max: 1, step: 0.01 })}
        {slider('equalize', 'Equalize', {
          min: 0, max: 1, step: 0.05,
          description: 'Pulls chroma toward the set mean. The weak hues are already at the gamut ceiling, so this buys their chroma by moving lightness.',
        })}
      </PropertyGroup>
    </>
  );
}
