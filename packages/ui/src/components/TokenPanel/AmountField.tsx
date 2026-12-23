import { useCallback, useLayoutEffect, useRef } from 'react';
import { NumberField } from '../NumberField';
import s from './TokenPanel.module.css';
import { NUMBER_FORMAT, shownAlike } from './tokenTypes';

/** A number in the token panel. It shows four places and commits what it shows, so an untouched one left alone, which
 *  reports its value rounded, commits nothing. */
export function AmountField({ label, value, onChange }: { label: string; value: number; onChange: (value: number) => void }) {
  const typed = useRef(false);
  // React Aria drops text typed over a value that has since changed.
  useLayoutEffect(() => { typed.current = false; }, [value]);
  const input = useCallback((el: HTMLInputElement | null) => {
    el?.addEventListener('input', () => { typed.current = true; });
  }, []);
  return (
    <NumberField
      ref={input}
      className={s.number}
      aria-label={label}
      value={value}
      hideSteppers
      formatOptions={NUMBER_FORMAT}
      onFocus={() => { typed.current = false; }}
      onChange={(next) => {
        const edited = typed.current || !shownAlike(next, value);
        typed.current = false;
        if (Number.isFinite(next) && edited) onChange(next);
      }}
    />
  );
}
