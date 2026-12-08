import { watchResize } from '@weasel-js/react';
import { type RefObject, useLayoutEffect, useState } from 'react';
import { cssPx } from '../../cssPx';

/** A width and a height. */
export interface Size {
  w: number;
  h: number;
}

/** The elements a floating box is placed by: the box, and the one it floats over. */
export interface FloatingElements {
  el: HTMLElement;
  parent: Element;
}

/** What {@link useFloatingBoxes} measures. */
export interface FloatingBoxes {
  /** The container's padding box. Zero until measured. */
  container: Size;
  /** The box's border box. Zero until measured. */
  size: Size;
  /** The elements measured, or null while either is missing. */
  boxes: FloatingElements | null;
}

const UNMEASURED: Size = { w: 0, h: 0 };

/**
 * The panel's footprint is its border box — `contentRect` excludes padding and
 * border, which would place a panel that then overflows its corner by exactly
 * that much. The observer reports it in logical sizes, which a vertical writing mode turns sideways.
 */
function borderBoxOf(entry: ResizeObserverEntry): Size {
  const box = entry.borderBoxSize?.[0];
  if (!box) return { w: entry.contentRect.width, h: entry.contentRect.height };
  return isVertical(entry.target) ? { w: box.blockSize, h: box.inlineSize } : { w: box.inlineSize, h: box.blockSize };
}

function isVertical(el: Element): boolean {
  return /^(vertical|sideways)/.test(getComputedStyle(el).writingMode);
}

/** The container's padding box, which an absolutely positioned child's `left` and `top` are measured in. */
function paddingBoxOf(el: Element, content: { width: number; height: number }): Size {
  const css = getComputedStyle(el);
  return {
    w: content.width + cssPx(css.paddingLeft) + cssPx(css.paddingRight),
    h: content.height + cssPx(css.paddingTop) + cssPx(css.paddingBottom),
  };
}

/**
 * Measures the box at `panelRef` and the container it floats over: `containerRef`, else the box's offset parent, else
 * its parent. A measurement belongs to the element it was taken from, so a box or container swapped for another is
 * unmeasured until the new one is.
 */
export function useFloatingBoxes(
  panelRef: RefObject<HTMLElement | null>,
  containerRef: RefObject<HTMLElement | null> | undefined,
): FloatingBoxes {
  const [container, setContainer] = useState(UNMEASURED);
  const [size, setSize] = useState(UNMEASURED);
  const [boxes, setBoxes] = useState<FloatingElements | null>(null);

  // No deps: a ref's target can change with the ref object the same, as when a panel mounts after the first commit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = panelRef.current;
    const parent = containerRef?.current ?? el?.offsetParent ?? el?.parentElement ?? null;
    if (el === boxes?.el && parent === boxes?.parent) return;
    setBoxes(el && parent ? { el, parent } : null);
    // Measured before the first paint, since the observer's first report lands a frame later and the box has no place
    // until then. jsdom reports 0 for every DOM size, so there only the observer's entries count.
    if (el !== boxes?.el) setSize(el && el.offsetWidth > 0 ? { w: el.offsetWidth, h: el.offsetHeight } : UNMEASURED);
    if (parent !== boxes?.parent) {
      setContainer(parent && parent.clientWidth > 0 ? { w: parent.clientWidth, h: parent.clientHeight } : UNMEASURED);
    }
  });

  useLayoutEffect(() => {
    if (!boxes) return;
    const { el, parent } = boxes;
    const onPanel = (entries: readonly ResizeObserverEntry[]) => {
      for (const entry of entries) setSize(borderBoxOf(entry));
    };
    const onContainer = (entries: readonly ResizeObserverEntry[]) => {
      for (const entry of entries) setContainer(paddingBoxOf(parent, entry.contentRect));
    };
    // Each box observed is the one that moves when what places the panel does: the panel's border box, and the
    // container's padding box, which changes with its content box or, at a fixed content size, its border box.
    const stops = [
      watchResize(el, onPanel, { box: 'border-box' }),
      watchResize(parent, onContainer),
      watchResize(parent, onContainer, { box: 'border-box' }),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, [boxes]);

  return { container, size, boxes };
}
