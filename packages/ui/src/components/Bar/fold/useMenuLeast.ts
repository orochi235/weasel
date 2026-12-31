import { layoutLength } from '../../Along/layoutWidth';
import { useLayoutEffect, useState, type RefCallback, type RefObject } from 'react';
import { useReportDockLeast } from '../../ToolbarDock/dockContext';
import { watchResize } from '@weasel-js/react';

/**
 * Tells the dock drawing a bar's menu button that the bar cannot be shorter than its lead and the whole button,
 * since a menu has nothing to give up as a squeezed row narrows it. Returns the ref the lead goes on, which may
 * mount or leave after the button does. Down a `vertical` bar the lead sits above the button, so it measures heights.
 * Lengths and offsets are layout ones, which no transform on the bar or an ancestor touches.
 */
export function useMenuLeast(button: RefObject<HTMLButtonElement | null>, vertical = false): RefCallback<HTMLSpanElement> {
  const [lead, setLead] = useState<HTMLSpanElement | null>(null);
  const [least, setLeast] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const el = button.current;
    if (el === null) return;
    const measure = (): void => {
      const side = vertical ? 'height' : 'width';
      const squeezed = vertical ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
      // From the start of the first to the end of the last, the lead and the button sharing an offset parent: the lead
      // is drawn to the button's right in a right-to-left row.
      const [start, end] = [el, lead ?? el].reduce<[number, number]>(([lo, hi], part) => {
        const at = vertical ? part.offsetTop : part.offsetLeft;
        return [Math.min(lo, at), Math.max(hi, at + layoutLength(part, side))];
      }, [Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY]);
      setLeast(Math.ceil(end - start + Math.max(0, squeezed)));
    };
    measure();
    return watchResize([el, lead], measure);
  }, [button, lead, vertical]);
  useReportDockLeast(least);
  return setLead;
}
