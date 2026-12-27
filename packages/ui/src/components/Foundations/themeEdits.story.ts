import { useEffect, useState, type RefObject } from 'react';
import { watchStyled } from '../../watchStyled';

/** Counts the theme changes that can reach `root`: `applyTheme` restamps its element's `data-wzl-*` attributes on every
 *  application, a stylesheet's text changes in `<head>`, where forge writes a CSS variable's override, and a class or an
 *  inline style reaches `root` from itself and what it sits in. A control writing its own style beside it is none. It
 *  counts one once mounted, for whatever was applied before it watched. */
export function useThemeEdits(root: RefObject<Element | null>): number {
  const [edits, setEdits] = useState(0);
  useEffect(() => {
    const count = (): void => setEdits((n) => n + 1);
    const watch = new MutationObserver(count);
    watch.observe(document.documentElement, {
      subtree: true,
      attributeFilter: ['data-wzl-theme', 'data-wzl-variant', 'data-wzl-mode', 'data-wzl-density'],
    });
    watch.observe(document.head, { subtree: true, childList: true, characterData: true });
    const unwatchStyled = root.current ? watchStyled(root.current, count) : undefined;
    // Providers above apply their themes in layout effects, after their children sampled and before this watch.
    let live = true;
    queueMicrotask(() => {
      if (live) count();
    });
    return () => {
      live = false;
      watch.disconnect();
      unwatchStyled?.();
    };
  }, [root]);
  return edits;
}
