import { type KeyboardEvent, type MouseEvent, useRef } from 'react';
import { icon } from '../../../icons.gen';
import { Icon } from '../../Icon/Icon';
import { Focusable, Tooltip, TooltipTrigger } from '../../Tooltip';
import s from '../Properties.module.css';
import { useControlAccess } from '../../Disabled';
import { useHeldCallbacks } from '../../Disabled/heldCallbacks';
import { NOT_THE_CONTROL, useResetFocus } from './resetFocus';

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
 * Taken away or disabled while it has focus, as by its own press, it leaves focus on the control it was beside, or for
 * a group's with none beside it, on the group's first. Disabled where the group has none, it keeps focus.
 */
export function ResetControl({ name, label, onReset: reset, disabled: nothing = false, className }: ResetControlProps) {
  const own = useRef<HTMLSpanElement>(null);
  // A reset changes the value, so a disabled or read-only scope stops it too.
  const access = useControlAccess();
  const { onReset } = useHeldCallbacks(access)({ onReset: reset });
  const disabled = nothing || access.state !== 'enabled';
  useResetFocus(own, { disabled });
  const press = (e: MouseEvent | KeyboardEvent): void => {
    e.preventDefault();
    e.stopPropagation();
    if (!nothing) onReset();
  };
  return (
    <TooltipTrigger>
      <Focusable isDisabled={disabled}>
        <span
          ref={own}
          {...NOT_THE_CONTROL}
          role="button"
          // Never without one: a browser drops the focus of an element as its `tabindex` goes, before the hook can move it.
          tabIndex={disabled ? -1 : 0}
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
