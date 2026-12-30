import { useCallback, useLayoutEffect, useRef } from 'react';
import { useLatest } from '@weasel-js/react';
import { useAttachRef } from '../../useAttachRef';
import { useControlEdits } from '../../useControlEdits';
import { createRangeSession, type RangeSession } from './rangeSession';

export { VALUE_KEYS } from './rangeSession';

/**
 * A range's edit callbacks, `docs/conventions.md` ("Edit callbacks") under value names, since `onInput`,
 * `onChange` and `onCancel` are the native element's own events: `onValueInput` previews each move,
 * `onValueChange` commits once per drag or key step, and `onValueCancel` follows Escape mid-drag, a canceled pointer,
 * the window losing focus, an unmount, or a drag that previewed and came back to where it began.
 */
export interface RangeEditProps {
  onValueInput?: (next: number) => void;
  onValueChange?: (next: number) => void;
  onValueCancel?: () => void;
}

/**
 * The edit protocol over a native range. The value to draw, a ref callback for the input, and `mutes`, whether an
 * `input` or `change` event belongs to a canceled press, so the caller's own handlers skip it. `thumb` is where the
 * native thumb draws a value, so an edit that ends where the thumb began cancels rather than commits; one that began
 * while `unset` commits there, and puts nothing back, and a click or a value key that leaves the thumb where it is
 * commits it there too.
 *
 * A native range fires `input` through a drag and `change` once at its end (once per key step from the keyboard),
 * and React's `onChange` sees only the first, so both are read off listeners of the element's own.
 */
export function useRangeEdit(value: number, cb: RangeEditProps, refuses: boolean, thumb: (v: number) => number, unset: boolean) {
  // A range given none of them is a plain native one, drawing `value` throughout.
  const reports = cb.onValueInput !== undefined || cb.onValueChange !== undefined || cb.onValueCancel !== undefined;
  const { shown, edits } = useControlEdits<number>(
    value, { onInput: cb.onValueInput, onChange: cb.onValueChange, onCancel: cb.onValueCancel }, { refuses: refuses || !reports },
  );
  const now = useLatest(() => ({ drawn: thumb(value), thumb, mixed: unset, held: refuses, reports }));
  // The edit outlives the ref callback, which a new forwarded ref replaces on the same input mid-drag.
  const session = useRef<RangeSession | null>(null);
  const attach = useCallback((el: HTMLInputElement) => {
    if (session.current?.el === el) return session.current.listen();
    session.current?.end();
    session.current = createRangeSession(el, edits, () => now.current());
    return session.current.listen();
  }, [edits, now]);
  useLayoutEffect(() => {
    session.current?.hold(refuses);
  }, [refuses]);
  useLayoutEffect(() => () => session.current?.end(), []);
  const mutes = useCallback((ev: Event) => session.current?.mutes(ev) ?? false, []);
  return { shown, drafting: !Object.is(shown, value) && cb.onValueInput === undefined, ref: useAttachRef(attach), mutes };
}
