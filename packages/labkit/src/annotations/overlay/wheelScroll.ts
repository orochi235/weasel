import { wheelPixels } from '@weasel-js/ui-input';
import { type RefObject, useContext, useEffect } from 'react';
import { CameraWheelContext } from '../../canvas/CameraWheelContext';

type Axis = 'x' | 'y';
type Delta = { x: number; y: number };

function pixelDelta(e: WheelEvent, el: Element): Delta {
  const px = wheelPixels(e, { x: el.clientWidth, y: el.clientHeight });
  // A mouse without a horizontal wheel sends shift+wheel as vertical; the page scrolls sideways for it.
  return e.shiftKey && e.deltaX === 0 ? { x: px.y, y: 0 } : px;
}

function scrollsOn(style: CSSStyleDeclaration, axis: Axis): boolean {
  const overflow = style.getPropertyValue(axis === 'x' ? 'overflow-x' : 'overflow-y');
  return overflow === 'auto' || overflow === 'scroll';
}

/**
 * Scrolls `el` by `d` on the axes it lets a user scroll, and reports whether its offset moved. The browser answers
 * where the range ends: it can start below zero (right to left, `column-reverse`, vertical writing) and end on a
 * fraction of a pixel, and a scroller resting at either end does not move, so the wheel goes on to its ancestor.
 * `instant`, because under `scroll-behavior: smooth` a scroll has not moved the offset yet when it returns.
 */
function scrollMoves(el: Element, style: CSSStyleDeclaration, d: Delta): boolean {
  const left = d.x !== 0 && scrollsOn(style, 'x') ? d.x : 0;
  const top = d.y !== 0 && scrollsOn(style, 'y') ? d.y : 0;
  if (left === 0 && top === 0) return false;
  const before = { x: el.scrollLeft, y: el.scrollTop };
  el.scrollBy({ left, top, behavior: 'instant' });
  return el.scrollLeft !== before.x || el.scrollTop !== before.y;
}

/** Whether `el` stops a scroll on `axis` chaining past it, as `overscroll-behavior: contain` or `none` does. */
function stopsChain(style: CSSStyleDeclaration, axis: Axis): boolean {
  if (!scrollsOn(style, axis)) return false;
  const behavior = style.getPropertyValue(
    axis === 'x' ? 'overscroll-behavior-x' : 'overscroll-behavior-y',
  );
  return behavior === 'contain' || behavior === 'none';
}

/** `el`'s parent in the composed tree: its slot, its parent, or the host of the shadow root it sits at the top of. */
function composedParent(el: Element): Element | null {
  if (el.assignedSlot) return el.assignedSlot;
  if (el.parentElement) return el.parentElement;
  const root = el.parentNode;
  return root && 'host' in root ? (root as ShadowRoot).host : null;
}

function hitRoot(target: Element): DocumentOrShadowRoot | null {
  const root = target.getRootNode() as Node & Partial<DocumentOrShadowRoot>;
  return typeof root.elementsFromPoint === 'function'
    ? (root as unknown as DocumentOrShadowRoot)
    : null;
}

/**
 * The innermost element inside `target` under the point, other than `box`, as the browser's own hit test answers it,
 * stacking order included. A target wearing `pointer-events: none` is hit tested as if it wore `auto`, since it can
 * show nothing and still be what the pointer is over; a hit on an open shadow host goes on into its shadow root.
 */
function elementUnder(x: number, y: number, box: Element, target: HTMLElement): Element | null {
  const root = hitRoot(target);
  if (!root) return null;
  const prior = {
    value: target.style.getPropertyValue('pointer-events'),
    priority: target.style.getPropertyPriority('pointer-events'),
  };
  const lift = getComputedStyle(target).pointerEvents === 'none';
  if (lift) target.style.setProperty('pointer-events', 'auto', 'important');
  try {
    let under = root.elementsFromPoint(x, y).find((el) => el !== box && target.contains(el));
    for (let shadow = under?.shadowRoot; under && shadow; shadow = under.shadowRoot) {
      if (typeof shadow.elementsFromPoint !== 'function') break;
      const inner = shadow.elementsFromPoint(x, y).find((el) => el.getRootNode() === shadow);
      if (!inner) break;
      under = inner;
    }
    return under ?? null;
  } finally {
    if (lift) {
      if (prior.value) target.style.setProperty('pointer-events', prior.value, prior.priority);
      else target.style.removeProperty('pointer-events');
    }
  }
}

/**
 * Scrolls what a wheel over `box` would have scrolled had `box` not been in the way: the innermost element under the
 * pointer inside `target`, then outward through the composed tree, the first that moves taking the wheel. The walk
 * stops on an axis where native chaining would, at a scroller with `overscroll-behavior` `contain` or `none`.
 * Returns whether the wheel was handled: something scrolled, or containment kept it from going further, so the
 * caller should cancel the event either way.
 */
export function scrollUnder(e: WheelEvent, box: Element, target: HTMLElement): boolean {
  const open = { x: true, y: true };
  let contained = false;
  for (
    let el: Element | null = elementUnder(e.clientX, e.clientY, box, target) ?? target;
    el && (open.x || open.y);
    el = composedParent(el)
  ) {
    const px = pixelDelta(e, el);
    const d = { x: open.x ? px.x : 0, y: open.y ? px.y : 0 };
    if (d.x === 0 && d.y === 0) break;
    const style = getComputedStyle(el);
    if (scrollMoves(el, style, d)) return true;
    for (const axis of ['x', 'y'] as const) {
      if (d[axis] !== 0 && stopsChain(style, axis)) {
        open[axis] = false;
        contained = true;
      }
    }
  }
  return contained;
}

/**
 * Hands a wheel over a target's input box on. The box is portalled out of whatever the picture sits in, so a wheel
 * over it reaches neither the camera around or under it nor a scroller in the target by itself: it goes to that camera first
 * and scrolls what is under the box if the camera leaves it unclaimed.
 */
export function useWheelHandOff(
  input: HTMLElement | null,
  target: RefObject<HTMLElement | null>,
): void {
  const cameras = useContext(CameraWheelContext);
  useEffect(() => {
    if (!input) return;
    const wheel = (e: WheelEvent): void => {
      const el = target.current;
      if (!el) return;
      cameras?.forward(e, el);
      if (e.defaultPrevented) return;
      if (scrollUnder(e, input, el)) e.preventDefault();
    };
    input.addEventListener('wheel', wheel, { passive: false });
    return () => input.removeEventListener('wheel', wheel);
  }, [input, cameras, target]);
}
