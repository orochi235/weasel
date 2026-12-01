import { useCallback } from 'react';
import { useLatest } from '@weasel-js/react';
import type { SliderProps, Thumb } from './types';

/**
 * `onInput`, `onChange`, `onCancel` and `onRemoveThumb` as stable functions that call whichever handlers the
 * latest render passed. A drag outlives the render it began in, and a caller's
 * handler closes over that render's state.
 */
export function useLatestHandlers<T extends Thumb>(props: Pick<SliderProps<T>, 'onInput' | 'onChange' | 'onCancel' | 'onRemoveThumb'>) {
  const latest = useLatest({ onInput: props.onInput, onChange: props.onChange, onCancel: props.onCancel, onRemoveThumb: props.onRemoveThumb });
  const onInput = useCallback((next: T[]) => latest.current.onInput?.(next), [latest]);
  const onChange = useCallback((next: T[]) => latest.current.onChange?.(next), [latest]);
  const onCancel = useCallback(() => latest.current.onCancel?.(), [latest]);
  const onRemoveThumb = useCallback((index: number) => latest.current.onRemoveThumb?.(index) ?? false, [latest]);
  return { onInput, onChange, onCancel, onRemoveThumb };
}
