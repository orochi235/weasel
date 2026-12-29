import { useCallback } from 'react';
import { useLatest } from '@weasel-js/react';

import { useAttachRef } from '../../useAttachRef';

const finishPick = new WeakMap<HTMLInputElement, () => void>();

export function finishColorPicksWithin(root: HTMLElement | null): void {
  root?.querySelectorAll<HTMLInputElement>('input[type="color"]').forEach((input) => finishPick.get(input)?.());
}

/**
 * Calls `onClose` when a native color input's picker closes; attach the
 * returned ref to the input. The listener follows the ref to whichever input
 * it is attached to.
 *
 * The picker closing fires a native `change`, which React's `onChange` does
 * not deliver apart from `input`; the input can keep focus after it closes,
 * so waiting for blur alone would hold a commit until the next click.
 */
export function usePickerClose(onClose: () => void): (el: HTMLInputElement | null) => void {
  const latest = useLatest(onClose);
  const attach = useCallback((el: HTMLInputElement) => {
    const fire = (): void => latest.current();
    el.addEventListener('change', fire);
    finishPick.set(el, fire);
    return () => {
      if (finishPick.get(el) === fire) finishPick.delete(el);
      el.removeEventListener('change', fire);
    };
  }, [latest]);
  return useAttachRef(attach);
}
