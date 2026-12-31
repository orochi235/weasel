import { useLayoutEffect, type RefObject } from 'react';
import { useCommittedElement, useLatest, watchResize } from '@weasel-js/react';
import { watchStyled } from '../../../watchStyled';
import { lineFrame, strandedDividers } from './barLines';
import { BAR_ITEM } from '../reorder/barMarks';

/** Set on a divider at an end of a wrapped bar's line. It keeps its box, so marking it moves no line's end. */
const BAR_STRANDED = 'data-bar-stranded';

/**
 * Marks each divider a wrapped bar's lines leave at an end, for the bar to draw none of them. Read after each commit,
 * and when the bar or an item changes size or an attribute on the bar or an ancestor changes. `frame` is the bar's
 * corner, which maps its cells back from screen.
 */
export function useStrandedDividers(on: boolean, bar: RefObject<HTMLElement | null>, frame: RefObject<SVGSVGElement | null>, vertical: boolean, keys: string): void {
  const el = useCommittedElement(bar);
  const read = useLatest((root: HTMLElement): void => {
    const stranded = on ? strandedDividers(root, lineFrame(frame.current), vertical) : [];
    if (stranded === null) return;
    for (const item of root.querySelectorAll(`:scope > [${BAR_ITEM}][role='separator']`)) item.toggleAttribute(BAR_STRANDED, stranded.includes(item));
  });
  useLayoutEffect(() => {
    if (bar.current !== null) read.current(bar.current);
  });
  useLayoutEffect(() => {
    if (!on || el === null) return;
    const now = (): void => read.current(el);
    const unsized = watchResize([el, ...el.querySelectorAll(`:scope > [${BAR_ITEM}]`)], now);
    const unstyled = watchStyled(el, now);
    return () => {
      unsized();
      unstyled();
    };
  }, [on, el, keys, read]);
}
