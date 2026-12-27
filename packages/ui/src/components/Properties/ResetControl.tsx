import type { KeyboardEvent, MouseEvent } from 'react';
import { icon } from '../../icons.gen';
import { Icon } from '../Icon/Icon';
import { Focusable, Tooltip, TooltipTrigger } from '../Tooltip';
import s from './Properties.module.css';
import { useControlAccess } from '../Disabled';
import { useHeldCallbacks } from '../Disabled/heldCallbacks';

/** Props for {@link ResetControl}. */
export interface ResetControlProps {
  /** What it resets, as its name reads: `Reset Size`. */
  name: string;
  /** What a press does, whole, where `Reset` does not say it: `Follow Shipped again`. Its accessible name adds `name` after a comma. */
  label?: string;
  /** Put it back as its schema says. */
  onReset: () => void;
  /** Nothing to reset: drawn, and takes no press. */
  disabled?: boolean;
  className?: string;
}

/** A span button's Enter and Space: one press per keystroke, as a native button gives, with a held key's repeats only kept from scrolling. */
export function buttonKeys(press: (e: KeyboardEvent) => void) {
  return (e: KeyboardEvent): void => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.repeat) e.preventDefault();
    else press(e);
  };
}

/**
 * The one control that resets a setting, a row's or a group's: a small reset glyph, named `Reset <name>`, or for what `label` says it does.
 * A span with a button's role and keys, not a `<button>`: inside a row's `<label>` a button would take the
 * row's name off its control, and a press on it would reach that control.
 */
export function ResetControl({ name, label, onReset: reset, disabled: nothing = false, className }: ResetControlProps) {
  // A reset changes the value, so a disabled or read-only scope stops it too.
  const access = useControlAccess();
  const { onReset } = useHeldCallbacks(access)({ onReset: reset });
  const disabled = nothing || access.state !== 'enabled';
  const press = (e: MouseEvent | KeyboardEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    if (!nothing) onReset();
  };
  return (
    <TooltipTrigger>
      <Focusable isDisabled={disabled}>
        <span
          role="button"
          tabIndex={disabled ? undefined : 0}
          aria-label={label === undefined ? `Reset ${name}` : `${label}, ${name}`}
          aria-disabled={disabled || undefined}
          className={[s.reset, className].filter(Boolean).join(' ')}
          onClick={press}
          onKeyDown={buttonKeys(press)}
          onMouseDown={(e) => e.stopPropagation()}
        >
          <Icon name={icon('reset')} size={12} />
        </span>
      </Focusable>
      <Tooltip>{label ?? `Reset ${name}`}</Tooltip>
    </TooltipTrigger>
  );
}
