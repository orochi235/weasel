import { layoutLength } from '../Along/layoutWidth';
import { useLayoutEffect, useState, type RefCallback, type RefObject } from 'react';
import { useReportDockLeast } from '../ToolbarDock/dockContext';
import { watchResize } from '@weasel-js/react';

/**
 * Tells the dock drawing a bar's menu button that the bar cannot be shorter than its lead and the whole button,
 * since a menu has nothing to give up as a squeezed row narrows it. Returns the ref the lead goes on, which may
 * mount or leave after the button does. Down a `vertical` bar the lead sits above the button, so it measures heights.
 */
export function useMenuLeast(button: RefObject<HTMLButtonElement | null>, vertical = false): RefCallback<HTMLSpanElement> {
  const [lead, setLead] = useState<HTMLSpanElement | null>(null);
  const [least, setLeast] = useState<number | undefined>(undefined);
  useLayoutEffect(() => {
    const el = button.current;
    if (el === null) return;
    const measure = (): void => {
      const own = el.getBoundingClientRect();
      const ahead = (lead ?? el).getBoundingClientRect();
      const squeezed = vertical ? el.scrollHeight - el.clientHeight : el.scrollWidth - el.clientWidth;
      // The lead is drawn to the button's right in a right-to-left row.
      const span = vertical
        ? Math.max(own.bottom, ahead.bottom) - Math.min(own.top, ahead.top)
        : Math.max(own.right, ahead.right) - Math.min(own.left, ahead.left);
      const shown = vertical ? own.height : own.width;
      const length = layoutLength(el, vertical ? 'height' : 'width');
      const scale = shown > 0 && length > 0 ? shown / length : 1;
      setLeast(Math.ceil(span / scale + Math.max(0, squeezed)));
    };
    measure();
    return watchResize([el, lead], measure);
  }, [button, lead, vertical]);
  useReportDockLeast(least);
  return setLead;
}
