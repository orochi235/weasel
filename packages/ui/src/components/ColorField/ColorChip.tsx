import { useEffect, useRef, useState, type InputHTMLAttributes, type ReactElement } from 'react';
import { useLatest } from '@weasel-js/react';
import { useRecordRecentColor } from '../RecentColors/RecentColorsProvider';
import { usePickerClose } from './usePickerClose';

/** What a commit hands the recent colors: the color(s) applied, or nothing to record the pick itself. */
export type AppliedColor = string | readonly string[] | void;

/** Records what a commit applied, else what was picked, into the nearest recent-colors store. */
export function useRecordApplied(): (applied: AppliedColor, picked: string) => void {
  const record = useRecordRecentColor();
  return (applied, picked) => record(applied ?? picked);
}

interface Draft {
  rgb: string;
  from: string;
  /** Whether the pick began on a placeholder: a gesture keeps the scope it started with. */
  placeholder: boolean;
}

/** Props for {@link ColorChip}. */
export interface ColorChipProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'placeholder' | 'onInput' | 'onChange' | 'onBlur'> {
  /** The color shown while no pick is under way, `#rrggbb`. */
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
}

/**
 * The native color input every kit picker opens: it holds the pick through a gesture, commits once when the
 * picker closes (or on blur), and records what was applied in the recent colors. `ColorField` draws one, and so
 * does every paint editor built on it.
 */
export function ColorChip(
  { value, placeholder = false, onInput, onChange, onCancel, refuses = false, onClick, ...input }: ColorChipProps,
): ReactElement {
  // Tracks the picker through a pick, and the color it began from; the prop only catches up on commit.
  const [draft, setDraftState] = useState<Draft | null>(null);
  // The picker's last input and its closing change can arrive in one task, before the draft renders.
  const held = useRef<Draft | null>(null);
  const setDraft = (next: Draft | null): void => {
    held.current = next;
    setDraftState(next);
  };
  const recordApplied = useRecordApplied();
  const abandon = (): void => {
    const draft = held.current;
    if (draft === null) return;
    setDraft(null);
    if (!draft.placeholder) onInput?.(draft.from, false);
    onCancel?.();
  };
  const commit = (): void => {
    const draft = held.current;
    if (draft === null) return;
    if (refuses) {
      abandon();
      return;
    }
    setDraft(null);
    if (draft.placeholder || draft.rgb.toLowerCase() !== draft.from.toLowerCase())
      recordApplied(onChange(draft.rgb, draft.placeholder), draft.rgb);
    else onCancel?.();
  };
  const latestAbandon = useLatest(abandon);
  useEffect(() => {
    if (refuses) latestAbandon.current();
  }, [refuses, latestAbandon]);
  useEffect(() => () => latestAbandon.current(), [latestAbandon]);
  const picker = usePickerClose(commit);

  return (
    <input
      {...input}
      ref={picker}
      type="color"
      value={draft?.rgb ?? value}
      onClick={refuses ? (e) => e.preventDefault() : onClick}
      onInput={(e) => {
        if (refuses) return;
        const rgb = (e.target as HTMLInputElement).value;
        const began = held.current ?? { from: value, placeholder };
        setDraft({ rgb, from: began.from, placeholder: began.placeholder });
        onInput?.(rgb, began.placeholder);
      }}
      onBlur={commit}
    />
  );
}
