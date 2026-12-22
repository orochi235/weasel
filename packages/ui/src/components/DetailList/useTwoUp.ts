import { useLayoutEffect, useState } from 'react';
import s from './DetailList.module.css';

const TWO_UP_REM = 20;

/** Read the intrinsic tracks without depending on the number of pairs currently displayed. */
function twoPairWidth(list: HTMLElement): number {
  list.classList.add(s.measure!);
  try {
    const style = getComputedStyle(list);
    const [label = 0, value = 0] = style.gridTemplateColumns.split(' ').map((track) => parseFloat(track) || 0);
    return 2 * (label + value) + 3 * (parseFloat(style.columnGap) || 0);
  } finally {
    list.classList.remove(s.measure!);
  }
}

export function useTwoUp(list: HTMLElement | null, enabled: boolean): boolean {
  const [twoUp, setTwoUp] = useState(false);
  useLayoutEffect(() => {
    if (!enabled || !list || typeof ResizeObserver === 'undefined') {
      setTwoUp(false);
      return;
    }
    const { documentElement, fonts } = list.ownerDocument;
    let width = list.clientWidth;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(documentElement).fontSize) || 16;
      setTwoUp(width >= Math.max(TWO_UP_REM * rem, twoPairWidth(list)));
    };
    const resize = new ResizeObserver((entries) => {
      for (const { target, contentRect } of entries) {
        if (target === list) width = contentRect.width;
      }
      measure();
    });
    const observeContent = () => {
      resize.disconnect();
      resize.observe(list);
      for (const child of Array.from(list.querySelectorAll(':scope > * > :is(dt, dd) > *'))) resize.observe(child);
    };
    const mutation = new MutationObserver((records) => {
      if (records.some(({ type }) => type === 'childList')) observeContent();
      measure();
    });
    mutation.observe(list, { subtree: true, childList: true, characterData: true });
    fonts?.addEventListener('loadingdone', measure);
    observeContent();
    measure();
    return () => {
      resize.disconnect();
      mutation.disconnect();
      fonts?.removeEventListener('loadingdone', measure);
    };
  }, [list, enabled]);
  return enabled && twoUp;
}
