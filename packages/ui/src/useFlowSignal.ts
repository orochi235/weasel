import { useLayoutEffect, type RefObject } from 'react';
import { useLatest, useListenOn } from '@weasel-js/react';

/** Read computed flow when a commit or a logical border color swap can have changed it. */
export function useFlowSignal<E extends HTMLElement>(
  ref: RefObject<E | null>, read: (el: E) => void, pseudoElement = '',
): void {
  const latest = useLatest(read);
  useLayoutEffect(() => {
    if (ref.current) latest.current(ref.current);
  });
  useListenOn(ref, (el) => {
    const onRun = (event: TransitionEvent) => {
      if (event.target === el && event.pseudoElement === pseudoElement && event.propertyName.startsWith('border-')) {
        latest.current(el);
      }
    };
    el.addEventListener('transitionrun', onRun);
    return () => el.removeEventListener('transitionrun', onRun);
  });
}
