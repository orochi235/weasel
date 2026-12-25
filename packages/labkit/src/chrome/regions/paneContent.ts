import { useEffect, useState } from 'react';

/**
 * How tall `root` would be in a plain column, as `SidebarRegion` stacks the same contribution: its height in layout
 * pixels with its box and its scroller let go to their content for the read, then put back. Measuring the pane as laid
 * out would only read back the height the pane was given.
 */
export function contentHeight(root: HTMLElement, scroller: HTMLElement): number {
  const boxes = scroller === root ? [root] : [root, scroller];
  const held = boxes.map(
    (el) => [el.style.height, el.style.flex, el.style.alignSelf, el.style.overflow] as const,
  );
  // Neither stretched nor flexed by whatever lays the pane out, so its height is its content's.
  for (const el of boxes) {
    el.style.height = 'auto';
    el.style.flex = 'none';
    el.style.alignSelf = 'flex-start';
  }
  scroller.style.overflow = 'visible';
  const h = root.offsetHeight;
  boxes.forEach((el, i) => {
    [el.style.height, el.style.flex, el.style.alignSelf, el.style.overflow] = held[i] as readonly [
      string,
      string,
      string,
      string,
    ];
  });
  return Math.round(h);
}

/**
 * The content height of the pane `root` holds while `on`, read again whenever the pane or anything in its scroller
 * changes size or is added or removed; undefined while off or before the first read. `scrollerOf` picks the element
 * that scrolls within `root`.
 */
export function useContentHeight(
  root: HTMLElement | null,
  scrollerOf: (root: HTMLElement) => HTMLElement | null,
  on: boolean,
): number | undefined {
  const [height, setHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    if (!on || !root) return;
    const scroller = scrollerOf(root);
    if (!scroller) return;
    const read = () => setHeight(contentHeight(root, scroller));
    read();
    if (typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return;
    const sizes = new ResizeObserver(read);
    const watch = () => {
      sizes.disconnect();
      sizes.observe(root);
      for (const child of scroller.children) sizes.observe(child);
    };
    watch();
    const edits = new MutationObserver(() => {
      watch();
      read();
    });
    edits.observe(scroller, { childList: true, subtree: true, characterData: true });
    return () => {
      sizes.disconnect();
      edits.disconnect();
    };
  }, [root, scrollerOf, on]);
  return on ? height : undefined;
}
