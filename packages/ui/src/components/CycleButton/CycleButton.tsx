import { forwardRef, useEffect, useId, type ReactElement, type ReactNode, type Ref } from 'react';
import { useObjectRef } from 'react-aria';
import type { ColorModePreference } from '@weasel-js/theme';
import { Button, ValueButton, type ButtonBase, type ButtonVariant } from '../Button/Button';
import { composeHandler } from '../../nativeProps';
import { useControlSize, type ControlSize } from '../ControlSize';
import { COLOR_MODES } from '../ColorModeControl/colorModes';
import { Icon } from '../Icon/Icon';
import { literal } from '../Tooltip/buttonTooltip';
import { useLabelledByText } from '../../useNativeLabel';

/** One stop in a {@link CycleButton}'s rotation. */
export interface CycleButtonOption<T extends string = string> {
  value: T;
  /** Drawn in the button while this option is current. */
  icon: ReactNode;
  /** The option's name, read in the accessible name and tooltip. */
  label: string;
}

/** The color modes, in rotation order: `options` for a {@link CycleButton} that switches the color mode. */
export const COLOR_MODE_OPTIONS: readonly CycleButtonOption<ColorModePreference>[] = COLOR_MODES.map((m) => ({
  value: m.value,
  icon: <Icon name={m.glyph} size={16} />,
  label: m.label,
}));

/** Props for {@link CycleButton}: a {@link Button}'s, but for what the rotation decides (the face, the name, the
 *  tooltip, and `value`), and every native `<button>` attribute and handler among them. */
export type CycleButtonProps<T extends string = string> = Omit<
  ButtonBase, 'value' | 'onChange' | 'children' | 'tooltip' | 'shortcut' | 'size' | 'variant'
> & {
  value: T;
  onChange: (next: T) => void;
  /** The rotation, in order. Each distinct value is one stop, defined by its first option. */
  options: readonly CycleButtonOption<T>[];
  /** What is being switched, leading the accessible name and tooltip
   *  (`Theme: Auto — click for Light`). */
  'aria-label': string;
  /** Default: the nearest `ControlSizeScope`'s, else `sm`, the size of a header's icon buttons. */
  size?: ControlSize;
  /** Defaults to `ghost`. */
  variant?: ButtonVariant;
  /** A `value` outside `options` (a mixed selection, say) draws no current option and a click goes to the first,
   *  a shift-click to the last. Without this it also warns, since it is most often a stale value. */
  allowUnlistedValue?: boolean;
};

function CycleButtonInner<T extends string = string>(
  { value, onChange, options: givenOptions, 'aria-label': ariaLabel, size, variant = 'ghost', allowUnlistedValue = false, onClick, ...rest }: CycleButtonProps<T>,
  ref: Ref<HTMLButtonElement>,
): ReactElement {
  const resolved = useControlSize(size, 'sm');
  const stateId = useId();
  const buttonRef = useObjectRef(ref);
  const labelledBy = rest['aria-labelledby'];
  const selfNamed = !!rest.id && labelledBy?.split(/\s+/).includes(rest.id);
  const labelText = useLabelledByText(buttonRef, selfNamed ? undefined : labelledBy);
  const appendState = !!labelText && !!labelledBy;
  const seen = new Set<T>();
  const options = givenOptions.filter(({ value }) => {
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
  const count = options.length;
  const index = options.findIndex((o) => o.value === value);
  useEffect(() => {
    if (count > 0 && index < 0 && !allowUnlistedValue) {
      console.warn(`weasel: CycleButton "${ariaLabel}" has the value "${value}", which none of its options holds. Pass one of them, or \`allowUnlistedValue\` if no option being current is meant.`);
    }
  }, [count, index, allowUnlistedValue, ariaLabel, value]);
  if (count === 0) {
    return <Button {...rest} ref={buttonRef} variant={variant} size={resolved} iconOnly aria-label={ariaLabel} tooltip={literal(ariaLabel, 'name')} disabled />;
  }
  const current = index < 0 ? undefined : options[index];
  const next = options[(index + 1) % count];
  const previous = options[index < 0 ? count - 1 : (index - 1 + count) % count];
  const name = `${ariaLabel}${current ? `: ${current.label}` : ''} — click for ${next.label}`;

  const button = (
    <ValueButton
      {...rest}
      ref={buttonRef}
      variant={variant}
      size={resolved}
      iconOnly
      holdsValue
      aria-label={name}
      aria-labelledby={selfNamed ? labelledBy : appendState ? `${labelledBy} ${stateId}` : undefined}
      tooltip={literal(name, 'name')}
      onClick={composeHandler(onClick, (event) => onChange((event.shiftKey ? previous : next).value))}
    >
      {current?.icon}
    </ValueButton>
  );
  return (
    <>
      {button}
      {appendState && <span id={stateId} hidden>{`${current ? `${current.label} — ` : ''}click for ${next.label}`}</span>}
    </>
  );
}

/**
 * One icon button that steps through a list of options: a click moves to the
 * next, a shift-click to the previous, both wrapping. It shows the current
 * option's icon, and its name and tooltip say what is current and what a
 * click chooses, and with no options it is disabled. With {@link COLOR_MODE_OPTIONS} it is the compact alternative
 * to `ColorModeControl`'s three segments; pair it with `useColorModePreference`
 * from `@weasel-js/theme/react`. Controlled.
 *
 * A caller's `onClick` runs first, and one that calls `preventDefault()` keeps the value where it is. `ref`
 * forwards to the `<button>`.
 *
 * Bound to a setting of how a view looks, it should outlive a reload: declare an enum pref and spread
 * `usePrefChoice(store, path)` (`@weasel-js/prefs/react`) onto it rather than holding the state yourself.
 */
export const CycleButton = forwardRef(CycleButtonInner) as <T extends string = string>(
  props: CycleButtonProps<T> & { ref?: Ref<HTMLButtonElement> },
) => ReactElement;
