import { useEffect, useState } from 'react';

/** Counts theme changes: `applyTheme` restamps its element's `data-wzl-*` attributes on every application, and a
 *  stylesheet's text changes in `<head>`, where forge writes a CSS variable's override. */
export function useThemeEdits(): number {
  const [edits, setEdits] = useState(0);
  useEffect(() => {
    const watch = new MutationObserver(() => setEdits((n) => n + 1));
    watch.observe(document.documentElement, {
      subtree: true,
      attributeFilter: ['data-wzl-theme', 'data-wzl-variant', 'data-wzl-mode', 'data-wzl-density', 'style', 'class'],
    });
    watch.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => watch.disconnect();
  }, []);
  return edits;
}
