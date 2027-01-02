import { useEffect, useLayoutEffect, useRef, type CSSProperties, type RefObject } from 'react';
import { scrolledPlaceOf } from '@weasel-js/routing';
import { useLatest, watchResize } from '@weasel-js/react';

const px = (length: string): number => Number.parseFloat(length) || 0;

/**
 * How far `shown` stands from the corner `stage`'s content starts at, inside its padding: from the right in a
 * right-to-left stage, whose `scrollLeft` runs down from 0. Null where it cannot be read.
 */
function insetOf(shown: Element, stage: HTMLElement): { inline: number; block: number } | null {
  const style = getComputedStyle(stage);
  const rtl = style.direction === 'rtl';
  const { left, right, top } = shown.getBoundingClientRect();
  const at = scrolledPlaceOf({ getBoundingClientRect: () => new DOMRect(rtl ? right : left, top) }, stage);
  return at && {
    inline: rtl ? stage.clientWidth - px(style.paddingRight) - at.x : at.x - px(style.paddingLeft),
    block: at.y - px(style.paddingTop),
  };
}

/**
 * Holds what a centering `stage` shows where it last stood while `holding`. A drop drawn into a centered form
 * grows it, centering moves it by half the growth, and the drop's hit test reads that move as the pointer's.
 * Returns the stage's attributes: none while free, and while held the inset to pin its first child at, along and
 * across the stage's own direction, inside the padding it keeps.
 */
export function useHeldPlace(stage: RefObject<HTMLElement | null>, holding: boolean): { 'data-held'?: ''; style?: CSSProperties } {
  const place = useRef<{ inline: number; block: number } | null>(null);
  const held = useLatest(holding);
  const read = (): void => {
    const box = stage.current;
    const shown = box?.firstElementChild;
    if (!box || !shown) return;
    place.current = insetOf(shown, box) ?? place.current;
  };
  useLayoutEffect(() => { if (!holding) read(); });
  useEffect(() => {
    const box = stage.current;
    if (!box) return;
    return watchResize([box, box.firstElementChild], () => { if (!held.current) read(); });
  });
  const at = holding ? place.current : null;
  return at ? { 'data-held': '', style: { '--held-inline': `${at.inline}px`, '--held-block': `${at.block}px` } as CSSProperties } : {};
}
