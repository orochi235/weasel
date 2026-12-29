import { useCallback, useRef, type InputHTMLAttributes, type ReactElement, type RefObject } from 'react';
import type { Edit } from '@weasel-js/ui-input';
import { useAttachRef } from '../../useAttachRef';
import { useControlEdits } from '../../useControlEdits';
import { useRecordRecentColor } from '../RecentColors/RecentColorsProvider';
import { usePickerClose } from './usePickerClose';

/** What a commit hands the recent colors: the color(s) applied, or nothing to record the pick itself. */
export type AppliedColor = string | readonly string[] | void;

/** Records what a commit applied, else what was picked, into the nearest recent-colors store. */
export function useRecordApplied(): (applied: AppliedColor, picked: string) => void {
  const record = useRecordRecentColor();
  return (applied, picked) => record(applied ?? picked);
}

/** Props for {@link ColorChip}. */
export interface ColorChipProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'placeholder' | 'onInput' | 'onChange' | 'onBlur'> {
  /** The color shown, `#rrggbb`: a caller that takes `onInput` writes each pick back here. */
  value: string;
  /** `value` stands in for colors that are not one (a mixed or unset field), so every pick is a change. */
  placeholder?: boolean;
  /** Every tick of the picker, as `#rrggbb`, and whether the pick began on a placeholder. */
  onInput?: (rgb: string, placeholder: boolean) => void;
  /** Once when the picker closes or the chip loses focus, if the pick moved or `value` is a placeholder. Return the color actually applied
   *  when it differs from the pick, and the recent colors record that instead. */
  onChange: (rgb: string, placeholder: boolean) => AppliedColor;
  /** Once when a pick ends with nothing to commit: it closed on the color it began from, or the chip unmounted or
   *  began refusing mid-pick, after `onInput` got that color back (none for a placeholder). */
  onCancel?: () => void;
  /** Drop every pick: the chip is disabled or read-only. */
  refuses?: boolean;
  editOwner?: number;
  /** Set to the native input while it is mounted. */
  inputRef?: RefObject<HTMLInputElement | null>;
}

const sameHex = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();

/**
 * The native color input every kit picker opens: each pick is one edit, committed once when the picker closes (or on
 * blur), and records what was applied in the recent colors. `ColorField` draws one, and so
 * does every paint editor built on it.
 */
export function ColorChip(
  { value, placeholder = false, onInput, onChange, onCancel, refuses = false, editOwner, inputRef, onClick, ...input }: ColorChipProps,
): ReactElement {
  const recordApplied = useRecordApplied();
  // The pick under way: its edit, and whether it began on a placeholder, which a gesture keeps though a preview makes
  // the value a real one. It stays here while the edit's last callback runs, which reads it after the edit has closed.
  const pick = useRef<{ edit: Edit<string>; placeholder: boolean } | null>(null);
  const began = (): boolean => pick.current?.placeholder ?? false;
  const { shown, edits } = useControlEdits<string>(value, {
    onInput: onInput && ((rgb) => onInput(rgb, began())),
    onChange: (rgb) => recordApplied(onChange(rgb, began()), rgb),
    onCancel,
  }, { refuses, owner: editOwner });
  const picker = usePickerClose(close);
  const attach = useCallback((el: HTMLInputElement) => {
    if (inputRef) inputRef.current = el;
    picker(el);
    return () => {
      if (inputRef) inputRef.current = null;
      picker(null);
    };
  }, [picker, inputRef]);
  const ref = useAttachRef(attach);
  function close(): void {
    // Ends where the edit has reached: what the owner wrote since the last tick, else that tick.
    pick.current?.edit.commit();
    pick.current = null;
  }

  return (
    <input
      {...input}
      ref={ref}
      type="color"
      value={shown}
      onClick={refuses ? (e) => e.preventDefault() : onClick}
      onInput={(e) => {
        const rgb = (e.target as HTMLInputElement).value;
        // A pick whose edit has closed, as a hold cancels it with the input still focused, is no pick.
        if (!pick.current?.edit.open) {
          const edit = edits.begin(undefined, { mixed: placeholder, same: sameHex });
          pick.current = edit && { edit, placeholder };
        }
        pick.current?.edit.input(rgb);
      }}
      onBlur={close}
    />
  );
}
