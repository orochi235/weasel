import type { Constraints } from '@weasel-js/theme/engine';
import { PropertyField, PropertyGroup, PropertyRow } from '@weasel-js/ui/components/Properties';
import type { ReactNode } from 'react';
import { COUNT_RANGE } from '../presets';

export type SetConstraint = <K extends keyof Constraints>(key: K, value: Constraints[K]) => void;

export interface ConstraintsPanelProps {
  readonly c: Constraints;
  readonly onSet: SetConstraint;
  /** A categorical ramp's count is its step list, so the ramp editor hides the slider. */
  readonly fixedCount?: boolean;
  /** Rows appended to the Set group. */
  readonly setRows?: ReactNode;
  /** Constraints written as something no control here edits (a variation by axis, a reference), shown as written. */
  readonly held?: Readonly<Partial<Record<keyof Constraints, unknown>>>;
}

/** The palette generator's constraints as property groups, for a `PropertyPanel`. */
export function ConstraintsPanel({ c, onSet, fixedCount = false, setRows, held = {} }: ConstraintsPanelProps) {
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
  return (
    <>
      <PropertyGroup title="Set">
        {!fixedCount && (
          <PropertyField
            kind="number"
            control="slider"
            label="Colors"
            value={c.count}
            min={COUNT_RANGE.min}
            max={COUNT_RANGE.max}
            step={1}
            onChange={(v) => onSet('count', v)}
            onInput={(v) => onSet('count', v)}
          />
        )}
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
        {field(
          'hueFloor',
          'Min hue gap',
          <PropertyField
            kind="number"
            control="slider"
            label="Min hue gap"
            value={degrees(c.hueFloor)}
            min={0}
            max={even}
            step={1}
            valueRange={{ min: 0 }}
            onChange={(v) => onSet('hueFloor', share(v))}
            onInput={(v) => onSet('hueFloor', share(v))}
            unit="°"
            description={`Out of the even ${even.toFixed(1)}° this many colors would get, and held as a share of it, so the floor means the same thing at any count. 0 turns it off.`}
          />,
        )}
        {field(
          'minContrast',
          'Min contrast',
          <PropertyField
            kind="number"
            control="slider"
            label="Min contrast"
            value={c.minContrast}
            min={0}
            max={7}
            step={0.1}
            onChange={(v) => onSet('minContrast', v)}
            onInput={(v) => onSet('minContrast', v)}
            description="WCAG, which reads lightness only. 3:1 is its floor for graphical objects. 0 turns it off."
          />,
        )}
        {field(
          'minSurfaceDistance',
          'From surface',
          <PropertyField
            kind="number"
            control="slider"
            label="From surface"
            value={c.minSurfaceDistance}
            min={0}
            max={0.6}
            step={0.01}
            onChange={(v) => onSet('minSurfaceDistance', v)}
            onInput={(v) => onSet('minSurfaceDistance', v)}
            description="Perceptual distance from the surface — the gate contrast cannot express, because it counts chroma. This is what lets a yellow stay yellow on paper. 0 turns it off."
          />,
        )}
        {field(
          'minDistance',
          'Between colors',
          <PropertyField
            kind="number"
            control="slider"
            label="Between colors"
            value={c.minDistance}
            min={0}
            max={0.4}
            step={0.01}
            onChange={(v) => onSet('minDistance', v)}
            onInput={(v) => onSet('minDistance', v)}
            description="Perceptual distance between any two swatches. Catches the pair that shares a hue gap but still reads alike. 0 turns it off."
          />,
        )}
      </PropertyGroup>

      <PropertyGroup title="Lightness law">
        {field(
          'lightnessTarget',
          'Target',
          <PropertyField
            kind="number"
            control="slider"
            label="Target"
            value={c.lightnessTarget}
            min={0.4}
            max={0.92}
            step={0.01}
            onChange={(v) => onSet('lightnessTarget', v)}
            onInput={(v) => onSet('lightnessTarget', v)}
          />,
        )}
        {field(
          'lightnessPull',
          'Pull',
          <PropertyField
            kind="number"
            control="slider"
            label="Pull"
            value={c.lightnessPull}
            min={0}
            max={1}
            step={0.05}
            onChange={(v) => onSet('lightnessPull', v)}
            onInput={(v) => onSet('lightnessPull', v)}
            description="0 leaves every hue at its own chroma peak; 1 flattens them all onto the target."
          />,
        )}
      </PropertyGroup>

      <PropertyGroup title="Chroma">
        {field(
          'chromaFraction',
          'Fraction of cap',
          <PropertyField
            kind="number"
            control="slider"
            label="Fraction of cap"
            value={c.chromaFraction}
            min={0.4}
            max={1}
            step={0.01}
            onChange={(v) => onSet('chromaFraction', v)}
            onInput={(v) => onSet('chromaFraction', v)}
          />,
        )}
        {field(
          'equalize',
          'Equalize',
          <PropertyField
            kind="number"
            control="slider"
            label="Equalize"
            value={c.equalize}
            min={0}
            max={1}
            step={0.05}
            onChange={(v) => onSet('equalize', v)}
            onInput={(v) => onSet('equalize', v)}
            description="Pulls chroma toward the set mean. The weak hues are already at the gamut ceiling, so this buys their chroma by moving lightness."
          />,
        )}
      </PropertyGroup>
    </>
  );
}
