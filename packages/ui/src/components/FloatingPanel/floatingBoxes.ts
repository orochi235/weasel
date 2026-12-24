import { blockFrame, clientToBlock, containingBlock, rectInClientUnits, type BlockFrame } from '../../overlays/blockFrame';
import { cssPx, watchResize } from '@weasel-js/react';
import { type RefObject, useCallback, useLayoutEffect, useState } from 'react';

/** A width and a height. */
export interface Size {
  w: number;
  h: number;
}

/** The elements a floating box is placed by: the box, and the one it floats over. */
export interface FloatingElements {
  el: HTMLElement;
  parent: Element;
  block: Element;
}

/** What {@link useFloatingBoxes} measures. */
export interface FloatingBoxes {
  /** The container's padding box. Zero until measured. */
  container: Size;
  /** The box's border box. Zero until measured. */
  size: Size;
  /** Where the container's padding box sits in the box's containing block, which `left` and `top` are measured from.
   *  Zero where the container is that block. */
  origin: { x: number; y: number };
  /** The elements measured, or null while either is missing. */
  boxes: FloatingElements | null;
  syncContainer: (measurement: ReturnType<typeof containerInBlock>) => void;
}

const UNMEASURED: Size = { w: 0, h: 0 };
const AT_BLOCK = { x: 0, y: 0 };

export function floatingFrame(el: HTMLElement, block: Element): BlockFrame {
  const frame = blockFrame(block, el);
  if (block !== el.ownerDocument.documentElement) return frame;
  const view = el.ownerDocument.defaultView;
  if (view?.getComputedStyle(el).position === 'fixed') return frame;
  return { ...frame, left: -(view?.scrollX ?? 0), top: -(view?.scrollY ?? 0) };
}

export function containerInBlock({ el, parent, block }: FloatingElements, size: Size, frame = floatingFrame(el, block)) {
  if (parent === block && frame.scaleX === blockFrame(block).scaleX) {
    return { size, origin: AT_BLOCK };
  }
  const source = blockFrame(parent);
  const x = source.insetLeft + parent.scrollLeft;
  const y = source.insetTop + parent.scrollTop;
  const corners = [[x, y], [x + size.w, y], [x, y + size.h], [x + size.w, y + size.h]].map(([left, top]) => {
    const client = rectInClientUnits(new DOMRect(left, top, 0, 0), source);
    return clientToBlock(client, frame);
  });
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  const origin = { x: Math.min(...xs), y: Math.min(...ys) };
  return { size: { w: Math.max(...xs) - origin.x, h: Math.max(...ys) - origin.y }, origin };
}

/** An origin update that keeps the old object when nothing moved, so an unmoved container rerenders nothing. */
const movedTo = (next: { x: number; y: number }) => (was: { x: number; y: number }) =>
  was.x === next.x && was.y === next.y ? was : next;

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
 * Measures the box at `panelRef` and the container it floats over: `containerRef`, else the box's containing block, or its parent when placed against the document. A measurement belongs to the element it was taken from, so a box or container swapped for another is
 * unmeasured until the new one is.
 */
export function useFloatingBoxes(
  panelRef: RefObject<HTMLElement | null>,
  containerRef: RefObject<HTMLElement | null> | undefined,
): FloatingBoxes {
  const [container, setContainer] = useState(UNMEASURED);
  const [size, setSize] = useState(UNMEASURED);
  const [origin, setOrigin] = useState(AT_BLOCK);
  const [boxes, setBoxes] = useState<FloatingElements | null>(null);
  const syncContainer = useCallback(({ size, origin }: ReturnType<typeof containerInBlock>) => {
    setContainer((was) => was.w === size.w && was.h === size.h ? was : size);
    setOrigin(movedTo(origin));
  }, []);

  // No deps: a ref's target can change with the ref object the same, as when a panel mounts after the first commit.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    const el = panelRef.current;
    const block = el && containingBlock(el);
    const parent = containerRef?.current ?? (block === el?.ownerDocument.documentElement ? el?.parentElement : block);
    if (el === boxes?.el && parent === boxes?.parent && block === boxes?.block) return;
    setBoxes(el && parent && block ? { el, parent, block } : null);
    if (el !== boxes?.el) setSize(el && el.offsetWidth > 0 ? { w: el.offsetWidth, h: el.offsetHeight } : UNMEASURED);
  });

  useLayoutEffect(() => {
    if (!boxes) return;
    const { el, parent, block } = boxes;
    let padding = { w: parent.clientWidth, h: parent.clientHeight };
    const measure = () => syncContainer(containerInBlock(boxes, padding));
    measure();
    const onPanel = (entries: readonly ResizeObserverEntry[]) => {
      for (const entry of entries) setSize(borderBoxOf(entry));
      measure();
    };
    const onContainer = (entries: readonly ResizeObserverEntry[]) => {
      for (const entry of entries) padding = paddingBoxOf(parent, entry.contentRect);
      measure();
    };
    // Each box observed is the one that moves when what places the panel does: the panel's border box, and the
    // container's padding box, which changes with its content box or, at a fixed content size, its border box.
    const stops = [
      watchResize(el, onPanel, { box: 'border-box' }),
      watchResize(parent, onContainer),
      watchResize(parent, onContainer, { box: 'border-box' }),
      ...(block === parent ? [] : [watchResize(block, measure, { box: 'border-box' })]),
    ];
    return () => {
      for (const stop of stops) stop();
    };
  }, [boxes, syncContainer]);

  return { container, size, origin, boxes, syncContainer };
}
