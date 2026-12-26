import { useLayoutEffect, useState, type RefObject } from 'react';

/** How wide the sidebar may be, in CSS pixels, and what it leaves beside it: the least canvas across, `stage`, and the
 *  seam's own width. */
export const SIDE = { max: 480, stage: 160, seam: 4 };

/** The sidebar's width bounds in a body `bodyWidth` wide, for panels holding something `content` wide beside the
 *  `chrome` their border and scrollbar take, and whether the body is too narrow for them beside the least canvas, so
 *  the panels go under it. The minimum and the stacking width come from the same numbers, so they cannot disagree. A
 *  body not measured yet, at 0, gives the full range. */
export function sideBounds(bodyWidth: number, content: number, chrome: number) {
  const min = content + chrome;
  const room = bodyWidth - SIDE.stage - SIDE.seam;
  const max = bodyWidth === 0 ? SIDE.max : Math.min(SIDE.max, Math.max(min, room));
  return { min, max, stacked: bodyWidth > 0 && room < min };
}

/** What the `.stoat-side` inside `bodyRef` takes from its width for its border and scrollbar, measured again each
 *  time the body's width changes. */
export function useSideChrome(bodyRef: RefObject<HTMLElement | null>, bodyWidth: number): number {
  const [chrome, setChrome] = useState(0);
  useLayoutEffect(() => {
    const panels = bodyRef.current?.querySelector<HTMLElement>('.stoat-side');
    if (panels) setChrome(panels.offsetWidth - panels.clientWidth);
  }, [bodyRef, bodyWidth]);
  return chrome;
}
