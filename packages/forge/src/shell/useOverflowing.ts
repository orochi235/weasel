import { useLayoutEffect, useState } from 'react';
import { watchResize } from '@weasel-js/react';

const overflows = (el: HTMLElement) => el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth;

/** Whether `el` currently has more content than it shows, rechecked as it or any child resizes and as anything inside
 *  it changes. */
export function useOverflowing(el: HTMLElement | null): boolean {
  const [overflowing, setOverflowing] = useState(false);
  useLayoutEffect(() => {
    if (!el) {
      setOverflowing(false);
      return;
    }
    const check = () => setOverflowing(overflows(el));
    const unwatchOwn = watchResize(el, check);
    let unwatchChildren = watchResize(el.children, check, { box: 'border-box' });
    // Content deeper down can spill past a child whose box stays put, so any change below rechecks.
    const children = new MutationObserver((records) => {
      if (records.some((record) => record.target === el && record.type === 'childList')) {
        unwatchChildren();
        unwatchChildren = watchResize(el.children, check, { box: 'border-box' });
      }
      check();
    });
    children.observe(el, { childList: true, subtree: true, attributes: true, characterData: true });
    check();
    return () => {
      children.disconnect();
      unwatchOwn();
      unwatchChildren();
    };
  }, [el]);
  return overflowing;
}
