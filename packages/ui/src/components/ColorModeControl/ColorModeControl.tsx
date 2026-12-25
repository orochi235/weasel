import type { ReactElement } from 'react';
import type { ColorModePreference } from '@weasel-js/theme';
import { SegmentedBar, type SegmentedBarItem, type SegmentedVariant } from '../Segmented';
import { useControlSize, type ControlSize } from '../ControlSize';
import { COLOR_MODES } from './colorModes';
import { Icon } from '../Icon/Icon';
import { useFieldSemantics } from '../Field/fieldSemantics';

/** Props for {@link ColorModeControl}. */
export interface ColorModeControlProps {
  value: ColorModePreference;
  onChange: (next: ColorModePreference) => void;
  /** Accessible name of the group. Defaults to the label of a `Field` around it, else `'Color mode'`. */
  'aria-label'?: string;
  /** Default: the nearest `ControlSizeScope`'s, else `md`. */
  size?: ControlSize;
  variant?: SegmentedVariant;
  className?: string;
}

function items(glyph: number): SegmentedBarItem<ColorModePreference>[] {
  return COLOR_MODES.map((m) => ({
    value: m.value,
    label: <Icon name={m.glyph} size={glyph} />,
    ariaLabel: m.label,
    tooltip: m.hint ? `${m.label} — ${m.hint}` : m.label,
  }));
}

const ITEMS = { sm: items(12), md: items(14) };

/**
 * The Auto / Light / Dark choice, as a three-way radiogroup of mode glyphs.
 * Controlled: pair it with `useColorModePreference` from
 * `@weasel-js/theme/react` and put the hook's resolved `mode` in the
 * `ThemeProvider` selection.
 */
export function ColorModeControl({
  value,
  onChange,
  'aria-label': ariaLabel,
  size,
  variant,
  className,
}: ColorModeControlProps): ReactElement {
  const resolved = useControlSize(size);
  // A field's label names the group, as it names a bar given no name of its own.
  const fieldNames = useFieldSemantics()?.labelId !== undefined;
  return (
    <SegmentedBar
      items={ITEMS[resolved]}
      value={value}
      onChange={(next) => {
        if (next) onChange(next);
      }}
      aria-label={ariaLabel ?? (fieldNames ? undefined : 'Color mode')}
      size={resolved}
      variant={variant}
      className={className}
    />
  );
}
