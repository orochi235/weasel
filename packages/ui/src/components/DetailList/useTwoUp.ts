import { useLayoutEffect, useState } from 'react';
import { observeLaidOut } from '@weasel-js/react';

const TWO_UP_REM = 20;

/** Read the intrinsic tracks without depending on the number of pairs currently displayed. */
function twoPairWidth(list: HTMLElement): number {
  list.setAttribute('data-measuring', '');
  try {
    const style = getComputedStyle(list);
    const [label = 0, value = 0] = style.gridTemplateColumns.split(' ').map((track) => parseFloat(track) || 0);
    return 2 * (label + value) + 3 * (parseFloat(style.columnGap) || 0);
  } finally {
    list.removeAttribute('data-measuring');
  }
}

export function useTwoUp(list: HTMLElement | null, enabled: boolean): boolean {
  const [fit, setFit] = useState<{ list: HTMLElement; twoUp: boolean } | null>(null);
  useLayoutEffect(() => {
    if (!enabled || !list || typeof ResizeObserver === 'undefined') return;
    const { documentElement, fonts } = list.ownerDocument;
    let width = list.clientWidth;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(documentElement).fontSize) || 16;
      const twoUp = width >= Math.max(TWO_UP_REM * rem, twoPairWidth(list));
      setFit((was) => was?.list === list && was.twoUp === twoUp ? was : { list, twoUp });
    };
    const resize = new ResizeObserver((entries) => {
      for (const { target, contentRect } of entries) {
        if (target === list) width = contentRect.width;
      }
      measure();
    });
    const observeContent = () => {
      resize.disconnect();
      observeLaidOut(resize, list);
      for (const child of Array.from(list.querySelectorAll(':scope > * > :is(dt, dd) > *'))) observeLaidOut(resize, child);
    };
    const mutation = new MutationObserver((records) => {
      if (records.some(({ type }) => type === 'childList')) observeContent();
      measure();
    });
    mutation.observe(list, {
      subtree: true, childList: true, characterData: true, attributeFilter: ['class', 'style', 'data-values'],
    });
    fonts?.addEventListener('loadingdone', measure);
    observeContent();
    measure();
    return () => {
      resize.disconnect();
      mutation.disconnect();
      fonts?.removeEventListener('loadingdone', measure);
    };
  }, [list, enabled]);
  return enabled && fit?.list === list && fit.twoUp;
}
