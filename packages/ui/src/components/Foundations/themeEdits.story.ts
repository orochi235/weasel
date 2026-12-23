import { useEffect, useState } from 'react';

/** Counts theme changes: `applyTheme` restamps its element's `data-wzl-*` attributes on every application, and a
 *  stylesheet's text changes in `<head>`, where forge writes a CSS variable's override. It counts one once mounted,
 *  for whatever was applied before it watched. */
export function useThemeEdits(): number {
  const [edits, setEdits] = useState(0);
  useEffect(() => {
    const watch = new MutationObserver(() => setEdits((n) => n + 1));
    watch.observe(document.documentElement, {
      subtree: true,
      attributeFilter: ['data-wzl-theme', 'data-wzl-variant', 'data-wzl-mode', 'data-wzl-density', 'style', 'class'],
    });
    watch.observe(document.head, { subtree: true, childList: true, characterData: true });
    // Providers above apply their themes in layout effects, after their children sampled and before this watch.
    let live = true;
    queueMicrotask(() => {
      if (live) setEdits((n) => n + 1);
    });
    return () => {
      live = false;
      watch.disconnect();
    };
  }, []);
  return edits;
}
