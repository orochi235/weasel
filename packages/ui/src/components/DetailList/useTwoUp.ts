import { useLayoutEffect, useState } from 'react';
import { observeLaidOut } from '@weasel-js/react';

const TWO_UP_REM = 20;

/** Read the intrinsic tracks without depending on the number of pairs currently displayed. */
function twoPairInlineSize(list: HTMLElement): number {
  list.setAttribute('data-measuring', '');
  try {
    const style = getComputedStyle(list);
    const [label1 = 0, value1 = 0, label2 = 0, value2 = 0] = style.gridTemplateColumns.split(' ').map((track) => parseFloat(track) || 0);
    return label1 + label2 + 2 * Math.max(value1, value2) + 3 * (parseFloat(style.columnGap) || 0);
  } finally {
    list.removeAttribute('data-measuring');
  }
}

export function useTwoUp(list: HTMLElement | null, enabled: boolean): boolean {
  const [fit, setFit] = useState<{ list: HTMLElement; twoUp: boolean } | null>(null);
  useLayoutEffect(() => {
    if (!enabled || !list || typeof ResizeObserver === 'undefined') return;
    const { documentElement, fonts } = list.ownerDocument;
    const style = getComputedStyle(list);
    const horizontal = !style.writingMode || style.writingMode === 'horizontal-tb';
    const padding = (parseFloat(style.paddingInlineStart) || 0) + (parseFloat(style.paddingInlineEnd) || 0);
    let inlineSize = (horizontal ? list.clientWidth : list.clientHeight) - padding;
    const measure = () => {
      const rem = parseFloat(getComputedStyle(documentElement).fontSize) || 16;
      const twoUp = inlineSize >= Math.max(TWO_UP_REM * rem, twoPairInlineSize(list));
      setFit((was) => was?.list === list && was.twoUp === twoUp ? was : { list, twoUp });
    };
    const resize = new ResizeObserver((entries) => {
      for (const { target, contentBoxSize } of entries) {
        if (target === list && contentBoxSize[0]) inlineSize = contentBoxSize[0].inlineSize;
      }
      measure();
    });
    const observeContent = () => {
      resize.disconnect();
      observeLaidOut(resize, list);
      for (const child of Array.from(list.querySelectorAll(':scope > * > :is(dt, dd), :scope > * > :is(dt, dd) > *'))) observeLaidOut(resize, child);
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
